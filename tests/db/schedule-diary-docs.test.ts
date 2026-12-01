import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { addMember, asUser, createUser, onboard, pool, setPlan, type TestUser } from "./helpers";

/** Fase 4: cronograma (linha de base, dependências sem ciclo), diário (rascunho/publicação) e documentos (Storage + limites). */

let dono: TestUser;
let eng: TestUser; // engenheiro: pode contribuir com cronograma/diário/documentos
let vis: TestUser; // visualizador
let fora: TestUser;
let W: { workspace_id: string; project_id: string };

beforeAll(async () => {
  dono = await createUser("dono");
  eng = await createUser("eng");
  vis = await createUser("vis");
  fora = await createUser("fora");
  W = await onboard(dono);
  await onboard(fora, { project_name: "Outra" });
  await setPlan(W.workspace_id, "smart");
  await addMember(W.workspace_id, eng, "engineer");
  await addMember(W.workspace_id, vis, "viewer");
});

afterAll(async () => {
  await pool.end();
});

async function task(user: TestUser, name: string, start: string, due: string) {
  return asUser(user, async (c) => {
    const { rows } = await c.query(
      "insert into public.project_tasks (workspace_id, project_id, name, start_date, due_date, created_by) values ($1, $2, $3, $4, $5, $6) returning id",
      [W.workspace_id, W.project_id, name, start, due, user.id],
    );
    return rows[0].id as string;
  });
}

describe("Cronograma", () => {
  let fundacao: string;
  let paredes: string;
  let telhado: string;

  it("engenheiro cria tarefas; visualizador e outro workspace não", async () => {
    fundacao = await task(eng, "Fundação", "2026-01-05", "2026-01-30");
    paredes = await task(dono, "Paredes", "2026-02-01", "2026-03-15");
    telhado = await task(dono, "Telhado", "2026-03-16", "2026-04-10");
    await expect(task(vis, "X", "2026-01-01", "2026-01-02")).rejects.toThrow(/row-level security/);
    await expect(task(fora, "X", "2026-01-01", "2026-01-02")).rejects.toThrow(/row-level security/);
  });

  it("guarda a linha de base e mede o desvio em dias", async () => {
    await asUser(dono, (c) => c.query("update public.project_tasks set due_date = '2026-02-09' where id = $1", [fundacao]));
    const { rows } = await pool.query("select baseline_due::text, slip_days, is_overdue from public.v_project_tasks where id = $1", [fundacao]);
    expect(rows[0]).toMatchObject({ baseline_due: "2026-01-30", slip_days: 10, is_overdue: true });
  });

  it("dependências: contam como pendentes e não formam ciclo", async () => {
    const dep = (t: string, d: string) =>
      asUser(dono, (c) => c.query("insert into public.task_dependencies (workspace_id, project_id, task_id, depends_on_id) values ($1, $2, $3, $4)", [W.workspace_id, W.project_id, t, d]));
    await dep(paredes, fundacao);
    await dep(telhado, paredes);
    await expect(dep(fundacao, telhado)).rejects.toThrow(/dependency_cycle/);
    const { rows } = await pool.query("select pending_dependencies from public.v_project_tasks where id = $1", [paredes]);
    expect(rows[0].pending_dependencies).toBe(1);
  });

  it("concluir define 100% e redefinir linha de base exige gestor e motivo", async () => {
    await asUser(eng, (c) => c.query("update public.project_tasks set status = 'done' where id = $1", [fundacao]));
    const t = await pool.query("select progress, completed_at is not null as done from public.project_tasks where id = $1", [fundacao]);
    expect(t.rows[0]).toEqual({ progress: 100, done: true });
    await expect(asUser(eng, (c) => c.query("select public.reset_schedule_baseline($1, 'Atraso de chuva')", [W.project_id]))).rejects.toThrow(/forbidden/);
    await expect(asUser(dono, (c) => c.query("select public.reset_schedule_baseline($1, '')", [W.project_id]))).rejects.toThrow(/reason_required/);
    await asUser(dono, (c) => c.query("select public.reset_schedule_baseline($1, 'Atraso de chuva')", [W.project_id]));
    const { rows } = await pool.query("select slip_days from public.v_project_tasks where id = $1", [fundacao]);
    expect(rows[0].slip_days).toBe(0);
  });
});

describe("Diário de obra", () => {
  it("rascunho só é visto pelo autor (e gestores) até ser publicado", async () => {
    const id = await asUser(eng, async (c) => {
      const { rows } = await c.query(
        "insert into public.diary_entries (workspace_id, project_id, entry_date, activities, status, source, created_by) values ($1, $2, '2026-11-20', 'Concretagem da laje', 'draft', 'whatsapp', $3) returning id",
        [W.workspace_id, W.project_id, eng.id],
      );
      return rows[0].id as string;
    });
    const visible = async (u: TestUser) => asUser(u, async (c) => (await c.query("select 1 from public.diary_entries where id = $1", [id])).rowCount);
    expect(await visible(vis)).toBe(0);
    expect(await visible(dono)).toBe(1);
    await asUser(eng, (c) => c.query("update public.diary_entries set status = 'published' where id = $1", [id]));
    expect(await visible(vis)).toBe(1);
    const { rows } = await pool.query("select published_at is not null as p from public.diary_entries where id = $1", [id]);
    expect(rows[0].p).toBe(true);
    await expect(asUser(eng, (c) => c.query("update public.diary_entries set status = 'draft' where id = $1", [id]))).rejects.toThrow(/diary_already_published/);
  });
});

describe("Documentos e armazenamento", () => {
  async function putObject(ws: string, size: number, owner: string) {
    const name = `${ws}/${W.project_id}/documents/${randomUUID()}.pdf`;
    await pool.query(
      "insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ('workspace-files', $1, $2::uuid, $2::text, $3)",
      [name, owner, JSON.stringify({ size, mimetype: "application/pdf" })],
    );
    return name;
  }

  it("registra documento com tamanho e tipo vindos do Storage", async () => {
    const path = await putObject(W.workspace_id, 12345, dono.id);
    const id = await asUser(dono, async (c) => {
      const { rows } = await c.query(
        "insert into public.documents (workspace_id, project_id, category, name, path, mime_type, size_bytes, uploaded_by) values ($1, $2, 'contract', 'Contrato', $3, 'text/plain', 1, $4) returning id",
        [W.workspace_id, W.project_id, path, dono.id],
      );
      return rows[0].id as string;
    });
    const { rows } = await pool.query("select size_bytes::int, mime_type from public.documents where id = $1", [id]);
    expect(rows[0]).toEqual({ size_bytes: 12345, mime_type: "application/pdf" });
  });

  it("não aceita caminho de outro workspace nem arquivo inexistente", async () => {
    const otherWs = (await pool.query("select workspace_id from public.workspace_members where user_id = $1", [fora.id])).rows[0].workspace_id;
    const foreign = await putObject(otherWs, 10, fora.id);
    await expect(
      asUser(dono, (c) =>
        c.query("insert into public.documents (workspace_id, project_id, name, path, mime_type, size_bytes, uploaded_by) values ($1, $2, 'x', $3, 'a', 1, $4)", [W.workspace_id, W.project_id, foreign, dono.id]),
      ),
    ).rejects.toThrow(/check constraint|row-level security/);
    await expect(
      asUser(dono, (c) =>
        c.query("insert into public.documents (workspace_id, project_id, name, path, mime_type, size_bytes, uploaded_by) values ($1, $2, 'x', $3, 'a', 1, $4)", [
          W.workspace_id,
          W.project_id,
          `${W.workspace_id}/_/documents/${randomUUID()}.pdf`,
          dono.id,
        ]),
      ),
    ).rejects.toThrow(/file_not_found/);
  });

  it("bloqueia upload no Storage quando o limite do plano é atingido (cenário 14)", async () => {
    await setPlan(W.workspace_id, "free"); // 200 MB
    await putObject(W.workspace_id, 201 * 1024 * 1024, dono.id);
    await expect(
      asUser(dono, (c) =>
        c.query("insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ('workspace-files', $1, $2::uuid, $2::text, '{\"size\": 10}')", [
          `${W.workspace_id}/_/documents/${randomUUID()}.pdf`,
          dono.id,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
    const usage = await asUser(dono, async (c) => (await c.query("select * from public.workspace_storage_usage($1)", [W.workspace_id])).rows[0]);
    expect(Number(usage.limit_bytes)).toBe(200 * 1024 * 1024);
    expect(Number(usage.used_bytes)).toBeGreaterThan(200 * 1024 * 1024);
    await setPlan(W.workspace_id, "smart");
  });
});
