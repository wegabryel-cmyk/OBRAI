import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { runTool, type ToolContext } from "@/domains/assistant/tools";
import { addMember, onboard, pool, setPlan } from "./helpers";

/**
 * Ferramentas do assistente executadas como um usuário real (cliente Supabase autenticado, RLS aplicado).
 * Usa o Supabase local. As chaves vêm do ambiente ou de `supabase status -o env` (nunca fixadas no código).
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const local = localKeys();
const ANON = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? local.PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY ?? local.SECRET_KEY;

function localKeys(): Record<string, string> {
  if (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY) return {};
  const out = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return Object.fromEntries(
    out.split("\n").filter((l) => l.includes("=")).map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")];
    }),
  );
}

async function signedClient(label: string) {
  const admin = createClient(URL, SECRET, { auth: { persistSession: false } });
  const email = `${label}-${randomUUID().slice(0, 8)}@teste.obrai.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "Senha1234", email_confirm: true, user_metadata: { full_name: label } });
  if (error) throw error;
  const client = createClient(URL, ANON, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: "Senha1234" });
  return { client, user: { id: data.user.id, email } };
}

let owner: Awaited<ReturnType<typeof signedClient>>;
let viewer: Awaited<ReturnType<typeof signedClient>>;
let W: { workspace_id: string; project_id: string };
let other: { workspace_id: string; project_id: string };

const ctxFor = (s: SupabaseClient, userId: string, role: ToolContext["role"]): ToolContext => ({
  supabase: s as unknown as ToolContext["supabase"],
  workspaceId: W.workspace_id,
  userId,
  role,
  channel: "web",
  today: "2026-12-01",
  created: [],
});

beforeAll(async () => {
  owner = await signedClient("dono-tools");
  viewer = await signedClient("vis-tools");
  W = await onboard(owner.user, { project_name: "Casa do Lago" });
  await setPlan(W.workspace_id, "smart");
  await addMember(W.workspace_id, viewer.user, "viewer");
  const stranger = await signedClient("outro-tools");
  other = await onboard(stranger.user, { project_name: "Obra alheia" });
});

afterAll(async () => {
  await pool.end();
});

describe("Ferramentas do assistente (seção 23)", () => {
  it("lista só as obras acessíveis", async () => {
    const r = await runTool("list_accessible_projects", {}, ctxFor(owner.client, owner.user.id, "owner"));
    expect(r.ok).toBe(true);
    expect((r.result as { nome: string }[]).map((p) => p.nome)).toEqual(["Casa do Lago"]);
  });

  it("prepare_expense cria ação pendente e NÃO grava a despesa", async () => {
    const ctx = ctxFor(owner.client, owner.user.id, "owner");
    const r = await runTool("prepare_expense", { project_id: W.project_id, description: "30 sacos de cimento + frete", amount_cents: 130_000, competence_date: "2026-12-01", paid: true, payment_method: "pix" }, ctx);
    expect(r.ok).toBe(true);
    expect(ctx.created).toHaveLength(1);
    const e = await pool.query("select count(*)::int as n from public.financial_entries where project_id = $1 and description like '30 sacos%'", [W.project_id]);
    expect(e.rows[0].n).toBe(0);
    const a = await pool.query("select status, summary from public.ai_pending_actions where id = $1", [ctx.created[0]]);
    expect(a.rows[0].status).toBe("pending");
    expect(a.rows[0].summary).toMatch(/R\$\s1\.300,00/);
  });

  it("valida parâmetros e não acessa obra de outro workspace", async () => {
    const ctx = ctxFor(owner.client, owner.user.id, "owner");
    const bad = await runTool("prepare_expense", { project_id: W.project_id, description: "x", amount_cents: 12.5 }, ctx);
    expect(bad.ok).toBe(false);
    const foreign = await runTool("get_project_summary", { project_id: other.project_id }, ctx);
    expect(foreign).toEqual({ ok: false, result: { erro: "Obra não encontrada ou sem acesso." } });
    const unknown = await runTool("execute_sql", { sql: "drop table x" }, ctx);
    expect(unknown.ok).toBe(false);
  });

  it("visualizador não prepara despesas", async () => {
    const r = await runTool("prepare_expense", { project_id: W.project_id, description: "Tijolo", amount_cents: 1000, competence_date: "2026-12-01", paid: true }, ctxFor(viewer.client, viewer.user.id, "viewer"));
    expect(r.ok).toBe(false);
  });

  it("não inventa preços: sem histórico, avisa", async () => {
    const r = await runTool("get_supplier_price_history", { item: "porcelanato" }, ctxFor(owner.client, owner.user.id, "owner"));
    expect(r.result).toMatchObject({ aviso: expect.stringContaining("Não há registros") });
  });
});
