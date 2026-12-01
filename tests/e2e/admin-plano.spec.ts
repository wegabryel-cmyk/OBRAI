import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { onboardTo, signUpAndConfirm, uniqueEmail } from "./helpers";

const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres", max: 1 });
test.afterAll(async () => pool.end());

test("plano mostra contratação em breve; painel superadmin só para superadmin", async ({ page }) => {
  test.setTimeout(120_000);
  const email = uniqueEmail("admin");
  await signUpAndConfirm(page, "Ester Admin", email);
  await onboardTo(page, "Obra Admin");

  await page.goto("/mais/plano");
  await expect(page.getByText("Contratação online: em breve. Valores provisórios.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ir para o pagamento" })).toHaveCount(0);

  await page.goto("/admin");
  await expect(page.getByText(/não encontrada/i).first()).toBeVisible();
  await expect(page.getByText("Receita recorrente mensal (MRR)")).toHaveCount(0);

  await pool.query("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [email]);
  await page.goto("/admin");
  await expect(page.getByText("Receita recorrente mensal (MRR)")).toBeVisible();
  await expect(page.getByText("Pagamentos (Asaas)")).toBeVisible();

  await page.goto("/admin/cupons");
  await page.getByLabel("Código").fill(`E2E${Date.now() % 100000}`);
  await page.getByLabel("Desconto", { exact: true }).fill("15");
  await page.getByLabel("Justificativa").fill("Cupom de teste automatizado");
  await page.getByRole("button", { name: "Salvar cupom" }).click();
  await expect(page.getByText("Cupom salvo.")).toBeVisible();
});
