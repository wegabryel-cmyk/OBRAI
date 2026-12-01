import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createUser, onboard, pool, setPlan, type TestUser } from "./helpers";

/** Fase 5: ações pendentes do assistente (seção 24) e franquia de IA. Cenários 4, 5, 6 e 7. */

let ana: TestUser;
let bia: TestUser; // colaboradora do mesmo workspace
let vis: TestUser; // visualizador
let W: { workspace_id: string; project_id: string };

beforeAll(async () => {
  ana = await createUser("ana-ai");
  bia = await createUser("bia-ai");
  vis = await createUser("vis-ai");
  W = await onboard(ana);
  await setPlan(W.workspace_id, "smart");
  await addMember(W.workspace_id, bia, "collaborator");
  await addMember(W.workspace_id, vis, "viewer");
});

afterAll(async () => {
  await pool.end();
});

const expensePayload = { description: "30 sacos de cimento + frete", amount_cents: 130_000, paid: true, payment_method: "pix", competence_date: "2026-11-30" };

async function prepare(user: TestUser, payload: Record<string, unknown> = expensePayload, kind = "expense", extra = "") {
  return asUser(user, async (c) => {
    const { rows } = await c.query(
      `insert into public.ai_pending_actions (workspace_id, project_id, user_id, kind, payload, summary${extra ? ", expires_at" : ""})
       values ($1, $2, $3, $4::public.pending_action_kind, $5, 'Despesa de R$ 1.300,00'${extra ? ", " + extra : ""}) returning id, payload_hash`,
      [W.workspace_id, W.project_id, user.id, kind, JSON.stringify(payload)],
    );
    return rows[0] as { id: string; payload_hash: string };
  });
}
const confirm = (user: TestUser, id: string, hash: string) =>
  asUser(user, async (c) => (await c.query("select public.confirm_pending_action($1, $2) as ids", [id, hash])).rows[0].ids as string[] | null);
const countEntries = async () =>
  Number((await pool.query("select count(*) from public.financial_entries where workspace_id = $1 and description = $2", [W.workspace_id, expensePayload.description])).rows[0].count);

describe("Ações pendentes do assistente", () => {
  it("preparar não grava a despesa; confirmar grava uma única vez (cenários 4 e 5)", async () => {
    const before = await countEntries();
    const a = await prepare(ana);
    expect(await countEntries()).toBe(before);
    const ids = await confirm(ana, a.id, a.payload_hash);
    expect(ids).toHaveLength(1);
    const again = await confirm(ana, a.id, a.payload_hash); // reenvio/duplo clique
    expect(again).toEqual(ids);
    expect(await countEntries()).toBe(before + 1);
    const e = await pool.query("select f.source, f.amount_cents::int, v.status from public.financial_entries f join public.v_entries v on v.id = f.id where f.id = $1", [ids![0]]);
    expect(e.rows[0]).toMatchObject({ source: "web_assistant", amount_cents: 130_000, status: "paid" });
  });

  it("outra pessoa não confirma a ação de alguém (cenário 7)", async () => {
    const a = await prepare(ana);
    await expect(confirm(bia, a.id, a.payload_hash)).rejects.toThrow(/forbidden/);
    const seen = await asUser(bia, async (c) => (await c.query("select 1 from public.ai_pending_actions where id = $1", [a.id])).rowCount);
    expect(seen).toBe(0);
  });

  it("conteúdo não muda em silêncio: hash errado é recusado e o payload é imutável", async () => {
    const a = await prepare(ana);
    await expect(confirm(ana, a.id, "hash-antigo")).rejects.toThrow(/pending_action_changed/);
    await expect(
      asUser(ana, (c) => c.query("update public.ai_pending_actions set payload = '{\"amount_cents\": 1}' where id = $1", [a.id])),
    ).rejects.toThrow(/pending_action_immutable/);
  });

  it("correção gera nova versão e a anterior não pode mais ser confirmada", async () => {
    const a = await prepare(ana);
    const v2 = await asUser(ana, async (c) =>
      (await c.query("select public.revise_pending_action($1, $2, 'Despesa de R$ 1.250,00') as id", [a.id, JSON.stringify({ ...expensePayload, amount_cents: 125_000 })])).rows[0].id as string,
    );
    await expect(confirm(ana, a.id, a.payload_hash)).rejects.toThrow(/pending_action_closed/);
    const row = await pool.query("select version, supersedes_id, payload_hash from public.ai_pending_actions where id = $1", [v2]);
    expect(row.rows[0]).toMatchObject({ version: 2, supersedes_id: a.id });
    expect(await confirm(ana, v2, row.rows[0].payload_hash)).toHaveLength(1);
  });

  it("ação vencida expira e não grava (cenário 6)", async () => {
    const a = await prepare(ana, expensePayload, "expense", "now() - interval '1 minute'");
    expect(await confirm(ana, a.id, a.payload_hash)).toBeNull();
    const st = await pool.query("select status from public.ai_pending_actions where id = $1", [a.id]);
    expect(st.rows[0].status).toBe("expired");
  });

  it("visualizador não prepara ações e a execução respeita as permissões", async () => {
    await expect(prepare(vis)).rejects.toThrow(/row-level security/);
  });

  it("lista de compras, diário e tarefa também passam pela confirmação", async () => {
    const s = await prepare(ana, { name: "Areia média", quantity: 3, unit: "m³" }, "shopping_item");
    const d = await prepare(ana, { activities: "Reboco da sala", entry_date: "2026-11-30" }, "diary");
    const t = await prepare(ana, { name: "Instalar portas", due_date: "2026-12-20" }, "task");
    for (const x of [s, d, t]) expect(await confirm(ana, x.id, x.payload_hash)).toHaveLength(1);
    const diary = await pool.query("select source, status from public.diary_entries where project_id = $1 and activities = 'Reboco da sala'", [W.project_id]);
    expect(diary.rows[0]).toEqual({ source: "web_assistant", status: "published" });
  });
});

describe("Franquia de IA", () => {
  it("consome créditos até o limite do plano", async () => {
    await setPlan(W.workspace_id, "free"); // 0 créditos
    const r = await asUser(ana, async (c) => (await c.query("select public.consume_ai_credit($1) as ok", [W.workspace_id])).rows[0].ok);
    expect(r).toBe(false);
    await setPlan(W.workspace_id, "smart");
    const r2 = await asUser(ana, async (c) => (await c.query("select public.consume_ai_credit($1) as ok", [W.workspace_id])).rows[0].ok);
    expect(r2).toBe(true);
  });
});
