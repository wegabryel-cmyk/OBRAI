-- =====================================================================
-- Obraí — 0008 Assistente: ações pendentes com confirmação, conversas e consumo de IA (Fase 5)
-- Princípios (seção 24 do prompt mestre):
--  * A IA nunca grava diretamente: ela PREPARA uma ação pendente; só a pessoa confirma.
--  * A confirmação é do próprio usuário, no workspace/obra da ação, com prazo, uso único,
--    idempotente, auditada e presa ao conteúdo exato (hash) — nada muda em silêncio.
--  * Corrigir gera nova versão (a anterior fica "substituída").
--  * A execução roda como o usuário (SECURITY INVOKER): RLS e permissões valem normalmente.
-- =====================================================================

create type public.pending_action_kind as enum ('expense', 'income', 'contribution', 'payment', 'shopping_item', 'diary', 'task');
create type public.pending_action_status as enum ('pending', 'confirmed', 'cancelled', 'expired', 'superseded');
create type public.assistant_channel as enum ('web', 'whatsapp');

create table public.ai_pending_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.pending_action_kind not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 16000),
  summary text not null check (char_length(summary) between 3 and 500),
  payload_hash text generated always as (md5(payload::text)) stored,
  version integer not null default 1,
  supersedes_id uuid references public.ai_pending_actions (id),
  status public.pending_action_status not null default 'pending',
  channel public.assistant_channel not null default 'web',
  expires_at timestamptz not null default now() + interval '24 hours',
  result_ids uuid[],
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);
create index ai_pending_user_idx on public.ai_pending_actions (user_id, status, created_at desc);
create trigger ai_pending_audit after insert or update on public.ai_pending_actions for each row execute function private.audit_row();

-- Conteúdo é imutável depois de criado (só status/resultado mudam)
create or replace function private.protect_pending_action()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.payload is distinct from old.payload or new.kind <> old.kind or new.user_id <> old.user_id
     or new.workspace_id <> old.workspace_id or new.project_id is distinct from old.project_id then
    raise exception 'pending_action_immutable' using errcode = '22023';
  end if;
  if old.status <> 'pending' and new.status is distinct from old.status then
    raise exception 'pending_action_closed' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger ai_pending_protect before update on public.ai_pending_actions for each row execute function private.protect_pending_action();

alter table public.ai_pending_actions enable row level security;
create policy pending_select on public.ai_pending_actions for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy pending_insert on public.ai_pending_actions for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and private.can_contribute(workspace_id)
              and (project_id is null or private.can_access_project_in(workspace_id, project_id)));
create policy pending_update on public.ai_pending_actions for update to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id))
  with check (user_id = (select auth.uid()));

-- Cria uma nova versão (correção) e marca a anterior como substituída, de forma atômica
create or replace function public.revise_pending_action(p_previous uuid, p_payload jsonb, p_summary text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  prev public.ai_pending_actions;
  new_id uuid;
begin
  select * into prev from public.ai_pending_actions where id = p_previous for update;
  if prev.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if prev.status <> 'pending' then raise exception 'pending_action_closed' using errcode = '22023'; end if;
  update public.ai_pending_actions set status = 'superseded' where id = p_previous;
  insert into public.ai_pending_actions (workspace_id, project_id, user_id, kind, payload, summary, version, supersedes_id, channel)
  values (prev.workspace_id, prev.project_id, prev.user_id, prev.kind, p_payload, p_summary, prev.version + 1, prev.id, prev.channel)
  returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.revise_pending_action(uuid, jsonb, text) from public, anon;
grant execute on function public.revise_pending_action(uuid, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------
-- Confirmação: uso único, com prazo, presa ao hash do conteúdo, idempotente
-- ---------------------------------------------------------------------
create or replace function public.confirm_pending_action(p_id uuid, p_hash text)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  a public.ai_pending_actions;
  p jsonb;
  ids uuid[];
  new_id uuid;
  src text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into a from public.ai_pending_actions where id = p_id for update;
  if a.id is null or a.user_id <> auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if a.status = 'confirmed' then return a.result_ids; end if; -- idempotente: repetir a confirmação devolve o mesmo resultado
  if a.status <> 'pending' then raise exception 'pending_action_closed' using errcode = '22023'; end if;
  if a.expires_at < now() then
    update public.ai_pending_actions set status = 'expired' where id = p_id;
    return null;
  end if;
  if p_hash is distinct from a.payload_hash then raise exception 'pending_action_changed' using errcode = '22023'; end if;

  p := a.payload;
  src := case when a.channel = 'whatsapp' then 'whatsapp' else 'web_assistant' end;

  if a.kind in ('expense', 'income', 'contribution') then
    ids := public.record_entry(p || jsonb_build_object(
      'workspace_id', a.workspace_id, 'project_id', a.project_id, 'kind', a.kind::text,
      'source', src, 'idempotency_key', 'ai:' || a.id::text));
  elsif a.kind = 'payment' then
    insert into public.entry_payments (workspace_id, entry_id, amount_cents, paid_on, account_id, method, notes, created_by)
    values (a.workspace_id, (p ->> 'entry_id')::uuid, (p ->> 'amount_cents')::bigint,
            coalesce(nullif(p ->> 'paid_on', '')::date, current_date), nullif(p ->> 'account_id', '')::uuid,
            nullif(p ->> 'payment_method', '')::public.payment_method, nullif(p ->> 'notes', ''), auth.uid())
    returning id into new_id;
    ids := array[new_id];
  elsif a.kind = 'shopping_item' then
    insert into public.shopping_items (workspace_id, project_id, name, quantity, unit, priority, needed_by, notes, created_by)
    values (a.workspace_id, a.project_id, p ->> 'name', (p ->> 'quantity')::numeric, coalesce(nullif(p ->> 'unit', ''), 'un'),
            coalesce(nullif(p ->> 'priority', ''), 'normal')::public.priority_level, nullif(p ->> 'needed_by', '')::date,
            nullif(p ->> 'notes', ''), auth.uid())
    returning id into new_id;
    ids := array[new_id];
  elsif a.kind = 'diary' then
    insert into public.diary_entries (workspace_id, project_id, entry_date, activities, services, occurrences, unforeseen, notes,
                                      materials_received, materials_used, workers_present, status, source, created_by)
    values (a.workspace_id, a.project_id, coalesce(nullif(p ->> 'entry_date', '')::date, current_date),
            nullif(p ->> 'activities', ''), nullif(p ->> 'services', ''), nullif(p ->> 'occurrences', ''), nullif(p ->> 'unforeseen', ''),
            nullif(p ->> 'notes', ''), nullif(p ->> 'materials_received', ''), nullif(p ->> 'materials_used', ''),
            nullif(p ->> 'workers_present', '')::smallint, 'published', src::public.entry_source, auth.uid())
    returning id into new_id;
    ids := array[new_id];
  elsif a.kind = 'task' then
    insert into public.project_tasks (workspace_id, project_id, name, assignee_name, start_date, due_date, priority, notes, created_by)
    values (a.workspace_id, a.project_id, p ->> 'name', nullif(p ->> 'assignee_name', ''), nullif(p ->> 'start_date', '')::date,
            nullif(p ->> 'due_date', '')::date, coalesce(nullif(p ->> 'priority', ''), 'normal')::public.priority_level,
            nullif(p ->> 'notes', ''), auth.uid())
    returning id into new_id;
    ids := array[new_id];
  end if;

  update public.ai_pending_actions set status = 'confirmed', confirmed_at = now(), result_ids = ids where id = p_id;
  return ids;
end;
$$;
revoke execute on function public.confirm_pending_action(uuid, text) from public, anon;
grant execute on function public.confirm_pending_action(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- Conversas do assistente (histórico do próprio usuário)
-- ---------------------------------------------------------------------
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel public.assistant_channel not null default 'web',
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  pending_action_ids uuid[],
  created_at timestamptz not null default now()
);
create index ai_messages_user_idx on public.ai_messages (user_id, workspace_id, created_at desc);
alter table public.ai_messages enable row level security;
create policy ai_messages_select on public.ai_messages for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy ai_messages_insert on public.ai_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy ai_messages_delete on public.ai_messages for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Consumo de IA por workspace/mês (franquia do plano: plans.limits.ai_monthly_credits)
-- ---------------------------------------------------------------------
create table public.ai_usage (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  month date not null,
  credits_used integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  primary key (workspace_id, month)
);
alter table public.ai_usage enable row level security;
create policy ai_usage_select on public.ai_usage for select to authenticated using (private.is_member(workspace_id));

-- Reserva 1 crédito antes de chamar o provedor; retorna false quando a franquia acabou
create or replace function public.consume_ai_credit(p_workspace uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim integer;
  used integer;
  m date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or not private.is_member(p_workspace) then raise exception 'forbidden' using errcode = '42501'; end if;
  lim := coalesce(private.workspace_limit(p_workspace, 'ai_monthly_credits'), 0);
  insert into public.ai_usage (workspace_id, month) values (p_workspace, m) on conflict do nothing;
  select credits_used into used from public.ai_usage where workspace_id = p_workspace and month = m for update;
  if used >= lim then return false; end if;
  update public.ai_usage set credits_used = credits_used + 1 where workspace_id = p_workspace and month = m;
  return true;
end;
$$;
revoke execute on function public.consume_ai_credit(uuid) from public, anon;
grant execute on function public.consume_ai_credit(uuid) to authenticated;

create or replace function public.record_ai_tokens(p_workspace uuid, p_input bigint, p_output bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ai_usage set input_tokens = input_tokens + greatest(p_input, 0), output_tokens = output_tokens + greatest(p_output, 0)
   where workspace_id = p_workspace and month = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
     and private.is_member(p_workspace);
$$;
revoke execute on function public.record_ai_tokens(uuid, bigint, bigint) from public, anon;
grant execute on function public.record_ai_tokens(uuid, bigint, bigint) to authenticated;

-- Histórico de preços por fornecedor (cotações e pedidos registrados pelo próprio workspace)
create view public.v_price_history
with (security_invoker = true) as
select poi.workspace_id, po.project_id, po.supplier_id, s.name as supplier_name, poi.description as item, poi.unit,
       poi.quantity, poi.unit_price_cents, po.created_at::date as date, 'pedido'::text as source
  from public.purchase_order_items poi
  join public.purchase_orders po on po.id = poi.purchase_order_id
  join public.suppliers s on s.id = po.supplier_id
union all
select qi.workspace_id, q.project_id, q.supplier_id, s.name, si.name, si.unit, qi.quantity, qi.unit_price_cents, q.created_at::date, 'cotação'
  from public.quotation_items qi
  join public.quotations q on q.id = qi.quotation_id
  join public.shopping_items si on si.id = qi.shopping_item_id
  join public.suppliers s on s.id = q.supplier_id;
grant select on public.v_price_history to authenticated;
revoke all on public.v_price_history from anon;
