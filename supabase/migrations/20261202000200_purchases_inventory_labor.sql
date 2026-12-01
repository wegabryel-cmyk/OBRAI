-- =====================================================================
-- Obraí — 0006 Compras, cotações, pedidos, recebimento, estoque e mão de obra (Fase 3)
-- Princípios:
--  * Pedido → no máximo um conjunto de contas a pagar (sem duplicidade).
--  * Recebimento de material NÃO é pagamento.
--  * Estoque = soma de movimentações (fonte única); nunca fica negativo silenciosamente.
--  * Presença de trabalhador só pode ser paga uma vez.
-- =====================================================================

create type public.shopping_status as enum ('pending', 'quoting', 'approved', 'purchased', 'partially_received', 'received', 'cancelled');
create type public.priority_level as enum ('low', 'normal', 'high', 'urgent');
create type public.quotation_status as enum ('open', 'selected', 'rejected');
create type public.po_status as enum ('open', 'partially_received', 'received', 'cancelled');
create type public.inventory_kind as enum ('receipt', 'consumption', 'adjustment', 'return');
create type public.attendance_status as enum ('present', 'half_day', 'absent');

-- Contatos extras de fornecedores
alter table public.suppliers add column if not exists contact_name text check (char_length(contact_name) <= 120);
alter table public.suppliers add column if not exists category text check (char_length(category) <= 60);
alter table public.workers add column if not exists document text check (char_length(document) <= 20);
alter table public.workers add column if not exists pix_key text check (char_length(pix_key) <= 120);
alter table public.workers add column if not exists notes text check (char_length(notes) <= 1000);

-- ---------------------------------------------------------------------
-- Materiais (catálogo do workspace)
-- ---------------------------------------------------------------------
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  unit text not null default 'un' check (char_length(unit) between 1 and 12),
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create unique index materials_name_uq on public.materials (workspace_id, lower(name), lower(unit));

-- ---------------------------------------------------------------------
-- Lista de compras
-- ---------------------------------------------------------------------
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  stage_id uuid,
  material_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  quantity numeric(14,3) not null check (quantity > 0),
  unit text not null default 'un' check (char_length(unit) between 1 and 12),
  priority public.priority_level not null default 'normal',
  needed_by date,
  notes text check (char_length(notes) <= 1000),
  status public.shopping_status not null default 'pending',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (stage_id, project_id) references public.project_stages (id, project_id),
  foreign key (material_id, workspace_id) references public.materials (id, workspace_id)
);
create index shopping_items_project_idx on public.shopping_items (project_id, status);
create trigger shopping_items_touch before update on public.shopping_items for each row execute function private.touch_updated_at();
create trigger shopping_items_immutable before update on public.shopping_items for each row execute function private.immutable_tenant();

-- ---------------------------------------------------------------------
-- Cotações (uma proposta de um fornecedor, cobrindo um ou mais itens)
-- ---------------------------------------------------------------------
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  supplier_id uuid not null,
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  freight_cents bigint not null default 0 check (freight_cents >= 0),
  delivery_days smallint check (delivery_days >= 0),
  payment_terms text check (char_length(payment_terms) <= 120),
  valid_until date,
  notes text check (char_length(notes) <= 1000),
  status public.quotation_status not null default 'open',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (supplier_id, workspace_id) references public.suppliers (id, workspace_id)
);
create trigger quotations_immutable before update on public.quotations for each row execute function private.immutable_tenant();

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  quotation_id uuid not null,
  shopping_item_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  unique (quotation_id, shopping_item_id),
  foreign key (quotation_id, workspace_id) references public.quotations (id, workspace_id) on delete cascade,
  foreign key (shopping_item_id, workspace_id) references public.shopping_items (id, workspace_id) on delete cascade
);

-- Total de cada cotação: Σ round(qtd × preço) − desconto + frete (centavos inteiros)
create view public.v_quotation_totals
with (security_invoker = true) as
select
  q.id as quotation_id,
  q.workspace_id,
  q.project_id,
  q.supplier_id,
  q.status,
  q.discount_cents,
  q.freight_cents,
  q.delivery_days,
  q.payment_terms,
  q.valid_until,
  coalesce(sum(round(qi.quantity * qi.unit_price_cents)), 0)::bigint as items_cents,
  (coalesce(sum(round(qi.quantity * qi.unit_price_cents)), 0) - q.discount_cents + q.freight_cents)::bigint as total_cents,
  count(qi.id)::int as item_count
from public.quotations q
left join public.quotation_items qi on qi.quotation_id = q.id
group by q.id;

-- ---------------------------------------------------------------------
-- Pedidos de compra
-- ---------------------------------------------------------------------
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  supplier_id uuid not null,
  quotation_id uuid unique,
  number integer not null,
  status public.po_status not null default 'open',
  total_cents bigint not null check (total_cents >= 0),
  discount_cents bigint not null default 0,
  freight_cents bigint not null default 0,
  expected_delivery date,
  invoice_path text,
  notes text check (char_length(notes) <= 1000),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (workspace_id, number),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (supplier_id, workspace_id) references public.suppliers (id, workspace_id),
  foreign key (quotation_id, workspace_id) references public.quotations (id, workspace_id)
);
create trigger purchase_orders_touch before update on public.purchase_orders for each row execute function private.touch_updated_at();
create trigger purchase_orders_immutable before update on public.purchase_orders for each row execute function private.immutable_tenant();
create trigger purchase_orders_audit after insert or update on public.purchase_orders for each row execute function private.audit_row();

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  purchase_order_id uuid not null,
  shopping_item_id uuid,
  material_id uuid not null,
  description text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit text not null,
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  unique (id, workspace_id),
  foreign key (purchase_order_id, workspace_id) references public.purchase_orders (id, workspace_id) on delete cascade,
  foreign key (shopping_item_id, workspace_id) references public.shopping_items (id, workspace_id),
  foreign key (material_id, workspace_id) references public.materials (id, workspace_id)
);

-- Lançamentos financeiros vinculados a pedidos: FK real + proteção contra conjuntos duplicados
alter table public.financial_entries
  add constraint financial_entries_po_fk foreign key (purchase_order_id) references public.purchase_orders (id);
drop index if exists public.financial_entries_purchase_order_uq;
create unique index financial_entries_purchase_order_uq on public.financial_entries (purchase_order_id, coalesce(installment_number, 0))
  where purchase_order_id is not null and cancelled_at is null and reversed_at is null;

create or replace function private.guard_po_entries()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.purchase_order_id is not null and exists (
    select 1 from public.financial_entries e
    where e.purchase_order_id = new.purchase_order_id
      and e.id <> new.id
      and e.cancelled_at is null and e.reversed_at is null
      and e.installment_group_id is distinct from new.installment_group_id
  ) then
    raise exception 'purchase_order_already_billed' using errcode = '23505';
  end if;
  return new;
end;
$$;
create trigger financial_entries_po_guard before insert on public.financial_entries
  for each row execute function private.guard_po_entries();

-- ---------------------------------------------------------------------
-- Recebimento de materiais
-- ---------------------------------------------------------------------
create table public.material_receipts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  purchase_order_id uuid not null,
  received_on date not null default current_date,
  divergence text check (char_length(divergence) <= 1000),
  notes text check (char_length(notes) <= 1000),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (purchase_order_id, workspace_id) references public.purchase_orders (id, workspace_id) on delete cascade
);
create trigger material_receipts_audit after insert on public.material_receipts for each row execute function private.audit_row();

create table public.material_receipt_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  receipt_id uuid not null,
  purchase_order_item_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unique (id, workspace_id),
  foreign key (receipt_id, workspace_id) references public.material_receipts (id, workspace_id) on delete cascade,
  foreign key (purchase_order_item_id, workspace_id) references public.purchase_order_items (id, workspace_id)
);

-- ---------------------------------------------------------------------
-- Estoque por obra = soma das movimentações
-- ---------------------------------------------------------------------
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  material_id uuid not null,
  kind public.inventory_kind not null,
  quantity numeric(14,3) not null check (quantity <> 0), -- positivo entra, negativo sai
  receipt_item_id uuid unique,
  stage_id uuid,
  notes text check (char_length(notes) <= 500),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (material_id, workspace_id) references public.materials (id, workspace_id),
  foreign key (receipt_item_id, workspace_id) references public.material_receipt_items (id, workspace_id),
  foreign key (stage_id, project_id) references public.project_stages (id, project_id),
  check ((kind = 'receipt') = (receipt_item_id is not null)),
  check (kind <> 'consumption' or quantity < 0)
);
create index inventory_movements_idx on public.inventory_movements (project_id, material_id);
create trigger inventory_movements_audit after insert on public.inventory_movements for each row execute function private.audit_row();

create or replace function private.prevent_negative_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  bal numeric;
begin
  perform pg_advisory_xact_lock(hashtext('stock:' || new.project_id::text || ':' || new.material_id::text));
  select coalesce(sum(quantity), 0) into bal from public.inventory_movements
   where project_id = new.project_id and material_id = new.material_id;
  if bal + new.quantity < 0 then
    raise exception 'insufficient_stock' using errcode = '22023', detail = bal::text;
  end if;
  return new;
end;
$$;
create trigger inventory_movements_no_negative before insert on public.inventory_movements
  for each row execute function private.prevent_negative_stock();

create view public.v_inventory
with (security_invoker = true) as
select m.workspace_id, m.project_id, m.material_id, mt.name, mt.unit,
       sum(m.quantity) as balance,
       sum(m.quantity) filter (where m.quantity > 0) as total_in,
       -sum(m.quantity) filter (where m.quantity < 0) as total_out,
       max(m.created_at) as last_movement_at
from public.inventory_movements m
join public.materials mt on mt.id = m.material_id
group by m.workspace_id, m.project_id, m.material_id, mt.name, mt.unit;

-- ---------------------------------------------------------------------
-- Mão de obra: presença e pagamentos
-- ---------------------------------------------------------------------
create table public.worker_attendance (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  worker_id uuid not null,
  work_date date not null,
  status public.attendance_status not null default 'present',
  notes text check (char_length(notes) <= 300),
  payment_entry_id uuid, -- preenchido quando a diária é paga (impede pagar duas vezes)
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (worker_id, project_id, work_date),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (worker_id, workspace_id) references public.workers (id, workspace_id),
  foreign key (payment_entry_id, workspace_id) references public.financial_entries (id, workspace_id)
);
create index worker_attendance_idx on public.worker_attendance (project_id, work_date);

create or replace function private.protect_paid_attendance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.payment_entry_id is not null then
      raise exception 'attendance_already_paid' using errcode = '22023';
    end if;
    return old;
  end if;
  -- Liberação permitida apenas quando o lançamento de pagamento foi cancelado/estornado
  if old.payment_entry_id is not null and new.payment_entry_id is null
     and new.status = old.status and new.work_date = old.work_date
     and exists (select 1 from public.financial_entries e
                  where e.id = old.payment_entry_id and (e.cancelled_at is not null or e.reversed_at is not null)) then
    return new;
  end if;
  if old.payment_entry_id is not null and (
       new.payment_entry_id is distinct from old.payment_entry_id or new.status <> old.status or new.work_date <> old.work_date) then
    raise exception 'attendance_already_paid' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger worker_attendance_protect before update or delete on public.worker_attendance
  for each row execute function private.protect_paid_attendance();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.materials enable row level security;
alter table public.shopping_items enable row level security;
alter table public.quotations enable row level security;
alter table public.quotation_items enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.material_receipts enable row level security;
alter table public.material_receipt_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.worker_attendance enable row level security;

create policy materials_select on public.materials for select to authenticated using (private.is_member(workspace_id));
create policy materials_insert on public.materials for insert to authenticated with check (private.can_write(workspace_id));

create policy shopping_select on public.shopping_items for select to authenticated using (private.can_access_project(project_id));
create policy shopping_insert on public.shopping_items for insert to authenticated
  with check (private.can_write(workspace_id) and private.can_access_project(project_id) and created_by = (select auth.uid()));
create policy shopping_update on public.shopping_items for update to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id))
  with check (private.can_write(workspace_id) and private.can_access_project(project_id));
create policy shopping_delete on public.shopping_items for delete to authenticated
  using (private.can_manage(workspace_id) and private.can_access_project(project_id) and status in ('pending', 'cancelled'));

create policy quotations_select on public.quotations for select to authenticated using (private.can_access_project(project_id));
create policy quotations_insert on public.quotations for insert to authenticated
  with check (private.can_write(workspace_id) and private.can_access_project(project_id) and created_by = (select auth.uid()));
create policy quotations_update on public.quotations for update to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id) and status = 'open')
  with check (private.can_write(workspace_id));

create policy quotation_items_select on public.quotation_items for select to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_id));
create policy quotation_items_insert on public.quotation_items for insert to authenticated
  with check (private.can_write(workspace_id) and exists (select 1 from public.quotations q where q.id = quotation_id and q.status = 'open'));

create policy po_select on public.purchase_orders for select to authenticated using (private.can_access_project(project_id));
create policy po_update on public.purchase_orders for update to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id))
  with check (private.can_write(workspace_id));
-- pedidos são criados somente pela RPC create_purchase_order

create policy po_items_select on public.purchase_order_items for select to authenticated
  using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_id));
create policy receipts_select on public.material_receipts for select to authenticated
  using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_id));
create policy receipt_items_select on public.material_receipt_items for select to authenticated
  using (exists (select 1 from public.material_receipts r where r.id = receipt_id));

create policy inventory_select on public.inventory_movements for select to authenticated using (private.can_access_project(project_id));
create policy inventory_insert on public.inventory_movements for insert to authenticated
  with check (private.can_write(workspace_id) and private.can_access_project(project_id)
              and created_by = (select auth.uid()) and kind in ('consumption', 'adjustment', 'return'));

create policy attendance_select on public.worker_attendance for select to authenticated using (private.can_access_project(project_id));
create policy attendance_insert on public.worker_attendance for insert to authenticated
  with check (private.can_write(workspace_id) and private.can_access_project(project_id) and created_by = (select auth.uid()) and payment_entry_id is null);
create policy attendance_update on public.worker_attendance for update to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id))
  with check (private.can_write(workspace_id) and private.can_access_project(project_id));
create policy attendance_delete on public.worker_attendance for delete to authenticated
  using (private.can_write(workspace_id) and private.can_access_project(project_id));

grant select on public.v_quotation_totals, public.v_inventory to authenticated;
revoke all on public.v_quotation_totals, public.v_inventory from anon;

-- ---------------------------------------------------------------------
-- RPC: criar pedido a partir de uma cotação (transacional e idempotente)
-- p_billing: {"mode": "payable"|"paid"|"none", "due_date": "YYYY-MM-DD", "installments": n,
--             "payment_method": "...", "account_id": uuid, "category_id": uuid}
-- ---------------------------------------------------------------------
create or replace function public.create_purchase_order(p_quotation uuid, p_expected_delivery date, p_billing jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  q public.v_quotation_totals;
  qq public.quotations;
  po uuid;
  next_number integer;
  mode text := coalesce(p_billing ->> 'mode', 'payable');
  supplier_name text;
  it record;
  mat uuid;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;

  select * into qq from public.quotations where id = p_quotation;
  if qq.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if not private.can_write(qq.workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- serializa chamadas concorrentes para a mesma cotação (duplo clique, reenvio)
  perform pg_advisory_xact_lock(hashtext('quotation:' || p_quotation::text));
  select * into qq from public.quotations where id = p_quotation;

  -- Idempotência: se a cotação já virou pedido, devolve o pedido existente
  select id into po from public.purchase_orders where quotation_id = p_quotation;
  if po is not null then return po; end if;
  if qq.status <> 'open' then raise exception 'quotation_not_open' using errcode = '22023'; end if;

  select * into q from public.v_quotation_totals where quotation_id = p_quotation;
  if q.item_count = 0 then raise exception 'quotation_empty' using errcode = '22023'; end if;
  if q.total_cents < 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;

  perform pg_advisory_xact_lock(hashtext('po_number:' || qq.workspace_id::text));
  select coalesce(max(number), 0) + 1 into next_number from public.purchase_orders where workspace_id = qq.workspace_id;

  -- RPC SECURITY INVOKER: a inserção do pedido precisa de política; usamos função auxiliar definer só para o insert do cabeçalho
  po := private.insert_purchase_order(qq.workspace_id, qq.project_id, qq.supplier_id, p_quotation, next_number,
                                      q.total_cents, qq.discount_cents, qq.freight_cents, p_expected_delivery, uid);
  if po is null then raise exception 'forbidden' using errcode = '42501'; end if;

  for it in
    select qi.*, si.name, si.unit, si.material_id
    from public.quotation_items qi join public.shopping_items si on si.id = qi.shopping_item_id
    where qi.quotation_id = p_quotation
  loop
    mat := it.material_id;
    if mat is null then
      select id into mat from public.materials where workspace_id = qq.workspace_id and lower(name) = lower(it.name) and lower(unit) = lower(it.unit);
      if mat is null then
        insert into public.materials (workspace_id, name, unit) values (qq.workspace_id, it.name, it.unit) returning id into mat;
      end if;
      update public.shopping_items set material_id = mat where id = it.shopping_item_id;
    end if;
    perform private.insert_po_item(qq.workspace_id, po, it.shopping_item_id, mat, it.name, it.quantity, it.unit, it.unit_price_cents);
    update public.shopping_items set status = 'purchased' where id = it.shopping_item_id;
  end loop;

  update public.quotations set status = 'selected' where id = p_quotation;
  -- outras cotações abertas para os mesmos itens são marcadas como não escolhidas
  update public.quotations o set status = 'rejected'
   where o.id <> p_quotation and o.status = 'open' and o.workspace_id = qq.workspace_id
     and exists (select 1 from public.quotation_items a join public.quotation_items b on a.shopping_item_id = b.shopping_item_id
                 where a.quotation_id = o.id and b.quotation_id = p_quotation);

  if mode in ('payable', 'paid') and q.total_cents > 0 then
    select name into supplier_name from public.suppliers where id = qq.supplier_id;
    perform public.record_entry(jsonb_build_object(
      'workspace_id', qq.workspace_id,
      'project_id', qq.project_id,
      'kind', 'expense',
      'description', 'Pedido #' || next_number || ' — ' || supplier_name,
      'amount_cents', q.total_cents,
      'category_id', coalesce(nullif(p_billing ->> 'category_id', ''),
                              (select id::text from public.finance_categories where workspace_id = qq.workspace_id and slug = 'materiais')),
      'supplier_id', qq.supplier_id,
      'account_id', nullif(p_billing ->> 'account_id', ''),
      'due_date', coalesce(nullif(p_billing ->> 'due_date', ''), current_date::text),
      'payment_method', nullif(p_billing ->> 'payment_method', ''),
      'installments', coalesce((p_billing ->> 'installments')::int, 1),
      'paid', mode = 'paid',
      'purchase_order_id', po,
      'source', 'app'
    ));
  end if;
  return po;
end;
$$;

create or replace function private.insert_purchase_order(
  ws uuid, proj uuid, sup uuid, quot uuid, num integer, total bigint, disc bigint, fr bigint, expected date, uid uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.purchase_orders (workspace_id, project_id, supplier_id, quotation_id, number, total_cents, discount_cents, freight_cents, expected_delivery, created_by)
  select ws, proj, sup, quot, num, total, disc, fr, expected, uid
   where private.can_write(ws) and uid = auth.uid()
     and exists (select 1 from public.quotations q where q.id = quot and q.workspace_id = ws and q.project_id = proj and q.supplier_id = sup)
  returning id;
$$;

create or replace function private.insert_po_item(
  ws uuid, po uuid, si uuid, mat uuid, descr text, qty numeric, un text, price bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.purchase_order_items (workspace_id, purchase_order_id, shopping_item_id, material_id, description, quantity, unit, unit_price_cents)
  select ws, po, si, mat, descr, qty, un, price
   where private.can_write(ws)
     and exists (select 1 from public.purchase_orders o where o.id = po and o.workspace_id = ws);
$$;

revoke execute on function private.insert_purchase_order(uuid, uuid, uuid, uuid, integer, bigint, bigint, bigint, date, uuid) from public, anon;
grant execute on function private.insert_purchase_order(uuid, uuid, uuid, uuid, integer, bigint, bigint, bigint, date, uuid) to authenticated;
revoke execute on function private.insert_po_item(uuid, uuid, uuid, uuid, text, numeric, text, bigint) from public, anon;
grant execute on function private.insert_po_item(uuid, uuid, uuid, uuid, text, numeric, text, bigint) to authenticated;
revoke execute on function public.create_purchase_order(uuid, date, jsonb) from public, anon;
grant execute on function public.create_purchase_order(uuid, date, jsonb) to authenticated;

-- record_entry precisa aceitar purchase_order_id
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

  base := total / n;
  remainder := total - base * n;

  for i in 1..n loop
    amt := base + case when i = 1 then remainder else 0 end;
    insert into public.financial_entries (
      workspace_id, project_id, kind, description, amount_cents, category_id, stage_id,
      supplier_id, worker_id, account_id, from_account_id, competence_date, due_date,
      payment_method, installment_group_id, installment_number, installment_total,
      source, idempotency_key, notes, receipt_path, purchase_order_id, created_by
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
      nullif(p ->> 'purchase_order_id', '')::uuid,
      uid
    ) returning id into new_id;
    ids := ids || new_id;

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

-- ---------------------------------------------------------------------
-- RPC: registrar recebimento (parcial ou total). Não gera pagamento.
-- p_items: [{"po_item_id": uuid, "quantity": number}]
-- ---------------------------------------------------------------------
create or replace function public.receive_purchase_order(p_po uuid, p_items jsonb, p_received_on date, p_divergence text, p_notes text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  po public.purchase_orders;
  rec uuid;
  it jsonb;
  poi public.purchase_order_items;
  already numeric;
  qty numeric;
  rid uuid;
  all_done boolean;
  any_item boolean := false;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into po from public.purchase_orders where id = p_po for update;
  if po.id is null or not private.can_write(po.workspace_id) or not private.can_access_project(po.project_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if po.status in ('received', 'cancelled') then raise exception 'po_closed' using errcode = '22023'; end if;

  insert into public.material_receipts (workspace_id, purchase_order_id, received_on, divergence, notes, created_by)
  values (po.workspace_id, p_po, coalesce(p_received_on, current_date), nullif(trim(p_divergence), ''), nullif(trim(p_notes), ''), uid)
  returning id into rec;

  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    qty := (it ->> 'quantity')::numeric;
    if qty is null or qty = 0 then continue; end if;
    if qty < 0 then raise exception 'invalid_quantity' using errcode = '22023'; end if;
    select * into poi from public.purchase_order_items where id = (it ->> 'po_item_id')::uuid and purchase_order_id = p_po;
    if poi.id is null then raise exception 'item_not_in_order' using errcode = '22023'; end if;
    select coalesce(sum(ri.quantity), 0) into already from public.material_receipt_items ri where ri.purchase_order_item_id = poi.id;
    if already + qty > poi.quantity then raise exception 'receipt_exceeds_order' using errcode = '22023'; end if;

    insert into public.material_receipt_items (workspace_id, receipt_id, purchase_order_item_id, quantity)
    values (po.workspace_id, rec, poi.id, qty) returning id into rid;
    insert into public.inventory_movements (workspace_id, project_id, material_id, kind, quantity, receipt_item_id, created_by)
    values (po.workspace_id, po.project_id, poi.material_id, 'receipt', qty, rid, uid);
    any_item := true;

    if poi.shopping_item_id is not null then
      update public.shopping_items
         set status = case when already + qty >= poi.quantity then 'received'::public.shopping_status else 'partially_received'::public.shopping_status end
       where id = poi.shopping_item_id;
    end if;
  end loop;

  if not any_item then raise exception 'receipt_empty' using errcode = '22023'; end if;

  select bool_and(coalesce((select sum(ri.quantity) from public.material_receipt_items ri where ri.purchase_order_item_id = i.id), 0) >= i.quantity)
    into all_done from public.purchase_order_items i where i.purchase_order_id = p_po;
  update public.purchase_orders set status = case when all_done then 'received'::public.po_status else 'partially_received'::public.po_status end where id = p_po;
  return rec;
end;
$$;

revoke execute on function public.receive_purchase_order(uuid, jsonb, date, text, text) from public, anon;
grant execute on function public.receive_purchase_order(uuid, jsonb, date, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- RPC: pagar diárias de um trabalhador (uma única vez por diária)
-- ---------------------------------------------------------------------
create or replace function public.pay_worker_attendance(
  p_worker uuid, p_project uuid, p_attendance_ids uuid[], p_amount_cents bigint, p_paid boolean,
  p_paid_on date, p_method text, p_account uuid, p_notes text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  w public.workers;
  pr public.projects;
  cnt integer;
  ids uuid[];
  entry uuid;
begin
  select * into pr from public.projects where id = p_project;
  select * into w from public.workers where id = p_worker;
  if pr.id is null or w.id is null or w.workspace_id <> pr.workspace_id then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(array_length(p_attendance_ids, 1), 0) = 0 then raise exception 'no_attendance' using errcode = '22023'; end if;
  if p_amount_cents is null or p_amount_cents <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;

  -- trava as diárias e garante que nenhuma foi paga
  select count(*) into cnt from (
    select id from public.worker_attendance
     where id = any (p_attendance_ids) and worker_id = p_worker and project_id = p_project
       and payment_entry_id is null and status <> 'absent'
     for update
  ) x;
  if cnt <> array_length(p_attendance_ids, 1) then raise exception 'attendance_already_paid' using errcode = '22023'; end if;

  ids := public.record_entry(jsonb_build_object(
    'workspace_id', pr.workspace_id, 'project_id', p_project, 'kind', 'expense',
    'description', 'Diárias — ' || w.name || ' (' || cnt || ')',
    'amount_cents', p_amount_cents,
    'category_id', (select id::text from public.finance_categories where workspace_id = pr.workspace_id and slug = 'mao-de-obra'),
    'worker_id', p_worker, 'account_id', p_account, 'payment_method', nullif(p_method, ''),
    'competence_date', coalesce(p_paid_on, current_date)::text,
    'due_date', coalesce(p_paid_on, current_date)::text,
    'paid', coalesce(p_paid, true), 'paid_on', coalesce(p_paid_on, current_date)::text,
    'notes', p_notes, 'source', 'app'));
  entry := ids[1];

  update public.worker_attendance set payment_entry_id = entry where id = any (p_attendance_ids);
  return entry;
end;
$$;

revoke execute on function public.pay_worker_attendance(uuid, uuid, uuid[], bigint, boolean, date, text, uuid, text) from public, anon;
grant execute on function public.pay_worker_attendance(uuid, uuid, uuid[], bigint, boolean, date, text, uuid, text) to authenticated;

-- Estorno/cancelamento do pagamento libera as diárias para novo pagamento
create or replace function private.release_attendance_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.cancelled_at is not null and old.cancelled_at is null) or (new.reversed_at is not null and old.reversed_at is null) then
    update public.worker_attendance set payment_entry_id = null where payment_entry_id = new.id;
  end if;
  return new;
end;
$$;
create trigger financial_entries_release_attendance after update on public.financial_entries
  for each row execute function private.release_attendance_on_close();
