import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createUser, onboard, pool, setPlan, type TestUser } from "./helpers";

/**
 * Fase 3: compras, cotações, pedidos, recebimento, estoque e mão de obra.
 * Cenários do prompt mestre: 10 (compra e financeiro sincronizados),
 * 11 (recebimento parcial atualiza estoque), 12 (estoque não fica negativo)
 * e pagamento de diária em dobro.
 */

let ana: TestUser; // proprietária
let edu: TestUser; // visualizador
let intruso: TestUser; // outro workspace
let W: { workspace_id: string; project_id: string };
let supplierA: string;
let supplierB: string;

beforeAll(async () => {
  ana = await createUser("ana");
  edu = await createUser("edu");
  intruso = await createUser("intruso");
  W = await onboard(ana);
  await onboard(intruso, { project_name: "Obra do intruso" });
  await setPlan(W.workspace_id, "smart");
  await addMember(W.workspace_id, edu, "viewer");
  const s = await pool.query(
    "insert into public.suppliers (workspace_id, name) values ($1, 'Depósito Bom Preço'), ($1, 'Casa do Construtor') returning id",
    [W.workspace_id],
  );
  supplierA = s.rows[0].id;
  supplierB = s.rows[1].id;
});

afterAll(async () => {
  await pool.end();
});

async function shoppingItem(name: string, quantity: number, unit = "sc") {
  return asUser(ana, async (c) => {
    const { rows } = await c.query(
      "insert into public.shopping_items (workspace_id, project_id, name, quantity, unit, created_by) values ($1, $2, $3, $4, $5, $6) returning id",
      [W.workspace_id, W.project_id, name, quantity, unit, ana.id],
    );
    return rows[0].id as string;
  });
}

async function quotation(supplier: string, items: { id: string; qty: number; price: number }[], freight = 0, discount = 0) {
  return asUser(ana, async (c) => {
    const { rows } = await c.query(
      "insert into public.quotations (workspace_id, project_id, supplier_id, freight_cents, discount_cents, created_by) values ($1, $2, $3, $4, $5, $6) returning id",
      [W.workspace_id, W.project_id, supplier, freight, discount, ana.id],
    );
    const q = rows[0].id as string;
    for (const it of items) {
      await c.query(
        "insert into public.quotation_items (workspace_id, quotation_id, shopping_item_id, quantity, unit_price_cents) values ($1, $2, $3, $4, $5)",
        [W.workspace_id, q, it.id, it.qty, it.price],
      );
    }
    return q;
  });
}

async function createPO(user: TestUser, q: string, billing: Record<string, unknown> = { mode: "payable", installments: 1 }) {
  return asUser(user, async (c) => {
    const { rows } = await c.query("select public.create_purchase_order($1, null, $2::jsonb) as id", [q, JSON.stringify(billing)]);
    return rows[0].id as string;
  });
}

describe("Cotações e pedidos (cenário 10)", () => {
  let cimento: string;
  let areia: string;
  let qA: string;
  let qB: string;
  let po: string;

  beforeAll(async () => {
    cimento = await shoppingItem("Cimento CP-II", 10);
    areia = await shoppingItem("Areia média", 2, "m³");
    qA = await quotation(supplierA, [
      { id: cimento, qty: 10, price: 3_890 },
      { id: areia, qty: 2, price: 12_000 },
    ], 5_000);
    qB = await quotation(supplierB, [
      { id: cimento, qty: 10, price: 3_500 },
      { id: areia, qty: 2, price: 11_000 },
    ], 0, 1_000);
  });

  it("calcula o total da cotação em centavos inteiros", async () => {
    const { rows } = await pool.query(
      "select quotation_id, total_cents::bigint as t from public.v_quotation_totals where quotation_id = any($1) order by total_cents",
      [[qA, qB]],
    );
    expect(rows.map((r) => [r.quotation_id, Number(r.t)])).toEqual([
      [qB, 35_000 + 22_000 - 1_000],
      [qA, 38_900 + 24_000 + 5_000],
    ]);
  });

  it("visualizador e outro workspace não criam pedido", async () => {
    await expect(createPO(edu, qB)).rejects.toThrow(/forbidden/);
    await expect(createPO(intruso, qB)).rejects.toThrow(/forbidden/);
  });

  it("criar pedido gera uma única conta a pagar, idempotente", async () => {
    po = await createPO(ana, qB, { mode: "payable", installments: 2, due_date: "2026-12-20" });
    const again = await createPO(ana, qB, { mode: "payable", installments: 2 });
    expect(again).toBe(po);
    const { rows } = await pool.query(
      "select amount_cents::bigint as a, installment_number from public.financial_entries where purchase_order_id = $1 order by installment_number",
      [po],
    );
    expect(rows.map((r) => Number(r.a))).toEqual([28_000, 28_000]);
    const q = await pool.query("select id, status from public.quotations where id = any($1)", [[qA, qB]]);
    const st = Object.fromEntries(q.rows.map((r) => [r.id, r.status]));
    expect(st[qB]).toBe("selected");
    expect(st[qA]).toBe("rejected");
    const items = await pool.query("select status from public.shopping_items where id = any($1)", [[cimento, areia]]);
    expect(items.rows.every((r) => r.status === "purchased")).toBe(true);
  });

  it("não é possível lançar outra despesa ativa para o mesmo pedido", async () => {
    await expect(
      asUser(ana, (c) =>
        c.query("select public.record_entry($1::jsonb)", [
          JSON.stringify({
            workspace_id: W.workspace_id,
            project_id: W.project_id,
            kind: "expense",
            description: "Duplicada",
            amount_cents: 56_000,
            purchase_order_id: po,
          }),
        ]),
      ),
    ).rejects.toThrow(/purchase_order_already_billed|duplicate key/);
  });

  it("pedido não pode ser inserido diretamente (somente pela RPC)", async () => {
    await expect(
      asUser(ana, (c) =>
        c.query(
          "insert into public.purchase_orders (workspace_id, project_id, supplier_id, number, total_cents, created_by) values ($1, $2, $3, 999, 1, $4)",
          [W.workspace_id, W.project_id, supplierA, ana.id],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("outro workspace não vê pedidos nem cotações", async () => {
    const n = await asUser(intruso, async (c) => {
      const a = await c.query("select count(*)::int as n from public.purchase_orders where workspace_id = $1", [W.workspace_id]);
      const b = await c.query("select count(*)::int as n from public.v_quotation_totals where workspace_id = $1", [W.workspace_id]);
      return a.rows[0].n + b.rows[0].n;
    });
    expect(n).toBe(0);
  });

  describe("Recebimento e estoque (cenários 11 e 12)", () => {
    let cimentoItem: string;
    let areiaItem: string;
    let material: string;

    beforeAll(async () => {
      const { rows } = await pool.query(
        "select id, description, material_id from public.purchase_order_items where purchase_order_id = $1 order by description",
        [po],
      );
      areiaItem = rows.find((r) => r.description.startsWith("Areia")).id;
      const c = rows.find((r) => r.description.startsWith("Cimento"));
      cimentoItem = c.id;
      material = c.material_id;
    });

    async function receive(items: { po_item_id: string; quantity: number }[], divergence: string | null = null) {
      return asUser(ana, async (c) => {
        const { rows } = await c.query("select public.receive_purchase_order($1, $2::jsonb, null, $3, null) as id", [
          po,
          JSON.stringify(items),
          divergence,
        ]);
        return rows[0].id as string;
      });
    }

    async function stock() {
      const { rows } = await pool.query(
        "select balance::numeric as b from public.v_inventory where project_id = $1 and material_id = $2",
        [W.project_id, material],
      );
      return Number(rows[0]?.b ?? 0);
    }

    it("recebimento parcial atualiza estoque e status, sem gerar pagamento", async () => {
      await receive([{ po_item_id: cimentoItem, quantity: 6 }], "Faltaram 4 sacos");
      expect(await stock()).toBe(6);
      const p = await pool.query("select status from public.purchase_orders where id = $1", [po]);
      expect(p.rows[0].status).toBe("partially_received");
      const pay = await pool.query(
        "select count(*)::int as n from public.entry_payments ep join public.financial_entries e on e.id = ep.entry_id where e.purchase_order_id = $1",
        [po],
      );
      expect(pay.rows[0].n).toBe(0);
    });

    it("não permite receber mais do que foi pedido", async () => {
      await expect(receive([{ po_item_id: cimentoItem, quantity: 5 }])).rejects.toThrow(/receipt_exceeds_order/);
      expect(await stock()).toBe(6);
    });

    it("completar o recebimento fecha o pedido", async () => {
      await receive([
        { po_item_id: cimentoItem, quantity: 4 },
        { po_item_id: areiaItem, quantity: 2 },
      ]);
      expect(await stock()).toBe(10);
      const p = await pool.query("select status from public.purchase_orders where id = $1", [po]);
      expect(p.rows[0].status).toBe("received");
      await expect(receive([{ po_item_id: areiaItem, quantity: 1 }])).rejects.toThrow(/po_closed/);
    });

    it("consumo reduz o estoque e não deixa ficar negativo", async () => {
      const consume = (qty: number) =>
        asUser(ana, (c) =>
          c.query(
            "insert into public.inventory_movements (workspace_id, project_id, material_id, kind, quantity, created_by) values ($1, $2, $3, 'consumption', $4, $5)",
            [W.workspace_id, W.project_id, material, -qty, ana.id],
          ),
        );
      await consume(3);
      expect(await stock()).toBe(7);
      await expect(consume(8)).rejects.toThrow(/insufficient_stock/);
      expect(await stock()).toBe(7);
    });

    it("entrada de estoque do tipo recebimento só acontece pela RPC", async () => {
      await expect(
        asUser(ana, (c) =>
          c.query(
            "insert into public.inventory_movements (workspace_id, project_id, material_id, kind, quantity, created_by) values ($1, $2, $3, 'receipt', 100, $4)",
            [W.workspace_id, W.project_id, material, ana.id],
          ),
        ),
      ).rejects.toThrow(/row-level security|violates check/);
    });
  });
});

describe("Mão de obra: diárias pagas uma única vez", () => {
  let worker: string;
  let days: string[];

  beforeAll(async () => {
    const w = await pool.query("insert into public.workers (workspace_id, name, trade, daily_rate_cents) values ($1, 'João Pedreiro', 'Pedreiro', 25000) returning id", [
      W.workspace_id,
    ]);
    worker = w.rows[0].id;
    days = await asUser(ana, async (c) => {
      const ids: string[] = [];
      for (const d of ["2026-11-23", "2026-11-24", "2026-11-25"]) {
        const { rows } = await c.query(
          "insert into public.worker_attendance (workspace_id, project_id, worker_id, work_date, created_by) values ($1, $2, $3, $4, $5) returning id",
          [W.workspace_id, W.project_id, worker, d, ana.id],
        );
        ids.push(rows[0].id);
      }
      return ids;
    });
  });

  const pay = (ids: string[], amount = 75_000) =>
    asUser(ana, async (c) => {
      const { rows } = await c.query("select public.pay_worker_attendance($1, $2, $3, $4, true, '2026-11-28', 'pix', null, null) as id", [
        worker,
        W.project_id,
        ids,
        amount,
      ]);
      return rows[0].id as string;
    });

  let entry: string;

  it("paga as diárias e cria despesa de mão de obra", async () => {
    entry = await pay(days);
    const { rows } = await pool.query(
      "select e.amount_cents::bigint as a, c.slug, v.paid_cents::bigint as p from public.financial_entries e join public.finance_categories c on c.id = e.category_id join public.v_entries v on v.id = e.id where e.id = $1",
      [entry],
    );
    expect(Number(rows[0].a)).toBe(75_000);
    expect(Number(rows[0].p)).toBe(75_000);
    expect(rows[0].slug).toBe("mao-de-obra");
  });

  it("não paga a mesma diária duas vezes", async () => {
    await expect(pay([days[0]], 25_000)).rejects.toThrow(/attendance_already_paid/);
  });

  it("diária paga não pode ser apagada nem alterada", async () => {
    await expect(asUser(ana, (c) => c.query("delete from public.worker_attendance where id = $1", [days[1]]))).rejects.toThrow(
      /attendance_already_paid/,
    );
    await expect(
      asUser(ana, (c) => c.query("update public.worker_attendance set payment_entry_id = null where id = $1", [days[1]])),
    ).rejects.toThrow(/attendance_already_paid/);
  });

  it("estornar o pagamento libera as diárias para novo pagamento", async () => {
    await asUser(ana, (c) => c.query("update public.financial_entries set reversed_at = now(), reversal_reason = 'Valor errado' where id = $1", [entry]));
    const { rows } = await pool.query("select count(*)::int as n from public.worker_attendance where id = any($1) and payment_entry_id is null", [days]);
    expect(rows[0].n).toBe(3);
    const again = await pay(days, 70_000);
    expect(again).not.toBe(entry);
  });
});
