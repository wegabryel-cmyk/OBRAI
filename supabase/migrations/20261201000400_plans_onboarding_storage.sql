-- =====================================================================
-- Obraí — 0004 Planos e limites, assinatura, consentimentos (LGPD), onboarding, storage
-- =====================================================================

-- ---------------------------------------------------------------------
-- Planos (preços e limites são DADOS, não código)
-- ---------------------------------------------------------------------
create table public.plans (
  code text primary key,
  name text not null,
  price_cents bigint not null check (price_cents >= 0),
  billing_interval text not null check (billing_interval in ('month', 'year', 'one_time')),
  duration_months smallint, -- planos por obra com duração determinada
  limits jsonb not null,    -- {max_active_projects, max_members, storage_mb, ai_monthly_credits}
  features text[] not null default '{}',
  is_public boolean not null default true,
  is_active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

insert into public.plans (code, name, price_cents, billing_interval, duration_months, limits, features, sort_order) values
  ('free', 'Free', 0, 'month', null,
   '{"max_active_projects":1,"max_members":2,"storage_mb":200,"ai_monthly_credits":0}',
   '{finance_basic,shopping_list,schedule_basic}', 1),
  ('essential', 'Essencial', 2990, 'month', null,
   '{"max_active_projects":1,"max_members":3,"storage_mb":2048,"ai_monthly_credits":150}',
   '{finance_full,purchases,labor,reports,whatsapp_assistant}', 2),
  ('smart', 'Inteligente', 5990, 'month', null,
   '{"max_active_projects":3,"max_members":6,"storage_mb":10240,"ai_monthly_credits":600}',
   '{finance_full,purchases,labor,reports,reports_advanced,whatsapp_assistant,audio,documents_ai,shared_management,auto_alerts}', 3),
  ('investor', 'Investidor', 12990, 'month', null,
   '{"max_active_projects":10,"max_members":20,"storage_mb":51200,"ai_monthly_credits":2000}',
   '{finance_full,purchases,labor,reports,reports_advanced,whatsapp_assistant,audio,documents_ai,shared_management,auto_alerts,profitability,consolidated_reports}', 4),
  ('per_project_12m', 'Plano por obra (12 meses)', 39900, 'one_time', 12,
   '{"max_active_projects":1,"max_members":6,"storage_mb":10240,"ai_monthly_credits":600}',
   '{finance_full,purchases,labor,reports,reports_advanced,whatsapp_assistant,audio,documents_ai,shared_management,auto_alerts}', 5);

create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'unpaid', 'cancelled', 'expired');

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  plan_code text not null references public.plans (code),
  status public.subscription_status not null default 'active',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  provider text,                    -- 'asaas' | ...
  provider_customer_id text,
  provider_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);

create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function private.touch_updated_at();
create trigger subscriptions_audit after insert or update on public.subscriptions
  for each row execute function private.audit_row();

alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;

create policy plans_select on public.plans for select to anon, authenticated using (is_active);
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (private.is_member(workspace_id));
-- Assinaturas só são alteradas pelo backend (service role) após webhook validado do gateway.

-- Todo workspace novo começa no plano Free
create or replace function private.seed_subscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (workspace_id, plan_code, status) values (new.id, 'free', 'active');
  return new;
end;
$$;
create trigger workspaces_seed_subscription after insert on public.workspaces
  for each row execute function private.seed_subscription();

-- Limite efetivo: se a assinatura não estiver em dia, valem os limites do Free (dados nunca são apagados)
create or replace function private.workspace_limit(ws uuid, key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (p.limits ->> key)::int
       from public.subscriptions s
       join public.plans p on p.code = s.plan_code
      where s.workspace_id = ws
        and s.status in ('trialing', 'active', 'past_due')),
    (select (limits ->> key)::int from public.plans where code = 'free')
  );
$$;
grant execute on function private.workspace_limit(uuid, text) to authenticated;

create or replace function private.enforce_project_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_count integer;
  lim integer;
begin
  if new.status in ('completed', 'archived', 'cancelled') then
    return new;
  end if;
  -- Sem permissão no workspace: deixa o RLS rejeitar (não revela limites de outro cliente)
  if auth.uid() is not null and not private.can_manage(new.workspace_id) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status not in ('completed', 'archived', 'cancelled') then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('projects:' || new.workspace_id::text));
  select count(*) into active_count from public.projects
   where workspace_id = new.workspace_id
     and status not in ('completed', 'archived', 'cancelled')
     and id <> new.id;
  lim := private.workspace_limit(new.workspace_id, 'max_active_projects');
  if active_count >= lim then
    raise exception 'plan_limit_active_projects' using errcode = 'P0001', detail = lim::text;
  end if;
  return new;
end;
$$;
create trigger projects_enforce_limit before insert or update of status on public.projects
  for each row execute function private.enforce_project_limit();

create or replace function private.enforce_member_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cnt integer;
begin
  if new.status <> 'active' then
    return new;
  end if;
  -- workspace_members não tem política de INSERT: só RPCs (create_workspace, accept_workspace_invite) inserem.
  if tg_op = 'UPDATE' and old.status = 'active' then
    return new;
  end if;
  select count(*) into cnt from public.workspace_members
   where workspace_id = new.workspace_id and status = 'active' and user_id <> new.user_id;
  if cnt >= private.workspace_limit(new.workspace_id, 'max_members') then
    raise exception 'plan_limit_members' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger members_enforce_limit before insert or update of status on public.workspace_members
  for each row execute function private.enforce_member_limit();

-- ---------------------------------------------------------------------
-- Consentimentos (LGPD)
-- ---------------------------------------------------------------------
create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('terms', 'privacy_policy', 'whatsapp_messages', 'marketing', 'ai_processing')),
  document_version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  ip_hash text,
  user_agent text
);
create index user_consents_user_idx on public.user_consents (user_id, purpose);

alter table public.user_consents enable row level security;
create policy consents_select on public.user_consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_insert on public.user_consents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy consents_update on public.user_consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Onboarding atômico
-- p: { full_name, phone, city, state, project_type, situation, project_name, address_line,
--      area_m2, budget_cents, start_date, expected_end_date, stage_mode ('default'|'custom'|'none'),
--      custom_stages: [text], workspace_name }
-- ---------------------------------------------------------------------
create or replace function public.complete_onboarding(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  ws uuid;
  proj uuid;
  st text;
  idx integer := 0;
  sit public.project_situation := nullif(p ->> 'situation', '')::public.project_situation;
  default_stages text[] := array[
    'Planejamento e documentação', 'Preparação do terreno', 'Fundação', 'Estrutura', 'Alvenaria',
    'Cobertura', 'Instalações elétricas', 'Instalações hidráulicas', 'Revestimentos', 'Pintura',
    'Acabamentos', 'Limpeza e entrega'];
  stages text[];
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if coalesce(trim(p ->> 'full_name'), '') = '' or coalesce(trim(p ->> 'project_name'), '') = '' then
    raise exception 'missing_required_fields' using errcode = '22023';
  end if;

  update public.profiles
     set full_name = trim(p ->> 'full_name'),
         phone = nullif(trim(p ->> 'phone'), ''),
         city = nullif(trim(p ->> 'city'), ''),
         state = nullif(upper(trim(p ->> 'state')), '')
   where id = uid;

  -- Reaproveita um workspace do qual o usuário já é proprietário (idempotência em caso de reenvio)
  select m.workspace_id into ws from public.workspace_members m
   where m.user_id = uid and m.role = 'owner' and m.status = 'active'
   order by m.created_at limit 1;

  if ws is null then
    insert into public.workspaces (name, kind, created_by)
    values (coalesce(nullif(trim(p ->> 'workspace_name'), ''), 'Obras de ' || split_part(trim(p ->> 'full_name'), ' ', 1)), 'person', uid)
    returning id into ws;
    insert into public.workspace_members (workspace_id, user_id, role) values (ws, uid, 'owner');
  end if;

  insert into public.projects (
    workspace_id, name, type, situation, status, address_line, area_m2, budget_cents,
    start_date, expected_end_date, created_by
  ) values (
    ws,
    trim(p ->> 'project_name'),
    coalesce(nullif(p ->> 'project_type', '')::public.project_type, 'residential_construction'),
    sit,
    case sit when 'in_progress' then 'in_progress'::public.project_status
             when 'finishing' then 'finishing'::public.project_status
             else 'planning'::public.project_status end,
    nullif(trim(p ->> 'address_line'), ''),
    nullif(p ->> 'area_m2', '')::numeric,
    coalesce(nullif(p ->> 'budget_cents', '')::bigint, 0),
    nullif(p ->> 'start_date', '')::date,
    nullif(p ->> 'expected_end_date', '')::date,
    uid
  ) returning id into proj;

  stages := case coalesce(p ->> 'stage_mode', 'default')
    when 'default' then default_stages
    when 'custom' then array(select trim(x) from jsonb_array_elements_text(coalesce(p -> 'custom_stages', '[]'::jsonb)) x where trim(x) <> '')
    else array[]::text[] end;

  foreach st in array stages loop
    idx := idx + 1;
    insert into public.project_stages (workspace_id, project_id, name, position)
    values (ws, proj, left(st, 80), idx);
  end loop;

  if coalesce((p ->> 'accept_whatsapp')::boolean, false) then
    insert into public.user_consents (user_id, purpose, document_version) values (uid, 'whatsapp_messages', 'v1');
  end if;

  update public.profiles
     set onboarding_completed_at = now(), default_workspace_id = ws
   where id = uid;

  return jsonb_build_object('workspace_id', ws, 'project_id', proj);
end;
$$;

revoke execute on function public.complete_onboarding(jsonb) from public, anon;
grant execute on function public.complete_onboarding(jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Storage: bucket privado. Caminho obrigatório: {workspace_id}/{project_id|_}/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-files', 'workspace-files', false, 20971520,
        array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do nothing;

create or replace function private.storage_workspace(name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return (string_to_array(name, '/'))[1]::uuid;
exception when others then
  return null;
end;
$$;
grant execute on function private.storage_workspace(text) to authenticated;

create policy workspace_files_select on storage.objects for select to authenticated
  using (bucket_id = 'workspace-files' and private.is_member(private.storage_workspace(name)));
create policy workspace_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'workspace-files' and private.can_write(private.storage_workspace(name)));
create policy workspace_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'workspace-files' and private.can_manage(private.storage_workspace(name)));
