-- Fase 8: cobrança (gateway Asaas), cupons, créditos de IA adicionais, período de teste,
-- expiração de assinaturas e painel de superadministrador.
-- Regra central: assinatura só é ATIVADA por evento confirmado do gateway (webhook autenticado),
-- nunca pelo navegador do cliente nem pelo retorno da chamada de criação da cobrança.

alter table public.plans add column trial_days smallint not null default 0 check (trial_days between 0 and 60);
alter table public.subscriptions
  add column pending_plan_code text references public.plans (code),
  add column trial_used boolean not null default false;

-- ---------------------------------------------------------------------------
-- Superadministradores (cadastrados manualmente via SQL; ver docs/ADMIN.md)
-- ---------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'superadmin' check (role in ('superadmin', 'support')),
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()) and role = 'superadmin');
$$;

create or replace function public.am_i_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select private.is_platform_admin(); $$;
grant execute on function public.am_i_platform_admin() to authenticated;

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  justification text not null check (char_length(trim(justification)) >= 5),
  data jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_logs enable row level security;
create policy admin_audit_select on public.admin_audit_logs for select to authenticated using (private.is_platform_admin());

create or replace function private.admin_log(p_action text, p_type text, p_id text, p_just text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_just is null or char_length(trim(p_just)) < 5 then
    raise exception 'justification_required' using errcode = '22023';
  end if;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, justification, data)
  values (auth.uid(), p_action, p_type, p_id, trim(p_just), p_data);
end;
$$;
revoke execute on function private.admin_log(text, text, text, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Cupons
-- ---------------------------------------------------------------------------
create table public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,30}$'),
  description text check (char_length(description) <= 200),
  percent_off smallint check (percent_off between 1 and 100),
  amount_off_cents bigint check (amount_off_cents > 0),
  plan_codes text[],
  max_redemptions integer check (max_redemptions > 0),
  redemptions integer not null default 0,
  valid_until timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((percent_off is null) <> (amount_off_cents is null))
);
alter table public.coupons enable row level security;
create policy coupons_admin on public.coupons for select to authenticated using (private.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Cobranças (histórico) e eventos do gateway
-- ---------------------------------------------------------------------------
create table public.billing_charges (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan_code text not null references public.plans (code),
  kind text not null check (kind in ('subscription', 'one_time')),
  amount_cents bigint not null check (amount_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  coupon_code text references public.coupons (code),
  billing_type text not null check (billing_type in ('PIX', 'BOLETO', 'CREDIT_CARD', 'UNDEFINED')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'overdue', 'refunded', 'cancelled', 'failed')),
  provider text not null default 'asaas',
  provider_customer_id text,
  provider_subscription_id text,
  provider_payment_id text unique,
  invoice_url text check (invoice_url is null or invoice_url ~ '^https://'),
  due_date date,
  paid_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index billing_charges_ws_idx on public.billing_charges (workspace_id, created_at desc);
create index billing_charges_sub_idx on public.billing_charges (provider_subscription_id);
alter table public.billing_charges enable row level security;
create policy billing_charges_select on public.billing_charges for select to authenticated
  using (private.has_role(workspace_id, array['owner','admin']::public.member_role[]) or private.is_platform_admin());

create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'asaas',
  event_id text not null,
  event_type text not null,
  payment_id text,
  charge_id uuid,
  result text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);
alter table public.billing_events enable row level security;
create policy billing_events_admin on public.billing_events for select to authenticated using (private.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Créditos de IA adicionais
-- ---------------------------------------------------------------------------
create table public.ai_credit_grants (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  month date not null,
  credits integer not null check (credits between 1 and 100000),
  source text not null check (source in ('admin', 'purchase')),
  reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_credit_grants_ws_idx on public.ai_credit_grants (workspace_id, month);
alter table public.ai_credit_grants enable row level security;
create policy ai_credit_grants_select on public.ai_credit_grants for select to authenticated using (private.is_member(workspace_id) or private.is_platform_admin());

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
  lim := coalesce(private.workspace_limit(p_workspace, 'ai_monthly_credits'), 0)
       + coalesce((select sum(credits) from public.ai_credit_grants where workspace_id = p_workspace and month = m), 0)::integer;
  insert into public.ai_usage (workspace_id, month) values (p_workspace, m) on conflict do nothing;
  select credits_used into used from public.ai_usage where workspace_id = p_workspace and month = m for update;
  if used >= lim then return false; end if;
  update public.ai_usage set credits_used = credits_used + 1 where workspace_id = p_workspace and month = m;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Checkout: o banco calcula preço e desconto (o cliente nunca informa valores)
-- ---------------------------------------------------------------------------
create or replace function public.start_checkout(p_workspace uuid, p_plan text, p_billing_type text, p_coupon text default null)
returns public.billing_charges
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  pl public.plans;
  cp public.coupons;
  discount bigint := 0;
  ch public.billing_charges;
begin
  if not private.has_role(p_workspace, array['owner']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into pl from public.plans where code = p_plan and is_active and is_public and price_cents > 0;
  if pl.code is null then raise exception 'invalid_plan' using errcode = '22023'; end if;
  if p_billing_type not in ('PIX', 'BOLETO', 'CREDIT_CARD', 'UNDEFINED') then raise exception 'invalid_billing_type' using errcode = '22023'; end if;
  if (select count(*) from public.billing_charges where workspace_id = p_workspace and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if nullif(trim(coalesce(p_coupon, '')), '') is not null then
    select * into cp from public.coupons where code = upper(trim(p_coupon)) for update;
    if cp.code is null or not cp.active or (cp.valid_until is not null and cp.valid_until < now())
       or (cp.max_redemptions is not null and cp.redemptions >= cp.max_redemptions)
       or (cp.plan_codes is not null and not (pl.code = any (cp.plan_codes))) then
      raise exception 'invalid_coupon' using errcode = '22023';
    end if;
    discount := least(pl.price_cents, coalesce(cp.amount_off_cents, pl.price_cents * cp.percent_off / 100));
  end if;

  -- cobranças pendentes anteriores deixam de valer (só a última pode ativar)
  update public.billing_charges set status = 'cancelled', updated_at = now()
  where workspace_id = p_workspace and status = 'pending' and provider_payment_id is null;

  insert into public.billing_charges (workspace_id, plan_code, kind, amount_cents, discount_cents, coupon_code, billing_type, created_by, due_date)
  values (p_workspace, pl.code, case when pl.billing_interval = 'month' then 'subscription' else 'one_time' end,
          pl.price_cents - discount, discount, cp.code, p_billing_type, auth.uid(),
          (now() at time zone 'America/Sao_Paulo')::date + 1)
  returning * into ch;
  return ch;
end;
$$;
revoke execute on function public.start_checkout(uuid, text, text, text) from public, anon;
grant execute on function public.start_checkout(uuid, text, text, text) to authenticated;

-- Grava os ids devolvidos pelo gateway (somente o servidor, com a chave secreta, logo após criar a cobrança no gateway)
create or replace function public.attach_checkout(p_charge uuid, p_customer text, p_subscription text, p_payment text, p_invoice_url text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.billing_charges set
    provider_customer_id = p_customer,
    provider_subscription_id = p_subscription,
    provider_payment_id = p_payment,
    invoice_url = p_invoice_url,
    updated_at = now()
  where id = p_charge and status = 'pending';
  update public.subscriptions s set provider = 'asaas', provider_customer_id = coalesce(p_customer, s.provider_customer_id)
  from public.billing_charges c where c.id = p_charge and s.workspace_id = c.workspace_id;
$$;

-- Período de teste (uma vez por workspace, se o plano oferecer)
create or replace function public.start_trial(p_workspace uuid, p_plan text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare pl public.plans; s public.subscriptions;
begin
  if not private.has_role(p_workspace, array['owner']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into pl from public.plans where code = p_plan and is_active and is_public and trial_days > 0;
  if pl.code is null then raise exception 'trial_unavailable' using errcode = '22023'; end if;
  select * into s from public.subscriptions where workspace_id = p_workspace for update;
  if s.trial_used or (s.plan_code <> 'free' and s.status in ('active', 'trialing', 'past_due')) then
    raise exception 'trial_unavailable' using errcode = '22023';
  end if;
  update public.subscriptions set plan_code = pl.code, status = 'trialing', trial_used = true,
    trial_ends_at = now() + make_interval(days => pl.trial_days), current_period_end = now() + make_interval(days => pl.trial_days),
    cancel_at_period_end = false
  where workspace_id = p_workspace;
end;
$$;
revoke execute on function public.start_trial(uuid, text) from public, anon;
grant execute on function public.start_trial(uuid, text) to authenticated;

-- Cancelamento pedido pelo proprietário: mantém o acesso até o fim do período pago; dados nunca são apagados
create or replace function public.request_subscription_cancel(p_workspace uuid)
returns public.subscriptions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare s public.subscriptions;
begin
  if not private.has_role(p_workspace, array['owner']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.subscriptions set cancel_at_period_end = true, pending_plan_code = null
  where workspace_id = p_workspace and plan_code <> 'free'
  returning * into s;
  if s.id is null then raise exception 'nothing_to_cancel' using errcode = '22023'; end if;
  return s;
end;
$$;
revoke execute on function public.request_subscription_cancel(uuid) from public, anon;
grant execute on function public.request_subscription_cancel(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Eventos do gateway (somente o servidor, depois de validar o token do webhook)
-- ---------------------------------------------------------------------------
create or replace function public.apply_billing_event(p_event_id text, p_event text, p_payment jsonb)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  ch public.billing_charges;
  pl public.plans;
  ref text := p_payment ->> 'externalReference';
  pay_id text := p_payment ->> 'id';
  sub_id text := p_payment ->> 'subscription';
  value_cents bigint := round((p_payment ->> 'value')::numeric * 100)::bigint;
  res text;
  inserted integer;
begin
  insert into public.billing_events (event_id, event_type, payment_id) values (p_event_id, p_event, pay_id)
  on conflict (provider, event_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return 'duplicate'; end if;

  -- Resolução da cobrança. Confiamos apenas em dados gravados pelo nosso servidor:
  -- 1) pelo id do pagamento já conhecido
  if pay_id is not null then
    select * into ch from public.billing_charges where provider_payment_id = pay_id for update;
  end if;
  -- 2) pela referência externa (id da cobrança criada pelo nosso servidor)
  if ch.id is null and ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into ch from public.billing_charges where id = ref::uuid for update;
  end if;
  -- 3) pela assinatura conhecida
  if ch.id is null and sub_id is not null then
    select * into ch from public.billing_charges where provider_subscription_id = sub_id order by created_at desc limit 1 for update;
  end if;

  -- Parcela nova de uma assinatura (outro pagamento da mesma assinatura): vira uma linha nova no histórico
  if ch.id is not null and pay_id is not null and ch.provider_payment_id is not null and ch.provider_payment_id <> pay_id then
    if ch.kind = 'subscription' and sub_id is not null and ch.provider_subscription_id = sub_id then
      insert into public.billing_charges (workspace_id, plan_code, kind, amount_cents, discount_cents, coupon_code, billing_type, status,
        provider_customer_id, provider_subscription_id, provider_payment_id, invoice_url, due_date)
      values (ch.workspace_id, ch.plan_code, ch.kind, ch.amount_cents, ch.discount_cents, ch.coupon_code, ch.billing_type, 'pending',
        ch.provider_customer_id, sub_id, pay_id, nullif(p_payment ->> 'invoiceUrl', ''), (p_payment ->> 'dueDate')::date)
      returning * into ch;
    else
      res := 'payment_mismatch';
    end if;
  end if;

  if res is not null then
    null;
  elsif ch.id is null then
    res := 'unknown_reference';
  elsif ch.status = 'cancelled' and p_event in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') and ch.provider_payment_id is null then
    -- checkout substituído por outro antes de ser pago no gateway
    res := 'stale_checkout';
  elsif p_event in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then
    if value_cents is null or value_cents < ch.amount_cents then
      res := 'amount_mismatch';
    elsif ch.status = 'confirmed' then
      res := 'already_confirmed';
    else
      select * into pl from public.plans where code = ch.plan_code;
      update public.billing_charges set status = 'confirmed', paid_at = now(), updated_at = now(),
        provider_payment_id = coalesce(provider_payment_id, pay_id),
        provider_subscription_id = coalesce(provider_subscription_id, sub_id),
        invoice_url = coalesce(invoice_url, nullif(p_payment ->> 'invoiceUrl', ''))
      where id = ch.id;
      if ch.coupon_code is not null and not exists (
        select 1 from public.billing_charges where coupon_code = ch.coupon_code and workspace_id = ch.workspace_id and status = 'confirmed' and id <> ch.id
      ) then
        update public.coupons set redemptions = redemptions + 1 where code = ch.coupon_code;
      end if;
      update public.subscriptions s set
        plan_code = coalesce(s.pending_plan_code, ch.plan_code),
        pending_plan_code = null,
        status = 'active',
        trial_ends_at = null,
        cancel_at_period_end = false,
        provider = 'asaas',
        provider_customer_id = coalesce(ch.provider_customer_id, s.provider_customer_id),
        provider_subscription_id = case when ch.kind = 'subscription' then coalesce(ch.provider_subscription_id, sub_id) else null end,
        current_period_end = case
          when ch.kind = 'one_time' then now() + make_interval(months => coalesce(pl.duration_months, 12))
          when s.status = 'active' and s.plan_code = ch.plan_code and s.current_period_end > now() then s.current_period_end + interval '1 month'
          else now() + interval '1 month' end
      where s.workspace_id = ch.workspace_id;
      res := 'activated';
    end if;
  elsif p_event = 'PAYMENT_OVERDUE' then
    update public.billing_charges set status = 'overdue', updated_at = now() where id = ch.id and status = 'pending';
    update public.subscriptions set status = 'past_due'
    where workspace_id = ch.workspace_id and status = 'active' and plan_code = ch.plan_code;
    res := 'past_due';
  elsif p_event in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_PARTIALLY_REFUNDED') then
    update public.billing_charges set status = 'refunded', updated_at = now() where id = ch.id;
    update public.subscriptions set status = 'unpaid'
    where workspace_id = ch.workspace_id and plan_code = ch.plan_code and status in ('active', 'past_due');
    res := 'refunded';
  elsif p_event = 'PAYMENT_DELETED' then
    update public.billing_charges set status = 'cancelled', updated_at = now() where id = ch.id and status in ('pending', 'overdue');
    res := 'cancelled';
  elsif p_event in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
    update public.subscriptions set cancel_at_period_end = true where workspace_id = ch.workspace_id and provider_subscription_id = sub_id;
    res := 'cancel_at_period_end';
  else
    res := 'ignored';
  end if;

  update public.billing_events set charge_id = ch.id, result = res where provider = 'asaas' and event_id = p_event_id;
  return res;
end;
$$;

-- Job: fim de teste, fim de período e inadimplência prolongada (dados nunca são apagados)
create or replace function public.expire_subscriptions()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare n integer := 0; c integer;
begin
  update public.subscriptions set status = 'expired' where status = 'trialing' and trial_ends_at < now();
  get diagnostics c = row_count; n := n + c;
  update public.subscriptions set status = 'cancelled' where status in ('active', 'past_due') and cancel_at_period_end and current_period_end < now();
  get diagnostics c = row_count; n := n + c;
  update public.subscriptions set status = 'unpaid' where status = 'past_due' and current_period_end < now() - interval '7 days';
  get diagnostics c = row_count; n := n + c;
  update public.subscriptions s set status = 'expired'
  from public.plans p where p.code = s.plan_code and p.billing_interval = 'one_time' and s.status = 'active' and s.current_period_end < now();
  get diagnostics c = row_count; n := n + c;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Painel do superadministrador
-- ---------------------------------------------------------------------------
create or replace function public.admin_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare r jsonb; m date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'workspaces', (select count(*) from public.workspaces),
    'projects', (select count(*) from public.projects),
    'active_projects', (select count(*) from public.projects where status not in ('completed', 'archived', 'cancelled')),
    'paying_subscriptions', (select count(*) from public.subscriptions where status in ('active', 'past_due') and plan_code <> 'free'),
    'trialing', (select count(*) from public.subscriptions where status = 'trialing'),
    'by_plan', (select coalesce(jsonb_object_agg(plan_code, n), '{}'::jsonb) from (select plan_code, count(*) n from public.subscriptions where status in ('active','past_due','trialing') group by plan_code) x),
    'mrr_cents', (select coalesce(sum(p.price_cents), 0) from public.subscriptions s join public.plans p on p.code = s.plan_code where s.status in ('active', 'past_due') and p.billing_interval = 'month'),
    'one_time_revenue_30d_cents', (select coalesce(sum(amount_cents), 0) from public.billing_charges where kind = 'one_time' and status = 'confirmed' and paid_at > now() - interval '30 days'),
    'revenue_30d_cents', (select coalesce(sum(amount_cents), 0) from public.billing_charges where status = 'confirmed' and paid_at > now() - interval '30 days'),
    'confirmed_charges_30d', (select count(*) from public.billing_charges where status = 'confirmed' and paid_at > now() - interval '30 days'),
    'new_subscriptions_30d', (select count(distinct workspace_id) from public.billing_charges c where status = 'confirmed' and paid_at > now() - interval '30 days'
        and not exists (select 1 from public.billing_charges o where o.workspace_id = c.workspace_id and o.status = 'confirmed' and o.paid_at < now() - interval '30 days')),
    'cancellations_30d', (select count(*) from public.subscriptions where status in ('cancelled', 'expired', 'unpaid') and updated_at > now() - interval '30 days' and plan_code <> 'free'),
    'trials_converted', (select count(*) from public.subscriptions where trial_used and status = 'active'),
    'trials_total', (select count(*) from public.subscriptions where trial_used),
    'ai_credits_month', (select coalesce(sum(credits_used), 0) from public.ai_usage where month = m),
    'ai_input_tokens_month', (select coalesce(sum(input_tokens), 0) from public.ai_usage where month = m),
    'ai_output_tokens_month', (select coalesce(sum(output_tokens), 0) from public.ai_usage where month = m),
    'whatsapp_inbound_30d', (select count(*) from public.whatsapp_inbound where received_at > now() - interval '30 days'),
    'whatsapp_outbound_30d', (select count(*) from public.whatsapp_outbound where created_at > now() - interval '30 days'),
    'queue_pending', (select count(*) from public.whatsapp_inbound where status in ('queued', 'processing', 'failed'))
                   + (select count(*) from public.whatsapp_outbound where status in ('queued', 'processing', 'failed')),
    'queue_dead', (select count(*) from public.whatsapp_inbound where status = 'dead') + (select count(*) from public.whatsapp_outbound where status = 'dead'),
    'billing_events_unmatched_30d', (select count(*) from public.billing_events where result in ('unknown_reference', 'amount_mismatch', 'payment_mismatch') and received_at > now() - interval '30 days')
  ) into r;
  return r;
end;
$$;

create or replace function public.admin_list_subscriptions()
returns table (workspace_id uuid, workspace_name text, owner_email text, plan_code text, status public.subscription_status,
               current_period_end timestamptz, cancel_at_period_end boolean, members bigint, projects bigint, ai_credits_month integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select w.id, w.name, u.email::text, s.plan_code, s.status, s.current_period_end, s.cancel_at_period_end,
         (select count(*) from public.workspace_members m where m.workspace_id = w.id and m.status = 'active'),
         (select count(*) from public.projects p where p.workspace_id = w.id),
         coalesce((select credits_used from public.ai_usage a where a.workspace_id = w.id and a.month = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0)
  from public.workspaces w
  join public.subscriptions s on s.workspace_id = w.id
  left join auth.users u on u.id = w.created_by
  order by w.created_at desc
  limit 500;
end;
$$;

create or replace function public.admin_update_plan(p_code text, p_price_cents bigint, p_limits jsonb, p_trial_days smallint, p_is_active boolean, p_justification text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare before jsonb;
begin
  if p_price_cents < 0 or p_trial_days not between 0 and 60 then raise exception 'invalid_value' using errcode = '22023'; end if;
  if jsonb_typeof(p_limits) <> 'object' or not (p_limits ?& array['max_active_projects', 'max_members', 'storage_mb', 'ai_monthly_credits']) then
    raise exception 'invalid_limits' using errcode = '22023';
  end if;
  if p_code = 'free' and (p_price_cents <> 0 or not p_is_active) then raise exception 'invalid_value' using errcode = '22023'; end if;
  select to_jsonb(p) into before from public.plans p where code = p_code;
  if before is null then raise exception 'invalid_plan' using errcode = '22023'; end if;
  perform private.admin_log('plan.update', 'plan', p_code, p_justification,
    jsonb_build_object('before', before, 'after', jsonb_build_object('price_cents', p_price_cents, 'limits', p_limits, 'trial_days', p_trial_days, 'is_active', p_is_active)));
  update public.plans set price_cents = p_price_cents, limits = p_limits, trial_days = p_trial_days, is_active = p_is_active where code = p_code;
end;
$$;

create or replace function public.admin_upsert_coupon(p_code text, p_description text, p_percent smallint, p_amount_cents bigint, p_plans text[],
  p_max integer, p_valid_until timestamptz, p_active boolean, p_justification text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_log('coupon.upsert', 'coupon', upper(p_code), p_justification,
    jsonb_build_object('percent', p_percent, 'amount_cents', p_amount_cents, 'plans', p_plans, 'max', p_max, 'valid_until', p_valid_until, 'active', p_active));
  insert into public.coupons (code, description, percent_off, amount_off_cents, plan_codes, max_redemptions, valid_until, active)
  values (upper(trim(p_code)), p_description, p_percent, p_amount_cents, p_plans, p_max, p_valid_until, coalesce(p_active, true))
  on conflict (code) do update set description = excluded.description, percent_off = excluded.percent_off, amount_off_cents = excluded.amount_off_cents,
    plan_codes = excluded.plan_codes, max_redemptions = excluded.max_redemptions, valid_until = excluded.valid_until, active = excluded.active;
end;
$$;

create or replace function public.admin_grant_ai_credits(p_workspace uuid, p_credits integer, p_justification text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_log('ai_credits.grant', 'workspace', p_workspace::text, p_justification, jsonb_build_object('credits', p_credits));
  insert into public.ai_credit_grants (workspace_id, month, credits, source, reason, created_by)
  values (p_workspace, date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, p_credits, 'admin', trim(p_justification), auth.uid());
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.attach_checkout(uuid, text, text, text, text)',
    'public.apply_billing_event(text, text, jsonb)',
    'public.expire_subscriptions()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array[
    'public.admin_metrics()',
    'public.admin_list_subscriptions()',
    'public.admin_update_plan(text, bigint, jsonb, smallint, boolean, text)',
    'public.admin_upsert_coupon(text, text, smallint, bigint, text[], integer, timestamptz, boolean, text)',
    'public.admin_grant_ai_credits(uuid, integer, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- profiles.is_platform_admin (Fase 1) fica obsoleto: a fonte única passa a ser platform_admins.
insert into public.platform_admins (user_id) select id from public.profiles where is_platform_admin on conflict do nothing;
comment on column public.profiles.is_platform_admin is 'Obsoleto: use public.platform_admins.';
