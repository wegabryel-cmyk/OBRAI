-- =====================================================================
-- Obraí — 0002 Obras, etapas, orçamento e cadastros auxiliares
-- =====================================================================

create type public.project_type as enum (
  'residential_construction', 'residential_renovation',
  'commercial_construction', 'commercial_renovation',
  'build_to_sell', 'build_to_rent', 'other'
);

create type public.project_status as enum (
  'planning', 'in_progress', 'paused', 'finishing', 'completed', 'archived', 'cancelled'
);

create type public.project_situation as enum ('planning', 'not_started', 'in_progress', 'finishing');

-- ---------------------------------------------------------------------
-- Obras
-- ---------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  type public.project_type not null default 'residential_construction',
  status public.project_status not null default 'planning',
  situation public.project_situation,
  description text check (char_length(description) <= 4000),
  notes text check (char_length(notes) <= 4000),
  address_line text check (char_length(address_line) <= 200),
  city text check (char_length(city) <= 80),
  state char(2),
  area_m2 numeric(12,2) check (area_m2 is null or area_m2 > 0),
  -- Orçamento aprovado total (centavos). Alterações somente por ação explícita + revisão.
  budget_cents bigint not null default 0 check (budget_cents >= 0),
  contingency_cents bigint not null default 0 check (contingency_cents >= 0),
  budget_alert_thresholds smallint[] not null default '{75,90,100}',
  start_date date,
  expected_end_date date,
  cover_path text,
  -- Progresso físico manual (0-100). Se nulo, calcula-se pela média ponderada das etapas.
  physical_progress_override smallint check (physical_progress_override between 0 and 100),
  archived_at timestamptz,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  check (expected_end_date is null or start_date is null or expected_end_date >= start_date)
);

create index projects_ws_idx on public.projects (workspace_id, status);

create trigger projects_touch before update on public.projects
  for each row execute function private.touch_updated_at();
create trigger projects_audit after insert or update or delete on public.projects
  for each row execute function private.audit_row();

-- Restrição de acesso por obra (quando workspace_members.all_projects = false)
create table public.member_project_access (
  workspace_id uuid not null,
  project_id uuid not null,
  user_id uuid not null,
  primary key (project_id, user_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);

-- Versão que não consulta a tabela projects (usada na política da própria tabela,
-- inclusive em INSERT ... RETURNING, quando a linha nova ainda não é visível)
create or replace function private.can_access_project_in(ws uuid, p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.all_projects
        or exists (select 1 from public.member_project_access a where a.project_id = p and a.user_id = m.user_id)
      )
  );
$$;
grant execute on function private.can_access_project_in(uuid, uuid) to authenticated;

create or replace function private.can_access_project(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects pr
    join public.workspace_members m
      on m.workspace_id = pr.workspace_id
     and m.user_id = (select auth.uid())
     and m.status = 'active'
    where pr.id = p
      and (
        m.all_projects
        or exists (select 1 from public.member_project_access a where a.project_id = p and a.user_id = m.user_id)
      )
  );
$$;
grant execute on function private.can_access_project(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Etapas (orçamento por etapa)
-- ---------------------------------------------------------------------
create table public.project_stages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  position smallint not null default 0,
  planned_cents bigint not null default 0 check (planned_cents >= 0),
  physical_progress smallint not null default 0 check (physical_progress between 0 and 100),
  planned_start date,
  planned_end date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);

create index project_stages_project_idx on public.project_stages (project_id, position);

create trigger project_stages_touch before update on public.project_stages
  for each row execute function private.touch_updated_at();
create trigger project_stages_audit after insert or update or delete on public.project_stages
  for each row execute function private.audit_row();

-- Revisões de orçamento: histórico imutável do orçamento aprovado
create table public.budget_revisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  version integer not null,
  reason text not null check (char_length(reason) between 1 and 500),
  budget_cents bigint not null,
  contingency_cents bigint not null,
  stages jsonb not null, -- [{stage_id, name, planned_cents}]
  approved_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (project_id, version),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- Cadastros auxiliares
-- ---------------------------------------------------------------------
create table public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  slug text not null,
  is_system boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, slug),
  unique (id, workspace_id)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  document text check (char_length(document) <= 20),
  phone text check (char_length(phone) <= 32),
  email text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);

create table public.workers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  trade text check (char_length(trade) <= 60), -- pedreiro, eletricista...
  phone text check (char_length(phone) <= 32),
  daily_rate_cents bigint check (daily_rate_cents is null or daily_rate_cents >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);

-- Contas financeiras informadas manualmente (não há integração bancária)
create type public.account_kind as enum ('checking', 'savings', 'cash', 'credit_card', 'other');

create table public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind public.account_kind not null default 'checking',
  opening_balance_cents bigint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);

-- Categorias iniciais criadas para cada workspace novo
create or replace function private.seed_workspace_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.finance_categories (workspace_id, name, slug, is_system)
  select new.id, c.name, c.slug, true
  from (values
    ('Materiais de construção','materiais'),
    ('Mão de obra','mao-de-obra'),
    ('Ferramentas','ferramentas'),
    ('Equipamentos','equipamentos'),
    ('Fretes','fretes'),
    ('Projetos','projetos'),
    ('Documentação','documentacao'),
    ('Licenças','licencas'),
    ('Serviços terceirizados','servicos'),
    ('Alimentação','alimentacao'),
    ('Transporte','transporte'),
    ('Terreno','terreno'),
    ('Acabamento','acabamento'),
    ('Imprevistos','imprevistos'),
    ('Outros','outros')
  ) as c(name, slug);

  insert into public.finance_accounts (workspace_id, name, kind)
  values (new.id, 'Conta principal', 'checking');
  return new;
end;
$$;

create trigger workspaces_seed after insert on public.workspaces
  for each row execute function private.seed_workspace_defaults();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.member_project_access enable row level security;
alter table public.project_stages enable row level security;
alter table public.budget_revisions enable row level security;
alter table public.finance_categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.workers enable row level security;
alter table public.finance_accounts enable row level security;

-- Obras
create policy projects_select on public.projects for select to authenticated
  using (private.can_access_project_in(workspace_id, id));
create policy projects_insert on public.projects for insert to authenticated
  with check (private.can_manage(workspace_id));
create policy projects_update on public.projects for update to authenticated
  using (private.can_manage(workspace_id) and private.can_access_project_in(workspace_id, id))
  with check (private.can_manage(workspace_id));
create policy projects_delete on public.projects for delete to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]));

create policy mpa_select on public.member_project_access for select to authenticated
  using (private.is_member(workspace_id));
create policy mpa_write on public.member_project_access for all to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]))
  with check (private.has_role(workspace_id, array['owner','admin']::public.member_role[]));

-- Etapas: leitura por quem acessa a obra; edição por gestores; progresso físico também por mestre de obras
create policy stages_select on public.project_stages for select to authenticated
  using (private.can_access_project(project_id));
create policy stages_insert on public.project_stages for insert to authenticated
  with check (private.can_manage(workspace_id) and private.can_access_project(project_id));
create policy stages_update on public.project_stages for update to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id))
  with check (private.can_write(workspace_id) and private.can_access_project(project_id));
create policy stages_delete on public.project_stages for delete to authenticated
  using (private.can_manage(workspace_id) and private.can_access_project(project_id));

-- Mestre de obras / colaborador só podem alterar o progresso físico; valores planejados exigem gestor
create or replace function private.protect_stage_budget()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and (new.planned_cents <> old.planned_cents or new.name <> old.name or new.project_id <> old.project_id or new.workspace_id <> old.workspace_id)
     and not private.can_manage(old.workspace_id) then
    raise exception 'forbidden_budget_change' using errcode = '42501';
  end if;
  if new.project_id <> old.project_id or new.workspace_id <> old.workspace_id then
    raise exception 'immutable_relationship' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger project_stages_protect before update on public.project_stages
  for each row execute function private.protect_stage_budget();

create policy budget_revisions_select on public.budget_revisions for select to authenticated
  using (private.can_access_project(project_id));
-- inserção somente via RPC revise_budget

-- Cadastros auxiliares: membros leem, quem escreve pode cadastrar
create policy categories_select on public.finance_categories for select to authenticated
  using (private.is_member(workspace_id));
create policy categories_write on public.finance_categories for insert to authenticated
  with check (private.can_manage(workspace_id) and not is_system);
create policy categories_update on public.finance_categories for update to authenticated
  using (private.can_manage(workspace_id) and not is_system)
  with check (private.can_manage(workspace_id) and not is_system);

create policy suppliers_select on public.suppliers for select to authenticated
  using (private.is_member(workspace_id));
create policy suppliers_insert on public.suppliers for insert to authenticated
  with check (private.can_write(workspace_id));
create policy suppliers_update on public.suppliers for update to authenticated
  using (private.can_write(workspace_id)) with check (private.can_write(workspace_id));

create policy workers_select on public.workers for select to authenticated
  using (private.is_member(workspace_id));
create policy workers_insert on public.workers for insert to authenticated
  with check (private.can_write(workspace_id));
create policy workers_update on public.workers for update to authenticated
  using (private.can_write(workspace_id)) with check (private.can_write(workspace_id));

create policy accounts_select on public.finance_accounts for select to authenticated
  using (private.is_member(workspace_id) and private.module_allowed(workspace_id, 'finance'));
create policy accounts_insert on public.finance_accounts for insert to authenticated
  with check (private.can_manage(workspace_id));
create policy accounts_update on public.finance_accounts for update to authenticated
  using (private.can_manage(workspace_id)) with check (private.can_manage(workspace_id));

-- ---------------------------------------------------------------------
-- RPC: revisão de orçamento (única forma de alterar o orçamento aprovado com histórico)
-- p_stages: [{"stage_id": uuid, "planned_cents": int}]
-- ---------------------------------------------------------------------
create or replace function public.revise_budget(
  p_project uuid,
  p_budget_cents bigint,
  p_contingency_cents bigint,
  p_stages jsonb,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  pr public.projects;
  next_version integer;
  s jsonb;
begin
  select * into pr from public.projects where id = p_project for update;
  if pr.id is null or not private.can_access_project(p_project) or not private.can_manage(pr.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_budget_cents < 0 or p_contingency_cents < 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  for s in select * from jsonb_array_elements(coalesce(p_stages, '[]'::jsonb)) loop
    if (s ->> 'planned_cents')::bigint < 0 then
      raise exception 'invalid_amount' using errcode = '22023';
    end if;
    update public.project_stages
       set planned_cents = (s ->> 'planned_cents')::bigint
     where id = (s ->> 'stage_id')::uuid and project_id = p_project;
    if not found then
      raise exception 'stage_not_in_project' using errcode = '22023';
    end if;
  end loop;

  update public.projects
     set budget_cents = p_budget_cents, contingency_cents = p_contingency_cents
   where id = p_project;

  select coalesce(max(version), 0) + 1 into next_version from public.budget_revisions where project_id = p_project;

  insert into public.budget_revisions (workspace_id, project_id, version, reason, budget_cents, contingency_cents, stages, approved_by)
  select pr.workspace_id, p_project, next_version, trim(p_reason), p_budget_cents, p_contingency_cents,
         coalesce(jsonb_agg(jsonb_build_object('stage_id', st.id, 'name', st.name, 'planned_cents', st.planned_cents) order by st.position), '[]'::jsonb),
         auth.uid()
  from public.project_stages st where st.project_id = p_project;

  return next_version;
end;
$$;

revoke execute on function public.revise_budget(uuid, bigint, bigint, jsonb, text) from public, anon;
grant execute on function public.revise_budget(uuid, bigint, bigint, jsonb, text) to authenticated;

-- Transferência autorizada de orçamento entre etapas (gera revisão)
create or replace function public.transfer_stage_budget(
  p_project uuid, p_from_stage uuid, p_to_stage uuid, p_amount_cents bigint, p_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  pr public.projects;
  from_planned bigint;
  stages jsonb;
begin
  select * into pr from public.projects where id = p_project;
  if pr.id is null or not private.can_manage(pr.workspace_id) or not private.can_access_project(p_project) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_amount_cents <= 0 or p_from_stage = p_to_stage then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  select planned_cents into from_planned from public.project_stages where id = p_from_stage and project_id = p_project;
  if from_planned is null or not exists (select 1 from public.project_stages where id = p_to_stage and project_id = p_project) then
    raise exception 'stage_not_in_project' using errcode = '22023';
  end if;
  if from_planned < p_amount_cents then
    raise exception 'insufficient_stage_budget' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object(
           'stage_id', id,
           'planned_cents', planned_cents
             - case when id = p_from_stage then p_amount_cents else 0 end
             + case when id = p_to_stage then p_amount_cents else 0 end))
    into stages
    from public.project_stages where id in (p_from_stage, p_to_stage);

  return public.revise_budget(p_project, pr.budget_cents, pr.contingency_cents, stages, p_reason);
end;
$$;

revoke execute on function public.transfer_stage_budget(uuid, uuid, uuid, bigint, text) from public, anon;
grant execute on function public.transfer_stage_budget(uuid, uuid, uuid, bigint, text) to authenticated;
