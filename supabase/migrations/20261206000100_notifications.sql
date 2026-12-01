-- Fase 7: automações (seção 27) — notificações no app, lembretes personalizados, resumos e preferências.
-- O gerador roda por job agendado (chave secreta) e é idempotente (dedupe por pessoa + chave do evento).
-- Canal WhatsApp para avisos proativos exige modelos aprovados pela Meta: fica "em breve".

create type public.notification_type as enum (
  'payment_due_soon', 'payment_overdue', 'delivery_due_soon', 'delivery_late', 'stock_low',
  'task_overdue', 'budget_near_limit', 'budget_exceeded', 'reminder', 'weekly_summary', 'monthly_summary'
);
create type public.reminder_repeat as enum ('none', 'daily', 'weekly', 'monthly');

-- Fusos do Brasil aceitos (padrão: America/Manaus)
create or replace function private.is_brazil_timezone(tz text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select tz = any (array[
    'America/Manaus','America/Sao_Paulo','America/Bahia','America/Fortaleza','America/Recife','America/Maceio',
    'America/Belem','America/Santarem','America/Araguaina','America/Cuiaba','America/Campo_Grande',
    'America/Porto_Velho','America/Boa_Vista','America/Rio_Branco','America/Eirunepe','America/Noronha'
  ]);
$$;

-- Estoque mínimo por material (alerta "estoque abaixo do mínimo")
alter table public.materials add column min_quantity numeric(14,3) check (min_quantity is null or min_quantity >= 0);

-- Só o estoque mínimo pode ser alterado (nome/unidade continuam imutáveis)
create or replace function public.set_material_minimum(p_material uuid, p_min numeric)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare ws uuid;
begin
  select workspace_id into ws from public.materials where id = p_material;
  if ws is null or not private.can_write(ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_min is not null and p_min < 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  update public.materials set min_quantity = p_min where id = p_material;
end;
$$;
revoke execute on function public.set_material_minimum(uuid, numeric) from public, anon;
grant execute on function public.set_material_minimum(uuid, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Preferências (por pessoa e workspace). Sem linha = padrões.
-- ---------------------------------------------------------------------------
create table public.notification_preferences (
  workspace_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  timezone text not null default 'America/Manaus' check (private.is_brazil_timezone(timezone)),
  digest_hour smallint not null default 8 check (digest_hour between 0 and 23),
  due_soon_days smallint not null default 3 check (due_soon_days between 1 and 14),
  enabled_types public.notification_type[] not null default enum_range(null::public.notification_type),
  in_app boolean not null default true,
  muted_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);
alter table public.notification_preferences enable row level security;
create policy notif_prefs_select on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy notif_prefs_insert on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy notif_prefs_update on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.is_member(workspace_id));

-- ---------------------------------------------------------------------------
-- Notificações (caixa de entrada no app)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid,
  type public.notification_type not null,
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 600),
  link text check (link is null or link ~ '^/([A-Za-z0-9_-][A-Za-z0-9/_?=&%.-]*)?$'),
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);
create index notifications_inbox_idx on public.notifications (user_id, workspace_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, workspace_id) where read_at is null;
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
-- a pessoa só marca como lida; criação apenas pelo gerador
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Lembretes personalizados
-- ---------------------------------------------------------------------------
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 120),
  note text check (char_length(note) <= 500),
  remind_at timestamptz not null,
  repeat public.reminder_repeat not null default 'none',
  last_fired_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade,
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);
create index reminders_due_idx on public.reminders (remind_at) where cancelled_at is null;
alter table public.reminders enable row level security;
create policy reminders_select on public.reminders for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy reminders_update on public.reminders for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.reminders from authenticated;
grant update (cancelled_at) on public.reminders to authenticated;

-- Cria lembrete com data/hora local da pessoa (converte pelo fuso das preferências)
create or replace function public.create_reminder(p_workspace uuid, p_project uuid, p_title text, p_note text, p_local timestamp, p_repeat public.reminder_repeat)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  tz text;
  rid uuid;
  at timestamptz;
begin
  if uid is null or not private.is_member(p_workspace) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_project is not null and not private.can_access_project_in(p_workspace, p_project) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.reminders where user_id = uid and cancelled_at is null) >= 200 then
    raise exception 'too_many_reminders' using errcode = 'P0001';
  end if;
  select coalesce((select timezone from public.notification_preferences where workspace_id = p_workspace and user_id = uid), 'America/Manaus') into tz;
  at := p_local at time zone tz;
  if at < now() - interval '1 minute' then
    raise exception 'reminder_in_past' using errcode = '22023';
  end if;
  insert into public.reminders (workspace_id, user_id, project_id, title, note, remind_at, repeat)
  values (p_workspace, uid, p_project, trim(p_title), nullif(trim(coalesce(p_note, '')), ''), at, coalesce(p_repeat, 'none'))
  returning id into rid;
  return rid;
end;
$$;
revoke execute on function public.create_reminder(uuid, uuid, text, text, timestamp, public.reminder_repeat) from public, anon;
grant execute on function public.create_reminder(uuid, uuid, text, text, timestamp, public.reminder_repeat) to authenticated;

-- ---------------------------------------------------------------------------
-- Gerador
-- ---------------------------------------------------------------------------
create or replace function private.brl(cents bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when cents < 0 then '-' else '' end || 'R$ ' ||
    translate(to_char(abs(cents)::numeric / 100, 'FM999,999,999,990.00'), ',.', '.,');
$$;

-- Quem recebe avisos de cada obra: membros ativos com acesso à obra, respeitando preferências e silenciamento
create or replace function private.notification_audience(p_now timestamptz)
returns table (
  workspace_id uuid, project_id uuid, project_name text, user_id uuid, finance_ok boolean,
  local_now timestamp, digest_hour smallint, due_soon_days smallint, types public.notification_type[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.workspace_id, p.id, p.name, m.user_id,
         not ('finance' = any (m.blocked_modules)),
         p_now at time zone coalesce(np.timezone, 'America/Manaus'),
         coalesce(np.digest_hour, 8::smallint),
         coalesce(np.due_soon_days, 3::smallint),
         coalesce(np.enabled_types, enum_range(null::public.notification_type))
  from public.workspace_members m
  join public.projects p on p.workspace_id = m.workspace_id and p.status not in ('archived', 'cancelled', 'completed')
  left join public.notification_preferences np on np.workspace_id = m.workspace_id and np.user_id = m.user_id
  where m.status = 'active'
    and (m.all_projects or exists (select 1 from public.member_project_access a where a.project_id = p.id and a.user_id = m.user_id))
    and coalesce(np.in_app, true)
    and (np.muted_until is null or np.muted_until <= p_now);
$$;

create or replace function public.generate_notifications(p_now timestamptz default now())
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  total integer := 0;
  c integer;
begin
  -- Pagamentos que vencem em breve / vencidos (somente quem vê o financeiro)
  insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
  select r.workspace_id, r.user_id, r.project_id,
         case when e.due_date < r.local_now::date then 'payment_overdue' else 'payment_due_soon' end::public.notification_type,
         case when e.due_date < r.local_now::date then 'Pagamento vencido' else 'Pagamento vence em breve' end,
         format('%s · %s · %s %s (%s)', e.description, private.brl(e.open_cents),
                case when e.due_date < r.local_now::date then 'venceu em' else 'vence em' end, to_char(e.due_date, 'DD/MM'), r.project_name),
         '/financeiro?obra=' || r.project_id || '&status=open',
         case when e.due_date < r.local_now::date then 'payment_overdue:' else 'payment_due_soon:' end || e.id || ':' || e.due_date
  from private.notification_audience(p_now) r
  join public.v_entries e on e.project_id = r.project_id
  where r.finance_ok
    and e.kind = 'expense'
    and e.status in ('pending', 'partially_paid')
    and e.cancelled_at is null
    and e.due_date is not null
    and e.due_date <= r.local_now::date + r.due_soon_days
    and e.due_date >= r.local_now::date - 60
    and (case when e.due_date < r.local_now::date then 'payment_overdue' else 'payment_due_soon' end)::public.notification_type = any (r.types)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Entregas de pedidos previstas / atrasadas
  insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
  select r.workspace_id, r.user_id, r.project_id,
         case when po.expected_delivery < r.local_now::date then 'delivery_late' else 'delivery_due_soon' end::public.notification_type,
         case when po.expected_delivery < r.local_now::date then 'Entrega atrasada' else 'Entrega prevista' end,
         format('Pedido nº %s · %s %s (%s)', po.number,
                case when po.expected_delivery < r.local_now::date then 'previsto para' else 'chega em' end, to_char(po.expected_delivery, 'DD/MM'), r.project_name),
         '/obras/' || r.project_id || '/compras/pedidos/' || po.id,
         case when po.expected_delivery < r.local_now::date then 'delivery_late:' else 'delivery_due_soon:' end || po.id || ':' || po.expected_delivery
  from private.notification_audience(p_now) r
  join public.purchase_orders po on po.project_id = r.project_id
  where po.status in ('open', 'partially_received')
    and po.expected_delivery is not null
    and po.expected_delivery <= r.local_now::date + 2
    and po.expected_delivery >= r.local_now::date - 30
    and (case when po.expected_delivery < r.local_now::date then 'delivery_late' else 'delivery_due_soon' end)::public.notification_type = any (r.types)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Estoque abaixo do mínimo (no máximo um aviso por material por semana)
  insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
  select r.workspace_id, r.user_id, r.project_id, 'stock_low', 'Estoque abaixo do mínimo',
         format('%s: restam %s %s (mínimo %s) · %s', i.name, trim_scale(i.balance), i.unit, trim_scale(mt.min_quantity), r.project_name),
         '/obras/' || r.project_id || '/estoque',
         'stock_low:' || r.project_id || ':' || i.material_id || ':' || to_char(r.local_now, 'IYYY-IW')
  from private.notification_audience(p_now) r
  join public.v_inventory i on i.project_id = r.project_id
  join public.materials mt on mt.id = i.material_id
  where mt.min_quantity is not null and i.balance < mt.min_quantity
    and 'stock_low' = any (r.types)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Tarefas atrasadas (novo aviso se o prazo mudar)
  insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
  select r.workspace_id, r.user_id, r.project_id, 'task_overdue', 'Tarefa atrasada',
         format('%s · prazo %s (%s)', t.name, to_char(t.due_date, 'DD/MM'), r.project_name),
         '/obras/' || r.project_id || '/cronograma',
         'task_overdue:' || t.id || ':' || t.due_date
  from private.notification_audience(p_now) r
  join public.v_project_tasks t on t.project_id = r.project_id
  where t.status not in ('done', 'cancelled') and t.due_date < r.local_now::date and t.due_date >= r.local_now::date - 60
    and 'task_overdue' = any (r.types)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Orçamento: 90% e estouro (novo aviso a cada revisão do orçamento)
  insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
  select r.workspace_id, r.user_id, r.project_id,
         case when f.committed_cents > f.budget_cents then 'budget_exceeded' else 'budget_near_limit' end::public.notification_type,
         case when f.committed_cents > f.budget_cents then 'Orçamento ultrapassado' else 'Orçamento perto do limite' end,
         format('%s: comprometido %s de %s (%s%%)', r.project_name, private.brl(f.committed_cents), private.brl(f.budget_cents),
                (f.committed_cents * 100 / f.budget_cents)),
         '/obras/' || r.project_id,
         case when f.committed_cents > f.budget_cents then 'budget_exceeded:' else 'budget_near_limit:' end || r.project_id || ':' || f.budget_cents
  from private.notification_audience(p_now) r
  join public.v_project_finance f on f.project_id = r.project_id
  where r.finance_ok and f.budget_cents > 0 and f.committed_cents * 10 >= f.budget_cents * 9
    and (case when f.committed_cents > f.budget_cents then 'budget_exceeded' else 'budget_near_limit' end)::public.notification_type = any (r.types)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Lembretes personalizados (dono do lembrete, se ainda for membro ativo)
  with due as (
    select rm.* from public.reminders rm
    join public.workspace_members m on m.workspace_id = rm.workspace_id and m.user_id = rm.user_id and m.status = 'active'
    left join public.notification_preferences np on np.workspace_id = rm.workspace_id and np.user_id = rm.user_id
    where rm.cancelled_at is null and rm.remind_at <= p_now
      and (rm.last_fired_at is null or rm.last_fired_at < rm.remind_at)
      and 'reminder' = any (coalesce(np.enabled_types, enum_range(null::public.notification_type)))
    for update of rm skip locked
  ), ins as (
    insert into public.notifications (workspace_id, user_id, project_id, type, title, body, link, dedupe_key)
    select d.workspace_id, d.user_id, d.project_id, 'reminder', left('Lembrete: ' || d.title, 120), coalesce(d.note, d.title), '/notificacoes',
           'reminder:' || d.id || ':' || extract(epoch from d.remind_at)::bigint
    from due d
    on conflict (user_id, dedupe_key) do nothing
    returning 1
  ), upd as (
    update public.reminders rm set
      last_fired_at = p_now,
      remind_at = case rm.repeat
        when 'daily' then rm.remind_at + ((floor(extract(epoch from p_now - rm.remind_at) / 86400) + 1) * interval '1 day')
        when 'weekly' then rm.remind_at + ((floor(extract(epoch from p_now - rm.remind_at) / 604800) + 1) * interval '7 days')
        when 'monthly' then rm.remind_at + ((extract(year from age(p_now, rm.remind_at)) * 12 + extract(month from age(p_now, rm.remind_at)) + 1) * interval '1 month')
        else rm.remind_at end
    from due d where rm.id = d.id
    returning 1
  )
  select (select count(*) from ins) into c;
  total := total + c;

  -- Resumo semanal (segunda-feira, a partir do horário escolhido) e mensal (dia 1)
  insert into public.notifications (workspace_id, user_id, type, title, body, link, dedupe_key)
  select a.workspace_id, a.user_id, 'weekly_summary', 'Resumo da semana',
         format('Pago nos últimos 7 dias: %s · A pagar nos próximos 7 dias: %s · Contas vencidas: %s',
                private.brl(coalesce(sum(s.paid7), 0)::bigint), private.brl(coalesce(sum(s.next7), 0)::bigint), coalesce(sum(s.overdue), 0)),
         '/inicio',
         'weekly_summary:' || a.workspace_id || ':' || to_char(min(a.local_now), 'IYYY-IW')
  from private.notification_audience(p_now) a
  left join lateral (
    select
      (select coalesce(sum(ep.amount_cents), 0) from public.entry_payments ep join public.financial_entries fe on fe.id = ep.entry_id
        where fe.project_id = a.project_id and fe.kind = 'expense' and ep.reversed_at is null and ep.paid_on > a.local_now::date - 7 and ep.paid_on <= a.local_now::date) as paid7,
      (select coalesce(sum(e.open_cents), 0) from public.v_entries e where e.project_id = a.project_id and e.kind = 'expense'
        and e.status in ('pending', 'partially_paid') and e.due_date between a.local_now::date and a.local_now::date + 7) as next7,
      (select count(*) from public.v_entries e where e.project_id = a.project_id and e.kind = 'expense'
        and e.status in ('pending', 'partially_paid') and e.due_date < a.local_now::date) as overdue
  ) s on true
  where a.finance_ok and 'weekly_summary' = any (a.types)
    and extract(isodow from a.local_now) = 1 and extract(hour from a.local_now) >= a.digest_hour
  group by a.workspace_id, a.user_id
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  insert into public.notifications (workspace_id, user_id, type, title, body, link, dedupe_key)
  select a.workspace_id, a.user_id, 'monthly_summary', 'Resumo do mês',
         format('Pago no mês passado: %s · Obras acompanhadas: %s', private.brl(coalesce(sum(s.paid), 0)::bigint), count(distinct a.project_id)),
         '/financeiro',
         'monthly_summary:' || a.workspace_id || ':' || to_char(min(a.local_now), 'YYYY-MM')
  from private.notification_audience(p_now) a
  left join lateral (
    select coalesce(sum(ep.amount_cents), 0) as paid from public.entry_payments ep join public.financial_entries fe on fe.id = ep.entry_id
    where fe.project_id = a.project_id and fe.kind = 'expense' and ep.reversed_at is null
      and ep.paid_on >= (date_trunc('month', a.local_now) - interval '1 month')::date and ep.paid_on < date_trunc('month', a.local_now)::date
  ) s on true
  where a.finance_ok and 'monthly_summary' = any (a.types)
    and extract(day from a.local_now) = 1 and extract(hour from a.local_now) >= a.digest_hour
  group by a.workspace_id, a.user_id
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; total := total + c;

  -- Retenção: lidas há mais de 90 dias são apagadas
  delete from public.notifications where read_at is not null and read_at < p_now - interval '90 days';
  return total;
end;
$$;
revoke execute on function public.generate_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.generate_notifications(timestamptz) to service_role;
revoke execute on function private.notification_audience(timestamptz) from public, anon, authenticated;
