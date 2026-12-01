-- =====================================================================
-- Obraí — 0007 Cronograma, diário de obra e central de documentos (Fase 4)
-- Princípios:
--  * Cronograma guarda a linha de base (original) separada das datas atuais.
--  * Dependências não podem formar ciclos.
--  * Diário tem rascunho e publicação (rascunhos de IA/WhatsApp exigem confirmação humana).
--  * Arquivos ficam no bucket privado; a tabela documents é o índice (com exclusão controlada).
--  * Limite de armazenamento por plano aplicado no Storage (política de insert).
-- =====================================================================

create type public.task_status as enum ('not_started', 'in_progress', 'blocked', 'done', 'cancelled');
create type public.diary_status as enum ('draft', 'published');
create type public.document_category as enum (
  'architectural', 'structural', 'electrical', 'plumbing', 'contract', 'permit', 'art_rrt',
  'invoice', 'receipt', 'quote', 'proof', 'photo', 'warranty', 'manual', 'video', 'audio', 'other');

-- ---------------------------------------------------------------------
-- Cronograma
-- ---------------------------------------------------------------------
create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  stage_id uuid,
  name text not null check (char_length(name) between 2 and 160),
  assignee_name text check (char_length(assignee_name) <= 120),
  worker_id uuid,
  start_date date,
  due_date date,
  baseline_start date,
  baseline_due date,
  priority public.priority_level not null default 'normal',
  status public.task_status not null default 'not_started',
  progress smallint not null default 0 check (progress between 0 and 100),
  is_milestone boolean not null default false,
  notes text check (char_length(notes) <= 2000),
  position integer not null default 0,
  completed_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (id, project_id),
  check (due_date is null or start_date is null or due_date >= start_date),
  check (baseline_due is null or baseline_start is null or baseline_due >= baseline_start),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (stage_id, project_id) references public.project_stages (id, project_id),
  foreign key (worker_id, workspace_id) references public.workers (id, workspace_id)
);
create index project_tasks_project_idx on public.project_tasks (project_id, due_date);
create trigger project_tasks_touch before update on public.project_tasks for each row execute function private.touch_updated_at();
create trigger project_tasks_immutable before update on public.project_tasks for each row execute function private.immutable_tenant();
create trigger project_tasks_audit after insert or update or delete on public.project_tasks for each row execute function private.audit_row();

-- Linha de base: na criação, copia as datas planejadas; status/conclusão coerentes
create or replace function private.task_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.baseline_start := coalesce(new.baseline_start, new.start_date);
    new.baseline_due := coalesce(new.baseline_due, new.due_date);
  end if;
  if new.status = 'done' then
    new.progress := 100;
    new.completed_at := coalesce(new.completed_at, now());
  elsif tg_op = 'UPDATE' and old.status = 'done' and new.status <> 'done' then
    new.completed_at := null;
  end if;
  if new.status = 'not_started' and new.progress > 0 then
    new.status := 'in_progress';
  end if;
  return new;
end;
$$;
create trigger project_tasks_defaults before insert or update on public.project_tasks
  for each row execute function private.task_defaults();

create table public.task_dependencies (
  workspace_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  depends_on_id uuid not null,
  primary key (task_id, depends_on_id),
  check (task_id <> depends_on_id),
  foreign key (task_id, project_id) references public.project_tasks (id, project_id) on delete cascade,
  foreign key (depends_on_id, project_id) references public.project_tasks (id, project_id) on delete cascade,
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);

create or replace function private.prevent_dependency_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    with recursive chain(id) as (
      select d.depends_on_id from public.task_dependencies d where d.task_id = new.depends_on_id
      union
      select d.depends_on_id from public.task_dependencies d join chain c on d.task_id = c.id
    )
    select 1 from chain where id = new.task_id
  ) or new.depends_on_id = new.task_id then
    raise exception 'dependency_cycle' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger task_dependencies_no_cycle before insert on public.task_dependencies
  for each row execute function private.prevent_dependency_cycle();

-- Visão com indicadores: atrasada, dependências pendentes, desvio em dias contra a linha de base
create view public.v_project_tasks
with (security_invoker = true) as
select
  t.*,
  (t.due_date is not null and t.due_date < (now() at time zone 'America/Sao_Paulo')::date and t.status not in ('done', 'cancelled')) as is_overdue,
  (select count(*)::int from public.task_dependencies d join public.project_tasks o on o.id = d.depends_on_id
     where d.task_id = t.id and o.status not in ('done', 'cancelled')) as pending_dependencies,
  case when t.baseline_due is not null and t.due_date is not null then (t.due_date - t.baseline_due) end as slip_days
from public.project_tasks t;
grant select on public.v_project_tasks to authenticated;
revoke all on public.v_project_tasks from anon;

-- Registro de eventos de auditoria a partir de RPCs (audit_logs não aceita insert direto)
create or replace function private.log_event(ws uuid, p_action text, p_entity text, p_entity_id text, p_data jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (workspace_id, actor_id, action, entity, entity_id, after_data)
  values (ws, auth.uid(), p_action, p_entity, p_entity_id, p_data);
$$;
-- somente funções SECURITY DEFINER chamam log_event (usuários não podem forjar auditoria)
revoke execute on function private.log_event(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- Redefine a linha de base (cronograma "original") com as datas atuais; exige gestor e motivo
create or replace function public.reset_schedule_baseline(p_project uuid, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ws uuid;
  n integer;
begin
  select workspace_id into ws from public.projects where id = p_project;
  if ws is null or not private.can_manage(ws) or not private.can_access_project(p_project) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(char_length(trim(p_reason)), 0) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.project_tasks set baseline_start = start_date, baseline_due = due_date where project_id = p_project;
  get diagnostics n = row_count;
  perform private.log_event(ws, 'schedule.baseline_reset', 'projects', p_project::text, jsonb_build_object('reason', trim(p_reason), 'tasks', n));
  return n;
end;
$$;
revoke execute on function public.reset_schedule_baseline(uuid, text) from public, anon;
grant execute on function public.reset_schedule_baseline(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- Diário de obra
-- ---------------------------------------------------------------------
create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  entry_date date not null,
  weather text check (char_length(weather) <= 60),
  activities text check (char_length(activities) <= 5000),
  services text check (char_length(services) <= 5000),
  materials_received text check (char_length(materials_received) <= 2000),
  materials_used text check (char_length(materials_used) <= 2000),
  occurrences text check (char_length(occurrences) <= 3000),
  unforeseen text check (char_length(unforeseen) <= 3000),
  notes text check (char_length(notes) <= 3000),
  workers_present smallint check (workers_present between 0 and 999),
  status public.diary_status not null default 'published',
  source public.entry_source not null default 'app',
  published_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (id, project_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  check (coalesce(activities, services, occurrences, unforeseen, notes, materials_received, materials_used) is not null)
);
create index diary_entries_project_idx on public.diary_entries (project_id, entry_date desc);
create trigger diary_entries_touch before update on public.diary_entries for each row execute function private.touch_updated_at();
create trigger diary_entries_immutable before update on public.diary_entries for each row execute function private.immutable_tenant();
create trigger diary_entries_audit after insert or update or delete on public.diary_entries for each row execute function private.audit_row();

create or replace function private.diary_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;
  if tg_op = 'UPDATE' and old.status = 'published' and new.status = 'draft' then
    raise exception 'diary_already_published' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger diary_entries_publish before insert or update on public.diary_entries
  for each row execute function private.diary_publish();

-- ---------------------------------------------------------------------
-- Central de documentos (índice dos arquivos do bucket privado)
-- ---------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  category public.document_category not null default 'other',
  name text not null check (char_length(name) between 1 and 160),
  path text not null unique check (private.storage_workspace(path) = workspace_id),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  diary_entry_id uuid,
  task_id uuid,
  supplier_id uuid,
  notes text check (char_length(notes) <= 1000),
  uploaded_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (diary_entry_id, project_id) references public.diary_entries (id, project_id) on delete set null (diary_entry_id),
  foreign key (task_id, project_id) references public.project_tasks (id, project_id) on delete set null (task_id),
  foreign key (supplier_id, workspace_id) references public.suppliers (id, workspace_id),
  check (diary_entry_id is null or project_id is not null),
  check (task_id is null or project_id is not null)
);
create index documents_project_idx on public.documents (project_id, category) where deleted_at is null;
create index documents_diary_idx on public.documents (diary_entry_id) where diary_entry_id is not null;
create trigger documents_audit after insert or update on public.documents for each row execute function private.audit_row();

-- O arquivo precisa existir no bucket e o tamanho/MIME registrados vêm do Storage (não do cliente)
create or replace function private.document_from_storage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
begin
  select metadata into o from storage.objects where bucket_id = 'workspace-files' and name = new.path;
  if o is null then raise exception 'file_not_found' using errcode = '22023'; end if;
  new.size_bytes := coalesce((o.metadata ->> 'size')::bigint, new.size_bytes);
  new.mime_type := coalesce(o.metadata ->> 'mimetype', new.mime_type);
  return new;
end;
$$;
create trigger documents_from_storage before insert on public.documents
  for each row execute function private.document_from_storage();

-- Exclusão controlada: só marca como excluído (o arquivo é removido do Storage pelo servidor)
create or replace function private.protect_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.deleted_at is not null then raise exception 'document_deleted' using errcode = '22023'; end if;
  if new.path <> old.path or new.workspace_id <> old.workspace_id or new.size_bytes <> old.size_bytes or new.uploaded_by <> old.uploaded_by then
    raise exception 'immutable_field' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger documents_protect before update on public.documents for each row execute function private.protect_document();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.project_tasks enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.diary_entries enable row level security;
alter table public.documents enable row level security;

-- quem pode editar cronograma/diário/documentos: can_write ou engenheiro
create or replace function private.can_contribute(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_write(ws) or private.has_role(ws, array['engineer']::public.member_role[]);
$$;
grant execute on function private.can_contribute(uuid) to authenticated;

create policy tasks_select on public.project_tasks for select to authenticated using (private.can_access_project(project_id));
create policy tasks_insert on public.project_tasks for insert to authenticated
  with check (private.can_contribute(workspace_id) and private.can_access_project_in(workspace_id, project_id) and created_by = (select auth.uid()));
create policy tasks_update on public.project_tasks for update to authenticated
  using (private.can_contribute(workspace_id) and private.can_access_project(project_id))
  with check (private.can_contribute(workspace_id));
create policy tasks_delete on public.project_tasks for delete to authenticated
  using (private.can_manage(workspace_id) and private.can_access_project(project_id));

create policy deps_select on public.task_dependencies for select to authenticated using (private.can_access_project(project_id));
create policy deps_insert on public.task_dependencies for insert to authenticated
  with check (private.can_contribute(workspace_id) and private.can_access_project_in(workspace_id, project_id));
create policy deps_delete on public.task_dependencies for delete to authenticated
  using (private.can_contribute(workspace_id) and private.can_access_project(project_id));

create policy diary_select on public.diary_entries for select to authenticated
  using (private.can_access_project(project_id) and (status = 'published' or created_by = (select auth.uid()) or private.can_manage(workspace_id)));
create policy diary_insert on public.diary_entries for insert to authenticated
  with check (private.can_contribute(workspace_id) and private.can_access_project_in(workspace_id, project_id) and created_by = (select auth.uid()));
create policy diary_update on public.diary_entries for update to authenticated
  using (private.can_contribute(workspace_id) and private.can_access_project(project_id) and (created_by = (select auth.uid()) or private.can_manage(workspace_id)))
  with check (private.can_contribute(workspace_id));
create policy diary_delete on public.diary_entries for delete to authenticated
  using (status = 'draft' and created_by = (select auth.uid()));

create policy documents_select on public.documents for select to authenticated
  using (private.is_member(workspace_id) and deleted_at is null and (project_id is null or private.can_access_project(project_id)));
create policy documents_insert on public.documents for insert to authenticated
  with check (private.can_contribute(workspace_id) and uploaded_by = (select auth.uid()) and deleted_at is null
              and (project_id is null or private.can_access_project_in(workspace_id, project_id)));
create policy documents_update on public.documents for update to authenticated
  using (private.can_contribute(workspace_id) and (project_id is null or private.can_access_project(project_id)))
  with check (private.can_contribute(workspace_id) and (deleted_at is null or private.can_manage(workspace_id)));

-- ---------------------------------------------------------------------
-- Storage: novos tipos (vídeo/áudio do diário) e limite de armazenamento por plano
-- ---------------------------------------------------------------------
update storage.buckets
   set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','application/pdf',
                                  'video/mp4','video/quicktime','audio/mpeg','audio/mp4','audio/ogg','audio/webm']
 where id = 'workspace-files';

create or replace function private.storage_used_bytes(ws uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint
    from storage.objects
   where bucket_id = 'workspace-files' and name like ws::text || '/%';
$$;
grant execute on function private.storage_used_bytes(uuid) to authenticated;

create or replace function public.workspace_storage_usage(p_workspace uuid)
returns table (used_bytes bigint, limit_bytes bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select private.storage_used_bytes(p_workspace), private.workspace_limit(p_workspace, 'storage_mb')::bigint * 1024 * 1024
   where private.is_member(p_workspace);
$$;
revoke execute on function public.workspace_storage_usage(uuid) from public, anon;
grant execute on function public.workspace_storage_usage(uuid) to authenticated;

drop policy if exists workspace_files_insert on storage.objects;
create policy workspace_files_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'workspace-files'
    and private.can_contribute(private.storage_workspace(name))
    and private.storage_used_bytes(private.storage_workspace(name))
        < private.workspace_limit(private.storage_workspace(name), 'storage_mb')::bigint * 1024 * 1024
  );
