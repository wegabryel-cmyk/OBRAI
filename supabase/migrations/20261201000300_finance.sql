-- =====================================================================
-- Obraí — 0003 Financeiro: fonte única de verdade
-- =====================================================================
-- Modelo:
--   financial_entries  = obrigação/lançamento (o que foi comprometido / a receber)
--   entry_payments     = movimentação efetiva de dinheiro (pagamentos, inclusive parciais)
-- Pago        = soma de entry_payments não estornados
-- Comprometido= soma de financial_entries de despesa não canceladas/estornadas
-- A pagar     = Comprometido - Pago
-- Aportes, transferências e reembolsos NÃO são despesas.
-- =====================================================================

create type public.entry_kind as enum ('expense', 'income', 'contribution', 'refund', 'transfer');
create type public.entry_source as enum ('app', 'whatsapp', 'web_assistant', 'import', 'automation');
create type public.payment_method as enum ('pix', 'cash', 'debit_card', 'credit_card', 'bank_slip', 'bank_transfer', 'check', 'other');

-- Workspace e obra de um registro nunca mudam após a criação
create or replace function private.immutable_tenant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) ->> 'workspace_id') is distinct from (to_jsonb(old) ->> 'workspace_id') then
    raise exception 'immutable_workspace' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger projects_immutable before update on public.projects for each row execute function private.immutable_tenant();
create trigger categories_immutable before update on public.finance_categories for each row execute function private.immutable_tenant();
create trigger suppliers_immutable before update on public.suppliers for each row execute function private.immutable_tenant();
create trigger workers_immutable before update on public.workers for each row execute function private.immutable_tenant();
create trigger accounts_immutable before update on public.finance_accounts for each row execute function private.immutable_tenant();
create trigger members_immutable before update on public.workspace_members for each row execute function private.immutable_tenant();

-- ---------------------------------------------------------------------
-- Lançamentos
-- ---------------------------------------------------------------------
create table public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  kind public.entry_kind not null,
  description text not null check (char_length(description) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0),
  category_id uuid,
  stage_id uuid,
  supplier_id uuid,
  worker_id uuid,
  account_id uuid,          -- conta de destino (receitas/aportes/transferências) ou conta prevista de pagamento
  from_account_id uuid,     -- somente transferências
  competence_date date not null default current_date,
  due_date date,
  payment_method public.payment_method,
  installment_group_id uuid,
  installment_number smallint,
  installment_total smallint,
  source public.entry_source not null default 'app',
  idempotency_key text,
  purchase_order_id uuid,   -- vínculo com pedido de compra (fase de compras)
  receipt_path text,
  notes text check (char_length(notes) <= 2000),
  cancelled_at timestamptz,
  cancel_reason text,
  reversed_at timestamptz,
  reversal_reason text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id),
  foreign key (stage_id, project_id) references public.project_stages (id, project_id),
  foreign key (category_id, workspace_id) references public.finance_categories (id, workspace_id),
  foreign key (supplier_id, workspace_id) references public.suppliers (id, workspace_id),
  foreign key (worker_id, workspace_id) references public.workers (id, workspace_id),
  foreign key (account_id, workspace_id) references public.finance_accounts (id, workspace_id),
  foreign key (from_account_id, workspace_id) references public.finance_accounts (id, workspace_id),
  check (kind <> 'expense' or project_id is not null),
  check (kind <> 'transfer' or (from_account_id is not null and account_id is not null and from_account_id <> account_id)),
  check (stage_id is null or project_id is not null),
  check (
    (installment_group_id is null and installment_number is null and installment_total is null)
    or (installment_group_id is not null and installment_number between 1 and installment_total and installment_total between 2 and 360)
  ),
  check (not (cancelled_at is not null and reversed_at is not null))
);

-- Uma compra nunca gera despesas duplicadas; chaves de idempotência evitam lançamentos repetidos (WhatsApp/IA/pagamento de trabalhador)
create unique index financial_entries_purchase_order_uq on public.financial_entries (purchase_order_id)
  where purchase_order_id is not null and cancelled_at is null and reversed_at is null;
create unique index financial_entries_idem_uq on public.financial_entries (workspace_id, idempotency_key)
  where idempotency_key is not null;

create index financial_entries_ws_idx on public.financial_entries (workspace_id, competence_date desc);
create index financial_entries_project_idx on public.financial_entries (project_id, kind);
create index financial_entries_due_idx on public.financial_entries (workspace_id, due_date) where cancelled_at is null and reversed_at is null;
create index financial_entries_group_idx on public.financial_entries (installment_group_id) where installment_group_id is not null;

create trigger financial_entries_touch before update on public.financial_entries
  for each row execute function private.touch_updated_at();
create trigger financial_entries_immutable before update on public.financial_entries
  for each row execute function private.immutable_tenant();
create trigger financial_entries_audit after insert or update or delete on public.financial_entries
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------------
-- Pagamentos (inclusive parciais)
-- ---------------------------------------------------------------------
create table public.entry_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  entry_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  account_id uuid,
  method public.payment_method,
  receipt_path text,
  notes text check (char_length(notes) <= 1000),
  reversed_at timestamptz,
  reversal_reason text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (entry_id, workspace_id) references public.financial_entries (id, workspace_id) on delete cascade,
  foreign key (account_id, workspace_id) references public.finance_accounts (id, workspace_id)
);

create index entry_payments_entry_idx on public.entry_payments (entry_id) where reversed_at is null;
create index entry_payments_ws_idx on public.entry_payments (workspace_id, paid_on desc);

create trigger entry_payments_audit after insert or update or delete on public.entry_payments
  for each row execute function private.audit_row();
create trigger entry_payments_immutable before update on public.entry_payments
  for each row execute function private.immutable_tenant();

-- Regras de consistência dos pagamentos
create or replace function private.validate_payment()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  e public.financial_entries;
  already bigint;
begin
  if tg_op = 'UPDATE' then
    -- pagamentos são imutáveis, exceto para estorno
    if new.amount_cents <> old.amount_cents or new.entry_id <> old.entry_id or new.paid_on <> old.paid_on then
      raise exception 'payment_immutable' using errcode = '42501';
    end if;
    if old.reversed_at is not null and new.reversed_at is null then
      raise exception 'payment_reversal_is_final' using errcode = '42501';
    end if;
    return new;
  end if;

  select * into e from public.financial_entries where id = new.entry_id for update;
  if e.cancelled_at is not null or e.reversed_at is not null then
    raise exception 'entry_not_payable' using errcode = '22023';
  end if;
  if e.kind = 'transfer' then
    raise exception 'transfer_has_no_payments' using errcode = '22023';
  end if;
  select coalesce(sum(amount_cents), 0) into already
    from public.entry_payments where entry_id = new.entry_id and reversed_at is null;
  if already + new.amount_cents > e.amount_cents then
    raise exception 'payment_exceeds_entry' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger entry_payments_validate before insert or update on public.entry_payments
  for each row execute function private.validate_payment();

-- O valor de um lançamento não pode ficar abaixo do que já foi pago; cancelado/estornado é final
create or replace function private.validate_entry_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  paid bigint;
begin
  if old.cancelled_at is not null or old.reversed_at is not null then
    raise exception 'entry_closed' using errcode = '42501';
  end if;
  if new.kind <> old.kind then
    raise exception 'kind_immutable' using errcode = '42501';
  end if;
  select coalesce(sum(amount_cents), 0) into paid
    from public.entry_payments where entry_id = old.id and reversed_at is null;
  if new.amount_cents < paid then
    raise exception 'amount_below_paid' using errcode = '22023';
  end if;
  if new.cancelled_at is not null and paid > 0 then
    -- Com pagamentos efetuados, o caminho correto é o estorno (preserva histórico)
    raise exception 'cancel_requires_no_payments' using errcode = '22023';
  end if;
  if new.reversed_at is not null then
    update public.entry_payments
       set reversed_at = coalesce(reversed_at, new.reversed_at),
           reversal_reason = coalesce(reversal_reason, new.reversal_reason)
     where entry_id = old.id;
  end if;
  return new;
end;
$$;

create trigger financial_entries_validate before update on public.financial_entries
  for each row execute function private.validate_entry_update();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.financial_entries enable row level security;
alter table public.entry_payments enable row level security;

create or replace function private.can_see_entry(ws uuid, project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.module_allowed(ws, 'finance')
     and (case when project is null then private.is_member(ws) else private.can_access_project(project) end);
$$;
grant execute on function private.can_see_entry(uuid, uuid) to authenticated;

create policy entries_select on public.financial_entries for select to authenticated
  using (private.can_see_entry(workspace_id, project_id));
create policy entries_insert on public.financial_entries for insert to authenticated
  with check (
    private.can_write(workspace_id)
    and private.can_see_entry(workspace_id, project_id)
    and created_by = (select auth.uid())
  );
create policy entries_update on public.financial_entries for update to authenticated
  using (private.can_write(workspace_id) and private.can_see_entry(workspace_id, project_id))
  with check (private.can_write(workspace_id) and private.can_see_entry(workspace_id, project_id));
-- Sem DELETE: lançamentos são cancelados ou estornados, preservando o histórico.

create policy payments_select on public.entry_payments for select to authenticated
  using (exists (select 1 from public.financial_entries e where e.id = entry_id));
create policy payments_insert on public.entry_payments for insert to authenticated
  with check (
    private.can_write(workspace_id)
    and created_by = (select auth.uid())
    and exists (select 1 from public.financial_entries e where e.id = entry_id)
  );
create policy payments_update on public.entry_payments for update to authenticated
  using (private.can_manage(workspace_id) and exists (select 1 from public.financial_entries e where e.id = entry_id))
  with check (private.can_manage(workspace_id));

-- ---------------------------------------------------------------------
-- Visões (security_invoker: respeitam o RLS de quem consulta)
-- ---------------------------------------------------------------------
create view public.v_entries
with (security_invoker = true) as
select
  e.*,
  coalesce(p.paid_cents, 0)::bigint as paid_cents,
  (e.amount_cents - coalesce(p.paid_cents, 0))::bigint as open_cents,
  case
    when e.reversed_at is not null then 'reversed'
    when e.cancelled_at is not null then 'cancelled'
    when e.kind = 'transfer' then 'settled'
    when coalesce(p.paid_cents, 0) >= e.amount_cents then 'paid'
    when coalesce(p.paid_cents, 0) > 0 then 'partially_paid'
    when e.due_date is not null and e.due_date < current_date then 'overdue'
    else 'pending'
  end as status,
  p.last_paid_on
from public.financial_entries e
left join lateral (
  select sum(ep.amount_cents) as paid_cents, max(ep.paid_on) as last_paid_on
  from public.entry_payments ep
  where ep.entry_id = e.id and ep.reversed_at is null
) p on true;

-- Resumo financeiro por obra. Fórmulas documentadas em docs/METRICS.md
create view public.v_project_finance
with (security_invoker = true) as
select
  pr.id as project_id,
  pr.workspace_id,
  pr.budget_cents,
  pr.contingency_cents,
  coalesce(sum(e.amount_cents) filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as committed_cents,
  coalesce(sum(e.paid_cents)   filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as paid_cents,
  coalesce(sum(e.open_cents)   filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as payable_cents,
  coalesce(sum(e.open_cents)   filter (where e.kind = 'expense' and e.status = 'overdue'), 0)::bigint as overdue_cents,
  coalesce(sum(e.paid_cents)   filter (where e.kind = 'refund' and e.status not in ('cancelled','reversed')), 0)::bigint as refunds_received_cents,
  coalesce(sum(e.paid_cents)   filter (where e.kind = 'income' and e.status not in ('cancelled','reversed')), 0)::bigint as income_received_cents,
  coalesce(sum(e.paid_cents)   filter (where e.kind = 'contribution' and e.status not in ('cancelled','reversed')), 0)::bigint as contributions_cents
from public.projects pr
left join public.v_entries e on e.project_id = pr.id
group by pr.id;

create view public.v_stage_finance
with (security_invoker = true) as
select
  st.id as stage_id,
  st.project_id,
  st.workspace_id,
  st.name,
  st.position,
  st.planned_cents,
  st.physical_progress,
  coalesce(sum(e.amount_cents) filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as committed_cents,
  coalesce(sum(e.paid_cents)   filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as paid_cents,
  coalesce(sum(e.open_cents)   filter (where e.kind = 'expense' and e.status not in ('cancelled','reversed')), 0)::bigint as payable_cents
from public.project_stages st
left join public.v_entries e on e.stage_id = st.id
group by st.id;

grant select on public.v_entries, public.v_project_finance, public.v_stage_finance to authenticated;
revoke all on public.v_entries, public.v_project_finance, public.v_stage_finance from anon;

-- ---------------------------------------------------------------------
-- RPC: registrar lançamento (com parcelamento e pagamento imediato opcionais) de forma atômica.
-- SECURITY INVOKER: todas as inserções passam pelo RLS do usuário.
-- ---------------------------------------------------------------------
create or replace function public.record_entry(p jsonb)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  n integer := greatest(coalesce((p ->> 'installments')::int, 1), 1);
  total bigint := (p ->> 'amount_cents')::bigint;
  base bigint;
  remainder bigint;
  grp uuid := case when n > 1 then gen_random_uuid() end;
  ids uuid[] := '{}';
  new_id uuid;
  due date := nullif(p ->> 'due_date', '')::date;
  i integer;
  amt bigint;
  paid_now boolean := coalesce((p ->> 'paid')::boolean, false);
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if total is null or total <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  if n > 360 then
    raise exception 'too_many_installments' using errcode = '22023';
  end if;

  -- Divisão exata em centavos: o resto vai para a primeira parcela
  base := total / n;
  remainder := total - base * n;

  for i in 1..n loop
    amt := base + case when i = 1 then remainder else 0 end;
    insert into public.financial_entries (
      workspace_id, project_id, kind, description, amount_cents, category_id, stage_id,
      supplier_id, worker_id, account_id, from_account_id, competence_date, due_date,
      payment_method, installment_group_id, installment_number, installment_total,
      source, idempotency_key, notes, receipt_path, created_by
    ) values (
      (p ->> 'workspace_id')::uuid,
      nullif(p ->> 'project_id', '')::uuid,
      (p ->> 'kind')::public.entry_kind,
      case when n > 1 then (p ->> 'description') || ' (' || i || '/' || n || ')' else p ->> 'description' end,
      amt,
      nullif(p ->> 'category_id', '')::uuid,
      nullif(p ->> 'stage_id', '')::uuid,
      nullif(p ->> 'supplier_id', '')::uuid,
      nullif(p ->> 'worker_id', '')::uuid,
      nullif(p ->> 'account_id', '')::uuid,
      nullif(p ->> 'from_account_id', '')::uuid,
      coalesce(nullif(p ->> 'competence_date', '')::date, current_date),
      case when due is null then null else (due + make_interval(months => i - 1))::date end,
      nullif(p ->> 'payment_method', '')::public.payment_method,
      grp,
      case when n > 1 then i end,
      case when n > 1 then n end,
      coalesce(nullif(p ->> 'source', '')::public.entry_source, 'app'),
      case when p ->> 'idempotency_key' is null then null
           when n > 1 then (p ->> 'idempotency_key') || ':' || i
           else p ->> 'idempotency_key' end,
      nullif(p ->> 'notes', ''),
      nullif(p ->> 'receipt_path', ''),
      uid
    ) returning id into new_id;
    ids := ids || new_id;

    -- "Já paguei": somente a primeira parcela (ou o lançamento à vista) é quitada
    if paid_now and i = 1 and (p ->> 'kind') <> 'transfer' then
      insert into public.entry_payments (workspace_id, entry_id, amount_cents, paid_on, account_id, method, created_by)
      values (
        (p ->> 'workspace_id')::uuid, new_id, amt,
        coalesce(nullif(p ->> 'paid_on', '')::date, current_date),
        nullif(p ->> 'account_id', '')::uuid,
        nullif(p ->> 'payment_method', '')::public.payment_method,
        uid
      );
    end if;
  end loop;
  return ids;
end;
$$;

revoke execute on function public.record_entry(jsonb) from public, anon;
grant execute on function public.record_entry(jsonb) to authenticated;

-- Possíveis duplicidades: mesmo valor, mesma obra, data próxima (±3 dias)
create or replace function public.find_possible_duplicates(
  p_workspace uuid, p_project uuid, p_amount_cents bigint, p_date date
)
returns table (id uuid, description text, amount_cents bigint, competence_date date)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, e.description, e.amount_cents, e.competence_date
  from public.financial_entries e
  where e.workspace_id = p_workspace
    and e.project_id is not distinct from p_project
    and e.amount_cents = p_amount_cents
    and e.competence_date between p_date - 3 and p_date + 3
    and e.cancelled_at is null and e.reversed_at is null
  order by e.created_at desc
  limit 5;
$$;

revoke execute on function public.find_possible_duplicates(uuid, uuid, bigint, date) from public, anon;
grant execute on function public.find_possible_duplicates(uuid, uuid, bigint, date) to authenticated;
