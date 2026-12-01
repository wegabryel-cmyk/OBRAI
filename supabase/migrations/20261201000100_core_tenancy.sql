-- =====================================================================
-- Obraí — 0001 Núcleo multitenant: perfis, workspaces, membros, convites, auditoria
-- =====================================================================
-- Convenções:
--  * Toda tabela privada possui workspace_id e RLS habilitado.
--  * Funções auxiliares de autorização ficam no schema "private" (não exposto pela API).
--  * Valores monetários: bigint em centavos (nunca float).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.workspace_kind as enum ('person', 'family', 'partnership', 'investor', 'small_business');

create type public.member_role as enum (
  'owner',        -- Proprietário
  'admin',        -- Administrador
  'partner',      -- Familiar ou sócio
  'collaborator', -- Colaborador
  'foreman',      -- Mestre de obras
  'engineer',     -- Engenheiro convidado
  'viewer'        -- Visualizador
);

create type public.member_status as enum ('active', 'revoked');

-- ---------------------------------------------------------------------
-- Utilitário: updated_at
-- ---------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 32),
  city text check (char_length(city) <= 80),
  state char(2),
  avatar_path text,
  onboarding_completed_at timestamptz,
  default_workspace_id uuid,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Cria o perfil automaticamente quando um usuário se cadastra.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  -- Aceite dos Termos e da Política de Privacidade registrado no cadastro (LGPD)
  if nullif(new.raw_user_meta_data ->> 'terms_version', '') is not null then
    insert into public.user_consents (user_id, purpose, document_version)
    values (new.id, 'terms', new.raw_user_meta_data ->> 'terms_version'),
           (new.id, 'privacy_policy', new.raw_user_meta_data ->> 'terms_version');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Impede que o usuário se promova a superadministrador.
create or replace function private.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_platform_admin := old.is_platform_admin;
    new.id := old.id;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function private.protect_profile_columns();

-- ---------------------------------------------------------------------
-- Workspaces
-- ---------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  kind public.workspace_kind not null default 'person',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger workspaces_touch before update on public.workspaces
  for each row execute function private.touch_updated_at();

alter table public.profiles
  add constraint profiles_default_workspace_fk
  foreign key (default_workspace_id) references public.workspaces (id) on delete set null;

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  status public.member_status not null default 'active',
  -- null = acesso a todas as obras; caso contrário, somente às obras listadas em member_project_access
  all_projects boolean not null default true,
  -- módulos bloqueados para este membro (ex.: {'finance'})
  blocked_modules text[] not null default '{}',
  invited_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id) where status = 'active';

-- ---------------------------------------------------------------------
-- Funções de autorização (SECURITY DEFINER para evitar recursão de RLS)
-- ---------------------------------------------------------------------
create or replace function private.member_role(ws uuid)
returns public.member_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.workspace_members m
  where m.workspace_id = ws
    and m.user_id = (select auth.uid())
    and m.status = 'active';
$$;

create or replace function private.is_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function private.has_role(ws uuid, roles public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.member_role(ws) = any (roles), false);
$$;

-- Pode escrever (registrar informações) no workspace
create or replace function private.can_write(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(ws, array['owner','admin','partner','collaborator','foreman']::public.member_role[]);
$$;

-- Pode gerenciar (configurações, orçamento aprovado, exclusões)
create or replace function private.can_manage(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(ws, array['owner','admin','partner']::public.member_role[]);
$$;

create or replace function private.module_allowed(ws uuid, module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and not (module = any (m.blocked_modules))
  );
$$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- Convites
-- ---------------------------------------------------------------------
create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role public.member_role not null check (role <> 'owner'),
  token_hash text not null unique,
  invited_by uuid not null references auth.users (id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index workspace_invites_ws_idx on public.workspace_invites (workspace_id);

-- ---------------------------------------------------------------------
-- Auditoria (somente inserção via triggers / funções)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid references public.workspaces (id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_ws_idx on public.audit_logs (workspace_id, created_at desc);

create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ws uuid;
  rid text;
begin
  if tg_op = 'DELETE' then
    ws := (to_jsonb(old) ->> 'workspace_id')::uuid;
    rid := coalesce(to_jsonb(old) ->> 'id', to_jsonb(old) ->> 'user_id');
  else
    ws := (to_jsonb(new) ->> 'workspace_id')::uuid;
    rid := coalesce(to_jsonb(new) ->> 'id', to_jsonb(new) ->> 'user_id');
  end if;
  if tg_table_name = 'workspaces' then
    ws := coalesce((to_jsonb(new) ->> 'id')::uuid, (to_jsonb(old) ->> 'id')::uuid);
  end if;

  insert into public.audit_logs (workspace_id, actor_id, action, entity, entity_id, before_data, after_data)
  values (
    ws,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    rid,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger workspace_members_audit after insert or update or delete on public.workspace_members
  for each row execute function private.audit_row();
create trigger workspaces_audit after update or delete on public.workspaces
  for each row execute function private.audit_row();
create trigger workspace_invites_audit after insert or update on public.workspace_invites
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.audit_logs enable row level security;

-- Perfis: o próprio usuário, ou membros que compartilham workspace (somente leitura de nome)
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.workspace_members mine
      join public.workspace_members theirs on theirs.workspace_id = mine.workspace_id
      where mine.user_id = (select auth.uid()) and mine.status = 'active'
        and theirs.user_id = profiles.id and theirs.status = 'active'
    )
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Workspaces: membros leem; gestores atualizam; criação somente via RPC create_workspace
create policy workspaces_select on public.workspaces for select to authenticated
  using (private.is_member(id));
create policy workspaces_update on public.workspaces for update to authenticated
  using (private.has_role(id, array['owner','admin']::public.member_role[]))
  with check (private.has_role(id, array['owner','admin']::public.member_role[]));

-- Membros
create policy members_select on public.workspace_members for select to authenticated
  using (private.is_member(workspace_id));
create policy members_update on public.workspace_members for update to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]) and role <> 'owner')
  with check (private.has_role(workspace_id, array['owner','admin']::public.member_role[]) and role <> 'owner');

-- Convites: somente owner/admin
create policy invites_select on public.workspace_invites for select to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]));
create policy invites_insert on public.workspace_invites for insert to authenticated
  with check (
    private.has_role(workspace_id, array['owner','admin']::public.member_role[])
    and invited_by = (select auth.uid())
  );
create policy invites_update on public.workspace_invites for update to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]))
  with check (private.has_role(workspace_id, array['owner','admin']::public.member_role[]));

-- Auditoria: owner/admin leem o próprio workspace. Ninguém escreve diretamente.
create policy audit_select on public.audit_logs for select to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]));

-- ---------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------
create or replace function public.create_workspace(p_name text, p_kind public.workspace_kind default 'person')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  ws uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.workspaces (name, kind, created_by)
  values (trim(p_name), p_kind, uid)
  returning id into ws;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (ws, uid, 'owner');

  update public.profiles set default_workspace_id = coalesce(default_workspace_id, ws) where id = uid;
  return ws;
end;
$$;

revoke execute on function public.create_workspace(text, public.workspace_kind) from public, anon;
grant execute on function public.create_workspace(text, public.workspace_kind) to authenticated;

-- Aceitar convite: valida token (hash), e-mail do usuário e expiração.
create or replace function public.accept_workspace_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  inv public.workspace_invites;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select email into user_email from auth.users where id = uid;

  select * into inv from public.workspace_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;

  if inv.id is null or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'invite_invalid' using errcode = '22023';
  end if;
  if lower(inv.email) <> lower(user_email) then
    raise exception 'invite_email_mismatch' using errcode = '42501';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role, invited_by)
  values (inv.workspace_id, uid, inv.role, inv.invited_by)
  on conflict (workspace_id, user_id) do update
    set role = excluded.role, status = 'active', revoked_at = null;

  update public.workspace_invites set accepted_at = now(), accepted_by = uid where id = inv.id;
  -- Quem entra por convite não precisa criar a própria obra: o onboarding é considerado concluído
  update public.profiles
     set default_workspace_id = coalesce(default_workspace_id, inv.workspace_id),
         onboarding_completed_at = coalesce(onboarding_completed_at, now())
   where id = uid;
  return inv.workspace_id;
end;
$$;

revoke execute on function public.accept_workspace_invite(text) from public, anon;
grant execute on function public.accept_workspace_invite(text) to authenticated;

-- Revogar acesso de um membro (não remove o histórico)
create or replace function public.revoke_workspace_member(p_workspace uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role(p_workspace, array['owner','admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.workspace_members where workspace_id = p_workspace and user_id = p_user and role = 'owner') then
    raise exception 'cannot_revoke_owner' using errcode = '42501';
  end if;
  update public.workspace_members
     set status = 'revoked', revoked_at = now()
   where workspace_id = p_workspace and user_id = p_user;
end;
$$;

revoke execute on function public.revoke_workspace_member(uuid, uuid) from public, anon;
grant execute on function public.revoke_workspace_member(uuid, uuid) to authenticated;
