import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { addMember, asUser, categoryId, createUser, onboard, pool, setPlan, type TestUser } from "./helpers";

/**
 * Testes de banco: isolamento multitenant (RLS), permissões por perfil,
 * limites de plano e regras financeiras. Requer `supabase start` + migrations aplicadas.
 */

let alice: TestUser; // proprietária do workspace A
let bob: TestUser; // proprietário do workspace B
let carla: TestUser; // colaboradora no workspace A
let davi: TestUser; // visualizador no workspace A
let A: { workspace_id: string; project_id: string };
let B: { workspace_id: string; project_id: string };

beforeAll(async () => {
  alice = await createUser("alice");
  bob = await createUser("bob");
  carla = await createUser("carla");
  davi = await createUser("davi");
  A = await onboard(alice);
  B = await onboard(bob, { project_name: "Obra do Bob" });
  await setPlan(A.workspace_id, "smart"); // permite mais membros
  await addMember(A.workspace_id, carla, "collaborator");
  await addMember(A.workspace_id, davi, "viewer");
});

afterAll(async () => {
  await pool.end();
});

async function expense(user: TestUser, ws: string, project: string, extra: Record<string, unknown> = {}) {
  return asUser(user, async (c) => {
    const { rows } = await c.query("select public.record_entry($1::jsonb) as ids", [
      JSON.stringify({
        workspace_id: ws,
        project_id: project,
        kind: "expense",
        description: "Cimento",
        amount_cents: 10_000,
        ...extra,
      }),
    ]);
    return rows[0].ids as string[];
  });
}

describe("Onboarding", () => {
  it("cria workspace, obra, etapas padrão, categorias, conta e assinatura Free", async () => {
    const r = await pool.query(
      `select
        (select count(*) from public.project_stages where project_id = $2)::int as stages,
        (select count(*) from public.finance_categories where workspace_id = $1)::int as cats,
        (select count(*) from public.finance_accounts where workspace_id = $1)::int as accts,
        (select plan_code from public.subscriptions where workspace_id = $1) as plan,
        (select status from public.projects where id = $2) as status,
        (select onboarding_completed_at is not null from public.profiles where id = $3) as done`,
      [B.workspace_id, B.project_id, bob.id],
    );
    expect(r.rows[0]).toEqual({ stages: 12, cats: 15, accts: 1, plan: "free", status: "in_progress", done: true });
  });

  it("exige autenticação", async () => {
    await expect(asUser(null, (c) => c.query("select public.complete_onboarding('{}'::jsonb)"))).rejects.toThrow();
  });
});

describe("Isolamento entre clientes (cenário 1)", () => {
  it("usuário A não vê workspace, obras, etapas nem lançamentos de B", async () => {
    await expense(bob, B.workspace_id, B.project_id);
    const r = await asUser(alice, async (c) => ({
      ws: (await c.query("select id from public.workspaces where id = $1", [B.workspace_id])).rowCount,
      pr: (await c.query("select id from public.projects where id = $1", [B.project_id])).rowCount,
      st: (await c.query("select id from public.project_stages where project_id = $1", [B.project_id])).rowCount,
      en: (await c.query("select id from public.financial_entries where workspace_id = $1", [B.workspace_id])).rowCount,
      vf: (await c.query("select * from public.v_project_finance where project_id = $1", [B.project_id])).rowCount,
      cat: (await c.query("select id from public.finance_categories where workspace_id = $1", [B.workspace_id])).rowCount,
      mem: (await c.query("select * from public.workspace_members where workspace_id = $1", [B.workspace_id])).rowCount,
      prof: (await c.query("select * from public.profiles where id = $1", [bob.id])).rowCount,
    }));
    expect(r).toEqual({ ws: 0, pr: 0, st: 0, en: 0, vf: 0, cat: 0, mem: 0, prof: 0 });
  });

  it("usuário A não consegue gravar no workspace de B, mesmo enviando o workspace_id", async () => {
    await expect(expense(alice, B.workspace_id, B.project_id)).rejects.toThrow(/row-level security/);
    await expect(
      asUser(alice, (c) =>
        c.query("insert into public.projects (workspace_id, name) values ($1, 'invasão')", [B.workspace_id]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("não permite vincular obra de B a um lançamento do workspace A (FK composta)", async () => {
    await expect(expense(alice, A.workspace_id, B.project_id)).rejects.toThrow();
  });

  it("não permite usar categoria de outro workspace", async () => {
    const catB = await categoryId(B.workspace_id);
    await expect(expense(alice, A.workspace_id, A.project_id, { category_id: catB })).rejects.toThrow(/foreign key/);
  });

  it("não permite mover uma obra para outro workspace", async () => {
    await expect(
      asUser(alice, (c) => c.query("update public.projects set workspace_id = $1 where id = $2", [B.workspace_id, A.project_id])),
    ).rejects.toThrow();
  });

  it("anônimo não lê nada", async () => {
    const n = await asUser(null, async (c) => (await c.query("select id from public.projects")).rowCount);
    expect(n).toBe(0);
  });

  it("A não consegue chamar revise_budget na obra de B", async () => {
    await expect(
      asUser(alice, (c) => c.query("select public.revise_budget($1, 1, 0, '[]'::jsonb, 'x')", [B.project_id])),
    ).rejects.toThrow(/forbidden/);
  });
});

describe("Permissões por perfil (cenário 2)", () => {
  it("colaborador registra despesa, mas não altera orçamento nem configurações", async () => {
    const ids = await expense(carla, A.workspace_id, A.project_id);
    expect(ids).toHaveLength(1);
    await expect(
      asUser(carla, (c) => c.query("select public.revise_budget($1, 1, 0, '[]'::jsonb, 'x')", [A.project_id])),
    ).rejects.toThrow(/forbidden/);
    const upd = await asUser(carla, async (c) =>
      (await c.query("update public.projects set name = 'hack' where id = $1", [A.project_id])).rowCount,
    );
    expect(upd).toBe(0);
    await expect(
      asUser(carla, (c) => c.query("insert into public.projects (workspace_id, name) values ($1, 'nova')", [A.workspace_id])),
    ).rejects.toThrow(/row-level security/);
  });

  it("colaborador não altera valor planejado de etapa, mas pode atualizar o progresso físico", async () => {
    const { rows } = await pool.query("select id from public.project_stages where project_id = $1 order by position limit 1", [
      A.project_id,
    ]);
    await expect(
      asUser(carla, (c) => c.query("update public.project_stages set planned_cents = 1 where id = $1", [rows[0].id])),
    ).rejects.toThrow(/forbidden_budget_change/);
    const n = await asUser(carla, async (c) =>
      (await c.query("update public.project_stages set physical_progress = 40 where id = $1", [rows[0].id])).rowCount,
    );
    expect(n).toBe(1);
  });

  it("visualizador só lê", async () => {
    const seen = await asUser(davi, async (c) => (await c.query("select id from public.projects where id = $1", [A.project_id])).rowCount);
    expect(seen).toBe(1);
    await expect(expense(davi, A.workspace_id, A.project_id)).rejects.toThrow(/row-level security/);
  });

  it("colaborador não vê auditoria nem convites; proprietária vê", async () => {
    const r = await asUser(carla, async (c) => (await c.query("select id from public.audit_logs where workspace_id = $1", [A.workspace_id])).rowCount);
    expect(r).toBe(0);
    const o = await asUser(alice, async (c) => (await c.query("select id from public.audit_logs where workspace_id = $1", [A.workspace_id])).rowCount);
    expect(o).toBeGreaterThan(0);
  });

  it("colaborador não revoga membros; usuário não se promove a superadministrador", async () => {
    await expect(
      asUser(carla, (c) => c.query("select public.revoke_workspace_member($1, $2)", [A.workspace_id, davi.id])),
    ).rejects.toThrow(/forbidden/);
    await asUser(carla, (c) => c.query("update public.profiles set is_platform_admin = true where id = $1", [carla.id]));
    const { rows } = await pool.query("select is_platform_admin from public.profiles where id = $1", [carla.id]);
    expect(rows[0].is_platform_admin).toBe(false);
  });

  it("módulo financeiro bloqueado esconde lançamentos", async () => {
    await pool.query("update public.workspace_members set blocked_modules = '{finance}' where workspace_id = $1 and user_id = $2", [
      A.workspace_id,
      davi.id,
    ]);
    const n = await asUser(davi, async (c) => (await c.query("select id from public.financial_entries")).rowCount);
    expect(n).toBe(0);
    await pool.query("update public.workspace_members set blocked_modules = '{}' where workspace_id = $1 and user_id = $2", [
      A.workspace_id,
      davi.id,
    ]);
  });

  it("acesso restrito por obra", async () => {
    await pool.query("update public.workspace_members set all_projects = false where workspace_id = $1 and user_id = $2", [
      A.workspace_id,
      davi.id,
    ]);
    const n = await asUser(davi, async (c) => (await c.query("select id from public.projects")).rowCount);
    expect(n).toBe(0);
    await pool.query("insert into public.member_project_access (workspace_id, project_id, user_id) values ($1, $2, $3)", [
      A.workspace_id,
      A.project_id,
      davi.id,
    ]);
    const m = await asUser(davi, async (c) => (await c.query("select id from public.projects")).rowCount);
    expect(m).toBe(1);
    await pool.query("update public.workspace_members set all_projects = true where workspace_id = $1 and user_id = $2", [
      A.workspace_id,
      davi.id,
    ]);
  });
});

describe("Revogação de acesso (cenário 21)", () => {
  it("membro revogado perde acesso imediatamente", async () => {
    const eva = await createUser("eva");
    await addMember(A.workspace_id, eva, "partner");
    const before = await asUser(eva, async (c) => (await c.query("select id from public.projects")).rowCount);
    expect(before).toBe(1);
    await asUser(alice, (c) => c.query("select public.revoke_workspace_member($1, $2)", [A.workspace_id, eva.id]));
    const after = await asUser(eva, async (c) => (await c.query("select id from public.projects")).rowCount);
    expect(after).toBe(0);
  });

  it("não é possível revogar o proprietário", async () => {
    await expect(
      asUser(alice, (c) => c.query("select public.revoke_workspace_member($1, $2)", [A.workspace_id, alice.id])),
    ).rejects.toThrow(/cannot_revoke_owner/);
  });
});

describe("Convites", () => {
  it("convite só pode ser aceito pelo e-mail convidado e uma única vez", async () => {
    const fabio = await createUser("fabio");
    const intruso = await createUser("intruso");
    const token = "token-secreto-de-teste-" + Date.now();
    await asUser(alice, (c) =>
      c.query(
        "insert into public.workspace_invites (workspace_id, email, role, token_hash, invited_by) values ($1, $2, 'collaborator', encode(extensions.digest($3, 'sha256'), 'hex'), $4)",
        [A.workspace_id, fabio.email, token, alice.id],
      ),
    );
    await expect(asUser(intruso, (c) => c.query("select public.accept_workspace_invite($1)", [token]))).rejects.toThrow(
      /invite_email_mismatch/,
    );
    const r = await asUser(fabio, async (c) => (await c.query("select public.accept_workspace_invite($1) as ws", [token])).rows[0].ws);
    expect(r).toBe(A.workspace_id);
    await expect(asUser(fabio, (c) => c.query("select public.accept_workspace_invite($1)", [token]))).rejects.toThrow(/invite_invalid/);
  });

  it("colaborador não cria convites", async () => {
    await expect(
      asUser(carla, (c) =>
        c.query(
          "insert into public.workspace_invites (workspace_id, email, role, token_hash, invited_by) values ($1, 'x@y.com', 'viewer', 'h', $2)",
          [A.workspace_id, carla.id],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("Limites de plano (cenário 3)", () => {
  it("plano Free não permite segunda obra ativa", async () => {
    await expect(
      asUser(bob, (c) => c.query("insert into public.projects (workspace_id, name) values ($1, 'Segunda obra')", [B.workspace_id])),
    ).rejects.toThrow(/plan_limit_active_projects/);
  });

  it("obra concluída/arquivada não conta no limite", async () => {
    const id = await asUser(bob, async (c) =>
      (await c.query("insert into public.projects (workspace_id, name, status) values ($1, 'Antiga', 'completed') returning id", [B.workspace_id]))
        .rows[0].id,
    );
    expect(id).toBeTruthy();
    // reativar estouraria o limite
    await expect(
      asUser(bob, (c) => c.query("update public.projects set status = 'in_progress' where id = $1", [id])),
    ).rejects.toThrow(/plan_limit_active_projects/);
  });

  it("inadimplência volta aos limites do Free sem apagar dados", async () => {
    const ws = A.workspace_id;
    await setPlan(ws, "smart", "unpaid");
    const lim = await pool.query("select private.workspace_limit($1, 'max_active_projects') as l", [ws]);
    expect(lim.rows[0].l).toBe(1);
    const projects = await pool.query("select count(*)::int as n from public.projects where workspace_id = $1", [ws]);
    expect(projects.rows[0].n).toBeGreaterThan(0);
    await setPlan(ws, "smart", "active");
  });

  it("limite de membros do Free", async () => {
    const g = await createUser("g");
    const h = await createUser("h");
    await addMember(B.workspace_id, g, "viewer"); // 2º membro (limite Free = 2)
    await expect(addMember(B.workspace_id, h, "viewer")).rejects.toThrow(/plan_limit_members/);
  });
});

describe("Regras financeiras", () => {
  it("parcelamento: soma das parcelas = total, resto em centavos na 1ª parcela, vencimentos mensais (cenário 8)", async () => {
    const ids = await expense(alice, A.workspace_id, A.project_id, {
      description: "Porcelanato",
      amount_cents: 100_000,
      installments: 3,
      due_date: "2027-01-10",
    });
    expect(ids).toHaveLength(3);
    const { rows } = await pool.query(
      "select amount_cents::int as a, due_date::text as d, installment_number as n from public.financial_entries where id = any($1) order by installment_number",
      [ids],
    );
    expect(rows.map((r) => r.a)).toEqual([33_334, 33_333, 33_333]);
    expect(rows.reduce((s, r) => s + r.a, 0)).toBe(100_000);
    expect(rows.map((r) => r.d)).toEqual(["2027-01-10", "2027-02-10", "2027-03-10"]);
  });

  it("pagamento parcial atualiza apenas o lançamento correspondente e bloqueia excesso (cenário 9)", async () => {
    const [id] = await expense(alice, A.workspace_id, A.project_id, { amount_cents: 50_000 });
    const [other] = await expense(alice, A.workspace_id, A.project_id, { amount_cents: 70_000 });
    await asUser(alice, (c) =>
      c.query("insert into public.entry_payments (workspace_id, entry_id, amount_cents, created_by) values ($1, $2, 20000, $3)", [
        A.workspace_id,
        id,
        alice.id,
      ]),
    );
    const v = await pool.query("select id, paid_cents::int as p, open_cents::int as o, status from public.v_entries where id = any($1)", [
      [id, other],
    ]);
    const byId = Object.fromEntries(v.rows.map((r) => [r.id, r]));
    expect(byId[id]).toMatchObject({ p: 20_000, o: 30_000, status: "partially_paid" });
    expect(byId[other]).toMatchObject({ p: 0, o: 70_000 });
    await expect(
      asUser(alice, (c) =>
        c.query("insert into public.entry_payments (workspace_id, entry_id, amount_cents, created_by) values ($1, $2, 30001, $3)", [
          A.workspace_id,
          id,
          alice.id,
        ]),
      ),
    ).rejects.toThrow(/payment_exceeds_entry/);
  });

  it("'já paguei' gera pagamento integral e status pago", async () => {
    const [id] = await expense(alice, A.workspace_id, A.project_id, { amount_cents: 12_345, paid: true });
    const v = await pool.query("select status, paid_cents::int as p from public.v_entries where id = $1", [id]);
    expect(v.rows[0]).toEqual({ status: "paid", p: 12_345 });
  });

  it("estorno preserva histórico e remove do comprometido (cenário 19)", async () => {
    const before = await pool.query("select committed_cents::bigint as c, paid_cents::bigint as p from public.v_project_finance where project_id = $1", [
      A.project_id,
    ]);
    const [id] = await expense(alice, A.workspace_id, A.project_id, { amount_cents: 9_999, paid: true });
    await expect(
      asUser(alice, (c) => c.query("update public.financial_entries set cancelled_at = now() where id = $1", [id])),
    ).rejects.toThrow(/cancel_requires_no_payments/);
    await asUser(alice, (c) =>
      c.query("update public.financial_entries set reversed_at = now(), reversal_reason = 'Devolução' where id = $1", [id]),
    );
    const after = await pool.query("select committed_cents::bigint as c, paid_cents::bigint as p from public.v_project_finance where project_id = $1", [
      A.project_id,
    ]);
    expect(after.rows[0]).toEqual(before.rows[0]);
    const kept = await pool.query(
      "select (select count(*)::int from public.financial_entries where id = $1) as e, (select count(*)::int from public.entry_payments where entry_id = $1 and reversed_at is not null) as p, (select status from public.v_entries where id = $1) as s",
      [id],
    );
    expect(kept.rows[0]).toEqual({ e: 1, p: 1, s: "reversed" });
    await expect(
      asUser(alice, (c) => c.query("update public.financial_entries set reversed_at = null, description = 'x' where id = $1", [id])),
    ).rejects.toThrow(/entry_closed/);
  });

  it("lançamentos não podem ser excluídos (somente cancelados/estornados)", async () => {
    const [id] = await expense(alice, A.workspace_id, A.project_id);
    const n = await asUser(alice, async (c) => (await c.query("delete from public.financial_entries where id = $1", [id])).rowCount);
    expect(n).toBe(0);
  });

  it("chave de idempotência impede lançamento duplicado (cenários 4 e 5)", async () => {
    await expense(alice, A.workspace_id, A.project_id, { idempotency_key: "wamid.TESTE123" });
    await expect(expense(alice, A.workspace_id, A.project_id, { idempotency_key: "wamid.TESTE123" })).rejects.toThrow(/duplicate key/);
  });

  it("um pedido de compra não gera duas despesas ativas (cenário 10)", async () => {
    const po = randomUUID();
    await pool.query(
      "insert into public.financial_entries (workspace_id, project_id, kind, description, amount_cents, purchase_order_id, created_by) values ($1, $2, 'expense', 'Pedido', 100, $3, $4)",
      [A.workspace_id, A.project_id, po, alice.id],
    );
    await expect(
      pool.query(
        "insert into public.financial_entries (workspace_id, project_id, kind, description, amount_cents, purchase_order_id, created_by) values ($1, $2, 'expense', 'Pedido', 100, $3, $4)",
        [A.workspace_id, A.project_id, po, alice.id],
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it("aportes e transferências não entram como despesa", async () => {
    const before = await pool.query("select committed_cents::bigint as c from public.v_project_finance where project_id = $1", [A.project_id]);
    await expense(alice, A.workspace_id, A.project_id, { kind: "contribution", description: "Aporte", amount_cents: 1_000_000, paid: true });
    const after = await pool.query(
      "select committed_cents::bigint as c, contributions_cents::bigint as a from public.v_project_finance where project_id = $1",
      [A.project_id],
    );
    expect(after.rows[0].c).toBe(before.rows[0].c);
    expect(Number(after.rows[0].a)).toBe(1_000_000);
  });

  it("detecção de possível duplicidade", async () => {
    await expense(alice, A.workspace_id, A.project_id, { amount_cents: 77_777, competence_date: "2026-11-20" });
    const r = await asUser(alice, async (c) =>
      (await c.query("select * from public.find_possible_duplicates($1, $2, 77777, '2026-11-22')", [A.workspace_id, A.project_id])).rowCount,
    );
    expect(r).toBeGreaterThan(0);
  });
});

describe("Orçamento", () => {
  it("revisão gera histórico versionado e transferência entre etapas mantém o total", async () => {
    const { rows: st } = await pool.query("select id from public.project_stages where project_id = $1 order by position limit 2", [
      A.project_id,
    ]);
    const v1 = await asUser(alice, async (c) =>
      (
        await c.query("select public.revise_budget($1, 50000000, 5000000, $2::jsonb, 'Orçamento inicial') as v", [
          A.project_id,
          JSON.stringify([
            { stage_id: st[0].id, planned_cents: 1_000_000 },
            { stage_id: st[1].id, planned_cents: 2_000_000 },
          ]),
        ])
      ).rows[0].v,
    );
    const v2 = await asUser(alice, async (c) =>
      (
        await c.query("select public.transfer_stage_budget($1, $2, $3, 300000, 'Ajuste') as v", [A.project_id, st[1].id, st[0].id])
      ).rows[0].v,
    );
    expect(v2).toBe(v1 + 1);
    const { rows } = await pool.query("select id, planned_cents::int as p from public.project_stages where id = any($1)", [[st[0].id, st[1].id]]);
    const m = Object.fromEntries(rows.map((r) => [r.id, r.p]));
    expect(m[st[0].id]).toBe(1_300_000);
    expect(m[st[1].id]).toBe(1_700_000);
    await expect(
      asUser(alice, (c) => c.query("select public.transfer_stage_budget($1, $2, $3, 999999999, 'x')", [A.project_id, st[1].id, st[0].id])),
    ).rejects.toThrow(/insufficient_stage_budget/);
  });
});

describe("Storage privado (cenário 14)", () => {
  it("não permite enviar arquivo para pasta de outro workspace", async () => {
    await expect(
      asUser(alice, (c) =>
        c.query("insert into storage.objects (bucket_id, name, owner_id) values ('workspace-files', $1, $2)", [
          `${B.workspace_id}/x/arquivo.jpg`,
          alice.id,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("não permite ler arquivos de outro workspace", async () => {
    await pool.query("insert into storage.objects (bucket_id, name) values ('workspace-files', $1)", [`${B.workspace_id}/_/segredo.pdf`]);
    const n = await asUser(alice, async (c) =>
      (await c.query("select id from storage.objects where name like $1", [`${B.workspace_id}/%`])).rowCount,
    );
    expect(n).toBe(0);
    const own = await asUser(bob, async (c) =>
      (await c.query("select id from storage.objects where name like $1", [`${B.workspace_id}/%`])).rowCount,
    );
    expect(own).toBe(1);
  });
});
