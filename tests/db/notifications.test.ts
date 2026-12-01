import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createUser, onboard, pool, type TestUser } from "./helpers";

/** Automações (seção 27): gerador idempotente, preferências, silenciamento, permissões e lembretes. */

let ana: TestUser; // proprietária
let bia: TestUser; // colaboradora sem acesso ao financeiro
let W: { workspace_id: string; project_id: string };

// Segunda-feira, 7 de dez. de 2026, 12:00 em Manaus (16:00 UTC)
const NOW = "2026-12-07T16:00:00Z";
const generate = async (now = NOW) => (await pool.query("select public.generate_notifications($1::timestamptz) as n", [now])).rows[0].n as number;
const inbox = async (u: TestUser) =>
  (await pool.query("select type, title, body, link, project_id from public.notifications where user_id = $1 order by type, body", [u.id])).rows;

async function expense(due: string, description: string, amount = 25_000) {
  await asUser(ana, (c) =>
    c.query("select public.record_entry($1::jsonb)", [
      JSON.stringify({ workspace_id: W.workspace_id, project_id: W.project_id, kind: "expense", description, amount_cents: amount, due_date: due, competence_date: due, paid: false }),
    ]),
  );
}

beforeAll(async () => {
  ana = await createUser("ana-notif");
  bia = await createUser("bia-notif");
  W = await onboard(ana, { project_name: "Sobrado Centro" });
  await addMember(W.workspace_id, bia, "collaborator");
  await pool.query("update public.workspace_members set blocked_modules = '{finance}' where user_id = $1", [bia.id]);

  await expense("2026-12-08", "Telhas (amanhã)");
  await expense("2026-12-01", "Areia (vencida)");
  await expense("2027-01-30", "Piso (longe)");

  const sup = await pool.query("insert into public.suppliers (workspace_id, name) values ($1, 'Depósito Bom Preço') returning id", [W.workspace_id]);
  await pool.query(
    "insert into public.purchase_orders (workspace_id, project_id, supplier_id, number, status, total_cents, expected_delivery, created_by) values ($1, $2, $3, 7, 'open', 10000, '2026-12-05', $4)",
    [W.workspace_id, W.project_id, sup.rows[0].id, ana.id],
  );
  await pool.query(
    "insert into public.project_tasks (workspace_id, project_id, name, start_date, due_date, created_by) values ($1, $2, 'Concretar laje', '2026-11-20', '2026-12-03', $3)",
    [W.workspace_id, W.project_id, ana.id],
  );
  const mat = await pool.query("insert into public.materials (workspace_id, name, unit, min_quantity) values ($1, 'Cimento CP-II', 'saco', 10) returning id", [W.workspace_id]);
  await pool.query("insert into public.inventory_movements (workspace_id, project_id, material_id, kind, quantity, created_by) values ($1, $2, $3, 'adjustment', 4, $4)", [
    W.workspace_id, W.project_id, mat.rows[0].id, ana.id,
  ]);
  // orçamento pequeno para disparar 90%/estouro
  await pool.query("update public.projects set budget_cents = 52000 where id = $1", [W.project_id]);
});

afterAll(async () => {
  await pool.end();
});

describe("Gerador de avisos", () => {
  it("gera cada tipo de aviso uma única vez (idempotente)", async () => {
    const first = await generate();
    expect(first).toBeGreaterThan(0);
    expect(await generate()).toBe(0);

    const types = (await inbox(ana)).map((n) => n.type);
    expect(types).toEqual(
      expect.arrayContaining(["payment_due_soon", "payment_overdue", "delivery_late", "task_overdue", "stock_low", "budget_exceeded", "weekly_summary"]),
    );
    const bodies = (await inbox(ana)).map((n) => n.body).join("\n");
    expect(bodies).toContain("Telhas (amanhã) · R$ 250,00 · vence em 08/12");
    expect(bodies).toContain("Areia (vencida)");
    expect(bodies).not.toContain("Piso (longe)");
    expect(bodies).toContain("Cimento CP-II: restam 4 saco (mínimo 10)");
  });

  it("quem não vê o financeiro não recebe avisos financeiros", async () => {
    const types = new Set((await inbox(bia)).map((n) => n.type));
    expect(types.has("task_overdue")).toBe(true);
    expect(types.has("delivery_late")).toBe(true);
    for (const t of ["payment_due_soon", "payment_overdue", "budget_exceeded", "budget_near_limit", "weekly_summary"]) expect(types.has(t)).toBe(false);
  });

  it("pessoa só lê e marca como lidas as próprias notificações", async () => {
    const mine = await asUser(bia, (c) => c.query("select id, user_id from public.notifications"));
    expect(mine.rows.every((r) => r.user_id === bia.id)).toBe(true);
    await asUser(bia, (c) => c.query("update public.notifications set read_at = now()"));
    const anaUnread = await pool.query("select count(*)::int n from public.notifications where user_id = $1 and read_at is null", [ana.id]);
    expect(anaUnread.rows[0].n).toBeGreaterThan(0);
    await expect(asUser(bia, (c) => c.query("update public.notifications set title = 'x'"))).rejects.toThrow(/permission denied/);
    await expect(
      asUser(bia, (c) => c.query("insert into public.notifications (workspace_id, user_id, type, title, body, dedupe_key) values ($1, $2, 'reminder', 'x', 'x', 'k')", [W.workspace_id, bia.id])),
    ).rejects.toThrow(/permission denied/);
    await expect(asUser(bia, (c) => c.query("select public.generate_notifications()"))).rejects.toThrow(/permission denied/);
  });

  it("respeita tipos desativados e silenciamento", async () => {
    await asUser(ana, (c) =>
      c.query("insert into public.notification_preferences (workspace_id, user_id, enabled_types, muted_until) values ($1, $2, '{reminder}', null)", [W.workspace_id, ana.id]),
    );
    await expense("2026-12-09", "Cal (desativado)");
    await generate();
    expect((await inbox(ana)).map((n) => n.body).join()).not.toContain("Cal (desativado)");

    await asUser(ana, (c) =>
      c.query("update public.notification_preferences set enabled_types = enum_range(null::public.notification_type), muted_until = '2026-12-10' where user_id = $1", [ana.id]),
    );
    await generate();
    expect((await inbox(ana)).map((n) => n.body).join()).not.toContain("Cal (desativado)");
    await generate("2026-12-10T16:00:00Z");
    expect((await inbox(ana)).map((n) => n.body).join()).toContain("Cal (desativado)");
  });

  it("fuso inválido é recusado", async () => {
    await expect(
      asUser(ana, (c) => c.query("update public.notification_preferences set timezone = 'Europe/Lisbon' where user_id = $1", [ana.id])),
    ).rejects.toThrow(/check/);
  });
});

describe("Lembretes", () => {
  it("lembrete no horário local dispara uma vez e repete conforme a frequência", async () => {
    await pool.query("update public.notification_preferences set timezone = 'America/Sao_Paulo' where user_id = $1", [ana.id]);
    const id = await asUser(ana, async (c) => {
      // horário local de São Paulo → 2027-01-04 12:00 BRT = 15:00 UTC
      await c.query("select set_config('request.jwt.claims', json_build_object('sub', $1::text, 'role', 'authenticated')::text, true)", [ana.id]);
      const { rows } = await c.query("select public.create_reminder($1, $2, 'Ligar para o eletricista', null, '2027-01-04 12:00', 'weekly') as id", [W.workspace_id, W.project_id]);
      return rows[0].id as string;
    });
    const r = await pool.query("select remind_at at time zone 'UTC' as utc from public.reminders where id = $1", [id]);
    expect(new Date(r.rows[0].utc).getUTCHours()).toBe(15);

    await generate("2027-01-04T14:59:00Z");
    let n = await pool.query("select count(*)::int n from public.notifications where user_id = $1 and type = 'reminder'", [ana.id]);
    expect(n.rows[0].n).toBe(0);

    await generate("2027-01-04T15:01:00Z");
    await generate("2027-01-04T15:02:00Z");
    n = await pool.query("select count(*)::int n from public.notifications where user_id = $1 and type = 'reminder'", [ana.id]);
    expect(n.rows[0].n).toBe(1);
    const next = await pool.query("select remind_at from public.reminders where id = $1", [id]);
    expect(new Date(next.rows[0].remind_at).toISOString()).toBe("2027-01-11T15:00:00.000Z");

    await generate("2027-01-11T15:00:30Z");
    n = await pool.query("select count(*)::int n from public.notifications where user_id = $1 and type = 'reminder'", [ana.id]);
    expect(n.rows[0].n).toBe(2);
  });

  it("lembrete no passado e de outra pessoa são recusados; cancelado não dispara", async () => {
    await expect(
      asUser(ana, (c) => c.query("select public.create_reminder($1, null, 'Antigo', null, '2020-01-01 10:00', 'none')", [W.workspace_id])),
    ).rejects.toThrow(/reminder_in_past/);
    const stranger = await createUser("estranho-notif");
    await expect(
      asUser(stranger, (c) => c.query("select public.create_reminder($1, null, 'Invasor', null, '2030-01-01 10:00', 'none')", [W.workspace_id])),
    ).rejects.toThrow(/forbidden/);

    const id = await asUser(bia, async (c) => (await c.query("select public.create_reminder($1, null, 'Comprar luvas', null, '2030-01-01 10:00', 'none') as id", [W.workspace_id])).rows[0].id);
    await asUser(bia, (c) => c.query("update public.reminders set cancelled_at = now() where id = $1", [id]));
    await generate("2030-01-02T00:00:00Z");
    const n = await pool.query("select count(*)::int n from public.notifications where user_id = $1 and body = 'Comprar luvas'", [bia.id]);
    expect(n.rows[0].n).toBe(0);
    await expect(asUser(bia, (c) => c.query("update public.reminders set remind_at = now() where id = $1", [id]))).rejects.toThrow(/permission denied/);
  });
});

describe("Estoque mínimo", () => {
  it("só quem registra no workspace altera o mínimo", async () => {
    const { rows } = await pool.query("select id from public.materials where workspace_id = $1 limit 1", [W.workspace_id]);
    await asUser(bia, (c) => c.query("select public.set_material_minimum($1, 20)", [rows[0].id]));
    const stranger = await createUser("estranho-min");
    await expect(asUser(stranger, (c) => c.query("select public.set_material_minimum($1, 1)", [rows[0].id]))).rejects.toThrow(/forbidden/);
    await expect(asUser(bia, (c) => c.query("update public.materials set name = 'x' where id = $1", [rows[0].id]))).resolves.toBeDefined();
    const m = await pool.query("select name, min_quantity from public.materials where id = $1", [rows[0].id]);
    expect(m.rows[0]).toEqual({ name: "Cimento CP-II", min_quantity: "20.000" });
  });
});
