import { test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { onboardTo, uniqueEmail } from "../e2e/helpers";
import { adminClient } from "../db/supabase-clients";

/** Gera capturas de tela das telas principais com dados de exemplo (não faz parte da suíte de testes). */
const OUT = process.env.PREVIEW_OUT ?? "/tmp/preview";
const pool = new Pool({ connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres", max: 1 });
test.afterAll(async () => pool.end());

async function asUser(uid: string, sql: string, params: unknown[]) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: "authenticated" })]);
    const r = await c.query(sql, params);
    await c.query("commit");
    return r;
  } finally {
    c.release();
  }
}

const shot = async (page: Page, name: string) => { await page.waitForLoadState("networkidle"); await page.locator(".animate-pulse").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => undefined); await page.screenshot({ path: `${OUT}/${test.info().project.name}-${name}.png`, fullPage: true }); };

test("preview", async ({ page }) => {
  test.setTimeout(180_000);
  const email = uniqueEmail("preview");
  await page.goto("/");
  await shot(page, "01-site-inicio");
  await page.goto("/planos");
  await shot(page, "02-site-planos");

  const { error } = await adminClient().auth.admin.createUser({ email, password: "Senha1234", email_confirm: true, user_metadata: { full_name: "Barbosa Exemplo" } });
  if (error) throw error;
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("Senha1234");
  await page.getByRole("button", { name: /Entrar/ }).click();
  const projectId = await onboardTo(page, "Casa da Serra");
  const { rows } = await pool.query("select u.id, p.workspace_id from auth.users u join public.projects p on p.id = $2 where u.email = $1", [email, projectId]);
  const { id: uid, workspace_id: ws } = rows[0];
  const today = new Date();
  const d = (n: number) => new Date(today.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const entries = [
    { description: "Cimento CP-II (30 sacos)", amount_cents: 135_000, paid: true, competence_date: d(-12), payment_method: "pix" },
    { description: "Areia média (6 m³)", amount_cents: 72_000, paid: true, competence_date: d(-9), payment_method: "pix" },
    { description: "Pedreiro – semana 1", amount_cents: 180_000, paid: true, competence_date: d(-7), payment_method: "pix" },
    { description: "Ferragem e vergalhões", amount_cents: 248_000, paid: false, competence_date: d(-2), due_date: d(2) },
    { description: "Telhas cerâmicas", amount_cents: 390_000, paid: false, competence_date: d(-1), due_date: d(10) },
    { description: "Eletricista – entrada", amount_cents: 60_000, paid: false, competence_date: d(-20), due_date: d(-3) },
  ];
  for (const e of entries) {
    await asUser(uid, "select public.record_entry($1::jsonb)", [JSON.stringify({ workspace_id: ws, project_id: projectId, kind: "expense", ...e })]);
  }
  await asUser(uid, "insert into public.project_tasks (workspace_id, project_id, name, start_date, due_date, created_by, status, progress) values ($1,$2,'Fundação',$3,$4,$5,'done',100),($1,$2,'Alvenaria',$4,$6,$5,'in_progress',40),($1,$2,'Laje',$6,$7,$5,'not_started',0)", [ws, projectId, d(-30), d(-10), uid, d(15), d(35)]);
  await pool.query("select public.generate_notifications()");

  await page.goto("/inicio");
  await shot(page, "03-painel");
  await page.goto(`/obras/${projectId}`);
  await shot(page, "04-obra");
  await page.goto("/financeiro");
  await shot(page, "05-financeiro");
  await page.goto(`/obras/${projectId}/compras`);
  await shot(page, "06-compras");
  await page.goto(`/obras/${projectId}/cronograma?view=gantt`);
  await shot(page, "07-cronograma");
  await page.goto("/notificacoes");
  await shot(page, "08-avisos");
  await page.goto("/assistente");
  await shot(page, "09-assistente");
  await page.goto("/mais");
  await shot(page, "10-mais");
});
