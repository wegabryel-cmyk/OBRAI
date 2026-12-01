-- =====================================================================
-- Obraí — 0005 Saldos de contas, transferências, importação e limite de requisições
-- =====================================================================

-- Saldo de cada conta informada manualmente (derivado, nunca armazenado):
-- saldo = saldo inicial + entradas pagas (receita, aporte, reembolso) − saídas pagas (despesas) + transferências recebidas − enviadas
create view public.v_account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.workspace_id,
  a.name,
  a.kind,
  a.archived_at,
  a.opening_balance_cents,
  (a.opening_balance_cents
    + coalesce((select sum(p.amount_cents) from public.entry_payments p join public.financial_entries e on e.id = p.entry_id
                 where p.account_id = a.id and p.reversed_at is null and e.kind in ('income','contribution','refund')), 0)
    - coalesce((select sum(p.amount_cents) from public.entry_payments p join public.financial_entries e on e.id = p.entry_id
                 where p.account_id = a.id and p.reversed_at is null and e.kind = 'expense'), 0)
    + coalesce((select sum(t.amount_cents) from public.financial_entries t
                 where t.kind = 'transfer' and t.account_id = a.id and t.cancelled_at is null and t.reversed_at is null), 0)
    - coalesce((select sum(t.amount_cents) from public.financial_entries t
                 where t.kind = 'transfer' and t.from_account_id = a.id and t.cancelled_at is null and t.reversed_at is null), 0)
  )::bigint as balance_cents
from public.finance_accounts a;

grant select on public.v_account_balances to authenticated;
revoke all on public.v_account_balances from anon;

-- Categorias personalizadas também podem ser excluídas logicamente (archived_at) por gestores — já coberto pelas políticas.

-- ---------------------------------------------------------------------
-- Limite de requisições (janela fixa), por chave. Armazenado em tabela não exposta.
-- ---------------------------------------------------------------------
create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

create or replace function public.check_rate_limit(p_bucket text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  k text;
  ws timestamptz;
  n integer;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_max < 1 or p_window_seconds < 1 or char_length(p_bucket) > 64 then
    raise exception 'invalid_rate_limit' using errcode = '22023';
  end if;
  k := p_bucket || ':' || uid::text;
  ws := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into private.rate_limits (key, window_start, hits) values (k, ws, 1)
  on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into n;
  -- limpeza oportunista de janelas antigas
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return n <= p_max;
end;
$$;

revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.check_rate_limit(text, integer, integer) to authenticated;
