import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { addMember, asUser, createUser, onboard, pool, type TestUser } from "./helpers";

/** Cobrança (seção 30) e superadmin (seção 32). Cenário 18: falha do gateway não ativa assinatura indevidamente. */

let dono: TestUser;
let socio: TestUser;
let admin: TestUser;
let W: { workspace_id: string; project_id: string };
const R = randomUUID().slice(0, 8); // ids do gateway únicos por execução
const COUPON = `LANC${R.toUpperCase()}`.slice(0, 30);

const sub = async () => (await pool.query("select plan_code, status, current_period_end, cancel_at_period_end, pending_plan_code from public.subscriptions where workspace_id = $1", [W.workspace_id])).rows[0];
const checkout = (u: TestUser, plan: string, coupon: string | null = null) =>
  asUser(u, async (c) => (await c.query("select * from public.start_checkout($1, $2, 'PIX', $3)", [W.workspace_id, plan, coupon])).rows[0]);
const attach = (charge: string, payment: string, subscription: string | null = null) =>
  pool.query("select public.attach_checkout($1, 'cus_1', $2, $3, 'https://sandbox.asaas.com/i/abc')", [charge, subscription, payment]);
const event = async (type: string, payment: Record<string, unknown>, id = `evt_${randomUUID()}`) =>
  (await pool.query("select public.apply_billing_event($1, $2, $3::jsonb) as r", [id, type, JSON.stringify(payment)])).rows[0].r as string;

beforeAll(async () => {
  dono = await createUser("dono-bill");
  socio = await createUser("socio-bill");
  admin = await createUser("admin-plataforma");
  W = await onboard(dono);
  await addMember(W.workspace_id, socio, "admin");
  await pool.query("insert into public.platform_admins (user_id) values ($1)", [admin.id]);
  await pool.query("update public.plans set trial_days = 0");
});

afterAll(async () => {
  await pool.query("update public.plans set trial_days = 0");
  await pool.end();
});

describe("Checkout", () => {
  it("só o proprietário inicia; preço vem do banco", async () => {
    await expect(checkout(socio, "smart")).rejects.toThrow(/forbidden/);
    const ch = await checkout(dono, "smart");
    expect(ch.amount_cents).toBe("5990");
    expect(ch.status).toBe("pending");
    await expect(checkout(dono, "free")).rejects.toThrow(/invalid_plan/);
  });

  it("cupom válido aplica desconto; inválido é recusado", async () => {
    await asUser(admin, (c) => c.query("select public.admin_upsert_coupon($1, 'Lançamento', 50::smallint, null, array['smart'], 10, null, true, 'Campanha de lançamento')", [COUPON]));
    const ch = await checkout(dono, "smart", COUPON.toLowerCase());
    expect(ch.amount_cents).toBe("2995");
    expect(ch.discount_cents).toBe("2995");
    await expect(checkout(dono, "investor", COUPON)).rejects.toThrow(/invalid_coupon/);
    await expect(checkout(dono, "smart", "NAOEXISTE")).rejects.toThrow(/invalid_coupon/);
  });

  it("o cliente não grava ids do gateway nem aplica eventos", async () => {
    await expect(asUser(dono, (c) => c.query("select public.attach_checkout(gen_random_uuid(), 'a', 'b', 'c', 'https://x')"))).rejects.toThrow(/permission denied/);
    await expect(asUser(dono, (c) => c.query("select public.apply_billing_event('e', 'PAYMENT_CONFIRMED', '{}'::jsonb)"))).rejects.toThrow(/permission denied/);
    await expect(asUser(dono, (c) => c.query("update public.subscriptions set status = 'active', plan_code = 'investor'"))).resolves.toMatchObject({ rowCount: 0 });
    expect((await sub()).plan_code).toBe("free");
  });
});

describe("Eventos do gateway (cenário 18)", () => {
  it("criar a cobrança não ativa nada; só o evento confirmado ativa", async () => {
    const ch = await checkout(dono, "essential");
    await attach(ch.id, `pay_ess_1_${R}`, `sub_ess_${R}`);
    expect((await sub()).plan_code).toBe("free");

    expect(await event("PAYMENT_CREATED", { id: `pay_ess_1_${R}`, subscription: `sub_ess_${R}`, value: 29.9, externalReference: ch.id })).toBe("ignored");
    expect(await event("PAYMENT_OVERDUE", { id: `pay_ess_1_${R}`, subscription: `sub_ess_${R}`, value: 29.9, externalReference: ch.id })).toBe("past_due");
    expect((await sub()).plan_code).toBe("free");

    // valor menor que o cobrado não ativa
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_ess_1_${R}`, subscription: `sub_ess_${R}`, value: 1.0, externalReference: ch.id })).toBe("amount_mismatch");
    expect((await sub()).status).toBe("active");
    expect((await sub()).plan_code).toBe("free");

    const id = `evt_${randomUUID()}`;
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_ess_1_${R}`, subscription: `sub_ess_${R}`, value: 29.9, externalReference: ch.id }, id)).toBe("activated");
    // reenvio do mesmo evento é ignorado
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_ess_1_${R}`, subscription: `sub_ess_${R}`, value: 29.9, externalReference: ch.id }, id)).toBe("duplicate");
    const s = await sub();
    expect(s).toMatchObject({ plan_code: "essential", status: "active" });
    expect(new Date(s.current_period_end).getTime()).toBeGreaterThan(Date.now() + 27 * 86_400_000);
  });

  it("próxima parcela da assinatura entra no histórico e estende o período", async () => {
    const before = new Date((await sub()).current_period_end).getTime();
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_ess_2_${R}`, subscription: `sub_ess_${R}`, value: 29.9, dueDate: "2027-01-08" })).toBe("activated");
    const after = new Date((await sub()).current_period_end).getTime();
    expect(after).toBeGreaterThan(before + 27 * 86_400_000);
    const n = await pool.query("select count(*)::int n from public.billing_charges where provider_subscription_id = $1 and status = 'confirmed'", [`sub_ess_${R}`]);
    expect(n.rows[0].n).toBe(2);
  });

  it("evento de pagamento desconhecido ou de outro workspace não ativa nada", async () => {
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_x_${R}`, value: 129.9, externalReference: randomUUID() })).toBe("unknown_reference");
    expect(await event("PAYMENT_CONFIRMED", { id: `pay_y_${R}`, value: 129.9 })).toBe("unknown_reference");
    expect((await sub()).plan_code).toBe("essential");
  });

  it("estorno volta aos limites do Free sem apagar dados", async () => {
    expect(await event("PAYMENT_REFUNDED", { id: `pay_ess_2_${R}`, subscription: `sub_ess_${R}`, value: 29.9 })).toBe("refunded");
    expect((await sub()).status).toBe("unpaid");
    const p = await pool.query("select count(*)::int n from public.projects where workspace_id = $1", [W.workspace_id]);
    expect(p.rows[0].n).toBe(1);
    const lim = await asUser(dono, (c) => c.query("select private.workspace_limit($1, 'max_members') as l", [W.workspace_id]));
    expect(lim.rows[0].l).toBe(2);
  });

  it("plano por obra: pagamento único ativa por 12 meses e expira depois", async () => {
    const ch = await checkout(dono, "per_project_12m");
    await attach(ch.id, `pay_pp_1_${R}`);
    expect(await event("PAYMENT_RECEIVED", { id: `pay_pp_1_${R}`, value: 399, externalReference: ch.id })).toBe("activated");
    const s = await sub();
    expect(s.plan_code).toBe("per_project_12m");
    expect(new Date(s.current_period_end).getTime()).toBeGreaterThan(Date.now() + 360 * 86_400_000);
    await pool.query("update public.subscriptions set current_period_end = now() - interval '1 day' where workspace_id = $1", [W.workspace_id]);
    await pool.query("select public.expire_subscriptions()");
    expect((await sub()).status).toBe("expired");
  });

  it("cancelamento mantém acesso até o fim do período", async () => {
    const ch = await checkout(dono, "smart");
    await attach(ch.id, `pay_sm_1_${R}`, `sub_sm_${R}`);
    await event("PAYMENT_CONFIRMED", { id: `pay_sm_1_${R}`, subscription: `sub_sm_${R}`, value: 59.9, externalReference: ch.id });
    await expect(asUser(socio, (c) => c.query("select public.request_subscription_cancel($1)", [W.workspace_id]))).rejects.toThrow(/forbidden/);
    await asUser(dono, (c) => c.query("select public.request_subscription_cancel($1)", [W.workspace_id]));
    await pool.query("select public.expire_subscriptions()");
    expect(await sub()).toMatchObject({ status: "active", cancel_at_period_end: true });
    await pool.query("update public.subscriptions set current_period_end = now() - interval '1 minute' where workspace_id = $1", [W.workspace_id]);
    await pool.query("select public.expire_subscriptions()");
    expect((await sub()).status).toBe("cancelled");
  });

  it("período de teste: só se o plano oferecer e uma vez por workspace", async () => {
    await expect(asUser(dono, (c) => c.query("select public.start_trial($1, 'smart')", [W.workspace_id]))).rejects.toThrow(/trial_unavailable/);
    await asUser(admin, (c) =>
      c.query(`select public.admin_update_plan('smart', 5990, '{"storage_mb": 10240, "max_members": 6, "ai_monthly_credits": 600, "max_active_projects": 3}'::jsonb, 7::smallint, true, 'Teste grátis de 7 dias')`),
    );
    await asUser(dono, (c) => c.query("select public.start_trial($1, 'smart')", [W.workspace_id]));
    expect((await sub()).status).toBe("trialing");
    await pool.query("update public.subscriptions set status = 'expired' where workspace_id = $1", [W.workspace_id]);
    await expect(asUser(dono, (c) => c.query("select public.start_trial($1, 'smart')", [W.workspace_id]))).rejects.toThrow(/trial_unavailable/);
  });
});

describe("Superadministrador (seção 32)", () => {
  it("métricas e ações só para superadmin, com justificativa e auditoria", async () => {
    await expect(asUser(dono, (c) => c.query("select public.admin_metrics()"))).rejects.toThrow(/forbidden/);
    const m = await asUser(admin, (c) => c.query("select public.admin_metrics() as m"));
    expect(m.rows[0].m.users).toBeGreaterThan(0);
    expect(m.rows[0].m).toHaveProperty("mrr_cents");

    await expect(asUser(admin, (c) => c.query("select public.admin_grant_ai_credits($1, 100, '')", [W.workspace_id]))).rejects.toThrow(/justification_required/);
    await asUser(admin, (c) => c.query("select public.admin_grant_ai_credits($1, 100, 'Compensação por instabilidade')", [W.workspace_id]));
    const log = await pool.query("select action, justification from public.admin_audit_logs where actor_id = $1 order by id", [admin.id]);
    expect(log.rows.map((r) => r.action)).toEqual(["coupon.upsert", "plan.update", "ai_credits.grant"]);

    await expect(asUser(dono, (c) => c.query("select public.admin_list_subscriptions()"))).rejects.toThrow(/forbidden/);
    const list = await asUser(admin, (c) => c.query("select * from public.admin_list_subscriptions() where workspace_id = $1", [W.workspace_id]));
    expect(list.rows).toHaveLength(1);
    const audit = await asUser(dono, (c) => c.query("select count(*)::int n from public.admin_audit_logs"));
    expect(audit.rows[0].n).toBe(0);
  });

  it("créditos extras aumentam a franquia de IA do mês", async () => {
    await pool.query("update public.subscriptions set plan_code = 'free', status = 'active' where workspace_id = $1", [W.workspace_id]);
    const ok = await asUser(dono, (c) => c.query("select public.consume_ai_credit($1) as ok", [W.workspace_id]));
    expect(ok.rows[0].ok).toBe(true); // Free tem 0 créditos; os 100 concedidos permitem usar
  });

  it("plano Free não pode ser cobrado nem desativado", async () => {
    await expect(
      asUser(admin, (c) => c.query(`select public.admin_update_plan('free', 100, '{"storage_mb": 1, "max_members": 1, "ai_monthly_credits": 0, "max_active_projects": 1}'::jsonb, 0::smallint, true, 'Teste de regra')`)),
    ).rejects.toThrow(/invalid_value/);
  });
});
