import { Pool, type PoolClient } from "pg";
import { randomUUID } from "node:crypto";

/**
 * Conecta ao Postgres do Supabase local (supabase start) como superusuário
 * e executa trechos "como" um usuário autenticado, exatamente como o PostgREST faz:
 * SET ROLE authenticated + request.jwt.claims.
 */
export const pool = new Pool({
  connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  max: 4,
});

export type TestUser = { id: string; email: string };

export async function createUser(label: string): Promise<TestUser> {
  const id = randomUUID();
  const email = `${label}-${id.slice(0, 8)}@teste.obrai.local`;
  await pool.query(
    `insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
     values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, '', now(), $3, now(), now())`,
    [id, email, JSON.stringify({ full_name: label })],
  );
  return { id, email };
}

/** Executa fn dentro de uma transação como o usuário informado. Faz commit ao final. */
export async function asUser<T>(user: TestUser | null, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    if (user) {
      await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: user.id, role: "authenticated", email: user.email }),
      ]);
    } else {
      await c.query("set local role anon");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
    }
    const result = await fn(c);
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

export async function onboard(user: TestUser, overrides: Record<string, unknown> = {}) {
  return asUser(user, async (c) => {
    const { rows } = await c.query("select public.complete_onboarding($1::jsonb) as r", [
      JSON.stringify({
        full_name: "Pessoa Teste",
        project_name: "Casa Teste",
        project_type: "residential_construction",
        situation: "in_progress",
        budget_cents: 50_000_000,
        stage_mode: "default",
        ...overrides,
      }),
    ]);
    return rows[0].r as { workspace_id: string; project_id: string };
  });
}

/** Adiciona um membro diretamente (como superusuário), simulando convite aceito. */
export async function addMember(workspaceId: string, user: TestUser, role: string) {
  await pool.query(
    "insert into public.workspace_members (workspace_id, user_id, role) values ($1, $2, $3::public.member_role)",
    [workspaceId, user.id, role],
  );
}

export async function setPlan(workspaceId: string, plan: string, status = "active") {
  await pool.query("update public.subscriptions set plan_code = $2, status = $3::public.subscription_status where workspace_id = $1", [
    workspaceId,
    plan,
    status,
  ]);
}

export async function categoryId(workspaceId: string, slug = "materiais"): Promise<string> {
  const { rows } = await pool.query("select id from public.finance_categories where workspace_id = $1 and slug = $2", [
    workspaceId,
    slug,
  ]);
  return rows[0].id;
}
