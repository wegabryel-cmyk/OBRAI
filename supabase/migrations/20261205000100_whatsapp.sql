-- Fase 6: WhatsApp Business (Meta Cloud API)
-- Vínculo número ↔ usuário por código temporário, eventos do webhook deduplicados por wamid,
-- fila de processamento com novas tentativas e fila de envio (outbox).
-- Tabelas de fila e vínculo só são lidas/escritas pelo servidor (chave secreta) ou por RPCs;
-- a pessoa vê e remove apenas os próprios vínculos.

-- ---------------------------------------------------------------------------
-- Códigos de vínculo (6 dígitos, guardados como hash, 10 minutos, uso único)
-- ---------------------------------------------------------------------------
create table public.whatsapp_link_codes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null default now() + interval '10 minutes',
  used_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);
create index whatsapp_link_codes_hash_idx on public.whatsapp_link_codes (code_hash) where used_at is null;
create index whatsapp_link_codes_user_idx on public.whatsapp_link_codes (user_id, created_at desc);
alter table public.whatsapp_link_codes enable row level security;
-- sem políticas: somente RPCs (security definer) e o servidor acessam

-- ---------------------------------------------------------------------------
-- Vínculos ativos (um número só pode estar ligado a uma pessoa/workspace)
-- ---------------------------------------------------------------------------
create table public.whatsapp_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  phone text not null unique check (phone ~ '^[0-9]{10,15}$'),
  active_project_id uuid,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade,
  foreign key (active_project_id, workspace_id) references public.projects (id, workspace_id) on delete set null (active_project_id)
);
create index whatsapp_links_user_idx on public.whatsapp_links (user_id);
alter table public.whatsapp_links enable row level security;

create policy whatsapp_links_select on public.whatsapp_links
  for select to authenticated using (user_id = (select auth.uid()));
create policy whatsapp_links_delete on public.whatsapp_links
  for delete to authenticated using (user_id = (select auth.uid()));
create policy whatsapp_links_update on public.whatsapp_links
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (active_project_id is null or private.can_access_project_in(workspace_id, active_project_id)));
-- a pessoa só pode trocar a obra ativa; o resto é imutável
revoke update on public.whatsapp_links from authenticated;
grant update (active_project_id) on public.whatsapp_links to authenticated;
-- auditoria sem o número de telefone (dado pessoal): só os 4 últimos dígitos
create or replace function private.audit_whatsapp_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare r public.whatsapp_links := coalesce(new, old);
begin
  insert into public.audit_logs (workspace_id, actor_id, action, entity, entity_id, after_data)
  values (r.workspace_id, coalesce(auth.uid(), r.user_id), case tg_op when 'INSERT' then 'whatsapp_linked' else 'whatsapp_unlinked' end,
          'whatsapp_links', r.id::text, jsonb_build_object('phone_suffix', right(r.phone, 4), 'user_id', r.user_id));
  return r;
end;
$$;
create trigger whatsapp_links_audit after insert or delete on public.whatsapp_links for each row execute function private.audit_whatsapp_link();

-- Tentativas de vínculo por número (contra força bruta)
create table public.whatsapp_link_attempts (
  id bigint generated always as identity primary key,
  phone text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index whatsapp_link_attempts_phone_idx on public.whatsapp_link_attempts (phone, created_at desc);
alter table public.whatsapp_link_attempts enable row level security;

-- ---------------------------------------------------------------------------
-- Eventos recebidos (dedupe por wamid) = fila de processamento
-- ---------------------------------------------------------------------------
create type public.job_status as enum ('queued', 'processing', 'done', 'failed', 'dead');

create table public.whatsapp_inbound (
  id uuid primary key default gen_random_uuid(),
  wamid text not null unique,
  phone text not null,
  message_type text not null,
  body jsonb not null default '{}'::jsonb check (pg_column_size(body) < 16000),
  status public.job_status not null default 'queued',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index whatsapp_inbound_queue_idx on public.whatsapp_inbound (next_attempt_at) where status in ('queued', 'failed');
alter table public.whatsapp_inbound enable row level security;

-- Mensagens a enviar (somente respostas a mensagens recebidas, dentro da janela de 24h)
create table public.whatsapp_outbound (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  reply_to text,
  payload jsonb not null check (pg_column_size(payload) < 16000),
  status public.job_status not null default 'queued',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  provider_message_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index whatsapp_outbound_queue_idx on public.whatsapp_outbound (next_attempt_at) where status in ('queued', 'failed');
alter table public.whatsapp_outbound enable row level security;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Gera um código para a pessoa logada (invalida códigos anteriores). Máx. 5 por hora.
create or replace function public.create_whatsapp_link_code(p_workspace uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  code text;
begin
  if uid is null or not private.is_member(p_workspace) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.whatsapp_link_codes
      where user_id = uid and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  update public.whatsapp_link_codes set used_at = now() where user_id = uid and used_at is null;
  code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into public.whatsapp_link_codes (workspace_id, user_id, code_hash)
  values (p_workspace, uid, encode(extensions.digest(code, 'sha256'), 'hex'));
  return code;
end;
$$;
revoke execute on function public.create_whatsapp_link_code(uuid) from public, anon;
grant execute on function public.create_whatsapp_link_code(uuid) to authenticated;

-- Consome um código vindo do WhatsApp (somente o servidor, com chave secreta).
-- Retorna o vínculo criado, ou null quando o código é inválido/expirado ou o número está bloqueado.
create or replace function public.consume_whatsapp_link_code(p_phone text, p_code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c public.whatsapp_link_codes;
  link_id uuid;
  first_project uuid;
begin
  if p_phone !~ '^[0-9]{10,15}$' then
    return null;
  end if;
  -- no máximo 5 tentativas erradas por número por hora
  if (select count(*) from public.whatsapp_link_attempts
      where phone = p_phone and not success and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select * into c from public.whatsapp_link_codes
  where code_hash = encode(extensions.digest(coalesce(p_code, ''), 'sha256'), 'hex')
    and used_at is null and expires_at > now()
  order by created_at desc
  limit 1
  for update;

  if c.id is null or not exists (
    select 1 from public.workspace_members m
    where m.workspace_id = c.workspace_id and m.user_id = c.user_id and m.status = 'active'
  ) then
    insert into public.whatsapp_link_attempts (phone, success) values (p_phone, false);
    return null;
  end if;

  update public.whatsapp_link_codes set used_at = now() where id = c.id;
  insert into public.whatsapp_link_attempts (phone, success) values (p_phone, true);

  select p.id into first_project from public.projects p
  where p.workspace_id = c.workspace_id and p.status <> 'archived'
  order by p.created_at
  limit 1;

  -- um número pertence a uma pessoa: reconectar substitui o vínculo anterior
  delete from public.whatsapp_links where phone = p_phone;
  insert into public.whatsapp_links (workspace_id, user_id, phone, active_project_id, last_message_at)
  values (c.workspace_id, c.user_id, p_phone, first_project, now())
  returning id into link_id;
  return link_id;
end;
$$;
revoke execute on function public.consume_whatsapp_link_code(text, text) from public, anon, authenticated;
grant execute on function public.consume_whatsapp_link_code(text, text) to service_role;

-- Reserva eventos para processar (vários workers podem rodar sem pegar o mesmo evento)
create or replace function public.claim_whatsapp_inbound(p_limit integer default 10)
returns setof public.whatsapp_inbound
language sql
volatile
security definer
set search_path = ''
as $$
  update public.whatsapp_inbound i
  set status = 'processing', attempts = i.attempts + 1, next_attempt_at = now()
  where i.id in (
    select id from public.whatsapp_inbound
    where status in ('queued', 'failed') and next_attempt_at <= now()
    order by received_at
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  returning i.*;
$$;

-- Eventos presos em "processing" por mais de 10 minutos voltam para a fila
create or replace function public.requeue_stale_whatsapp_jobs()
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with a as (
    update public.whatsapp_inbound set status = 'failed', last_error = 'timeout'
    where status = 'processing' and next_attempt_at < now() - interval '10 minutes'
    returning 1
  ), b as (
    update public.whatsapp_outbound set status = 'failed', last_error = 'timeout'
    where status = 'processing' and next_attempt_at < now() - interval '10 minutes'
    returning 1
  )
  select ((select count(*) from a) + (select count(*) from b))::integer;
$$;

-- Fim de processamento: sucesso, ou nova tentativa com espera exponencial (1, 2, 4, 8 min); após 5, "dead".
create or replace function public.finish_whatsapp_job(p_table text, p_id uuid, p_ok boolean, p_error text default null, p_provider_id text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_table = 'inbound' then
    update public.whatsapp_inbound set
      status = case when p_ok then 'done'::public.job_status when attempts >= 5 then 'dead' else 'failed' end,
      processed_at = case when p_ok then now() end,
      last_error = case when p_ok then null else left(p_error, 500) end,
      next_attempt_at = case when p_ok then next_attempt_at else now() + make_interval(mins => power(2, least(attempts, 5) - 1)::int) end
    where id = p_id;
  elsif p_table = 'outbound' then
    update public.whatsapp_outbound set
      status = case when p_ok then 'done'::public.job_status when attempts >= 5 then 'dead' else 'failed' end,
      sent_at = case when p_ok then now() end,
      provider_message_id = coalesce(p_provider_id, provider_message_id),
      last_error = case when p_ok then null else left(p_error, 500) end,
      next_attempt_at = case when p_ok then next_attempt_at else now() + make_interval(mins => power(2, least(attempts, 5) - 1)::int) end
    where id = p_id;
  else
    raise exception 'invalid_table';
  end if;
end;
$$;

create or replace function public.claim_whatsapp_outbound(p_limit integer default 20)
returns setof public.whatsapp_outbound
language sql
volatile
security definer
set search_path = ''
as $$
  update public.whatsapp_outbound o
  set status = 'processing', attempts = o.attempts + 1, next_attempt_at = now()
  where o.id in (
    select id from public.whatsapp_outbound
    where status in ('queued', 'failed') and next_attempt_at <= now()
    order by created_at
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  returning o.*;
$$;

-- Retenção: conteúdo de mensagens processadas é apagado após 30 dias (LGPD: mínimo necessário)
create or replace function public.purge_whatsapp_history()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.whatsapp_inbound where status in ('done', 'dead') and received_at < now() - interval '30 days';
  delete from public.whatsapp_outbound where status in ('done', 'dead') and created_at < now() - interval '30 days';
  delete from public.whatsapp_link_attempts where created_at < now() - interval '1 day';
  delete from public.whatsapp_link_codes where created_at < now() - interval '1 day';
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.claim_whatsapp_inbound(integer)',
    'public.claim_whatsapp_outbound(integer)',
    'public.requeue_stale_whatsapp_jobs()',
    'public.finish_whatsapp_job(text, uuid, boolean, text, text)',
    'public.purge_whatsapp_history()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
