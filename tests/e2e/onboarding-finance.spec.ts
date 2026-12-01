import { expect, test } from "@playwright/test";
import { signUpAndConfirm, uniqueEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

test("cadastro → confirmação → onboarding → primeira despesa → pagamento parcial", async ({ page }) => {
  const email = uniqueEmail("e2e");
  await signUpAndConfirm(page, "Joana Teste", email);

  // Onboarding
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByLabel("Seu nome")).toHaveValue("Joana Teste");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /Reforma residencial/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /já está em andamento/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nome da obra").fill("Reforma do apê");
  await page.getByLabel(/Orçamento disponível/).fill("100.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /Registrar meu primeiro gasto/ }).click();
  await page.getByRole("button", { name: "Concluir" }).click();

  // Primeira despesa (vai pagar depois)
  await expect(page).toHaveURL(/\/financeiro\/novo/);
  await page.getByLabel("Descrição").fill("Porcelanato sala");
  await page.getByLabel("Valor total").fill("1.500,00");
  await page.getByRole("radio", { name: "Vou pagar depois" }).click();
  await page.getByLabel("Vencimento").fill("2099-01-10");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/financeiro\?obra=/);
  await page.getByRole("link", { name: /Porcelanato sala/ }).click();

  // Pagamento parcial
  await page.getByLabel("Valor", { exact: true }).fill("500,00");
  await page.getByRole("button", { name: "Confirmar pagamento" }).click();
  await expect(page.getByText(/Paga em parte/)).toBeVisible();
  await expect(page.getByText(/Em aberto R\$\s1\.000,00/)).toBeVisible();

  // Painel com dados reais
  await page.goto("/inicio");
  await expect(page.getByText("Olá, Joana")).toBeVisible();
  const stat = (name: string) => page.getByRole("group", { name, exact: true });
  await expect(stat("Total pago")).toContainText(/R\$\s500,00/);
  await expect(stat("Comprometido")).toContainText(/R\$\s1\.500,00/);
  await expect(stat("Contas a pagar")).toContainText(/R\$\s1\.000,00/);
  await expect(stat("Saldo do orçamento")).toContainText(/R\$\s98\.500,00/);
  await expect(stat("Execução financeira")).toContainText("0%");
});

test("rotas protegidas redirecionam para o login", async ({ page }) => {
  await page.goto("/financeiro");
  await expect(page).toHaveURL(/\/entrar\?next=%2Ffinanceiro/);
});

test("usuário não acessa obra de outro cliente pela URL (IDOR)", async ({ browser }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pa = await a.newPage();
  const pb = await b.newPage();
  for (const [p, who] of [[pa, "Ana"], [pb, "Beto"]] as const) {
    await signUpAndConfirm(p, who, uniqueEmail(who.toLowerCase()));
    await p.getByRole("button", { name: "Continuar" }).click();
    await p.getByRole("radio", { name: /Construção residencial/ }).click();
    await p.getByRole("button", { name: "Continuar" }).click();
    await p.getByRole("radio", { name: /Estou planejando/ }).click();
    await p.getByRole("button", { name: "Continuar" }).click();
    await p.getByLabel("Nome da obra").fill(`Casa ${who}`);
    await p.getByRole("button", { name: "Continuar" }).click();
    await p.getByRole("radio", { name: /Ir para o painel/ }).click();
    await p.getByRole("button", { name: "Concluir" }).click();
    await expect(p).toHaveURL(/\/inicio/);
  }
  await pb.goto("/obras");
  await pb.getByRole("link", { name: /Casa Beto/ }).click();
  await pb.waitForURL(/\/obras\/[0-9a-f-]{36}$/);
  await expect(pb.getByRole("heading", { name: "Casa Beto" })).toBeVisible();
  const url = pb.url();
  // Com streaming (loading.tsx) o status HTTP já foi enviado como 200; o importante é que nenhum dado vaze.
  await pa.goto(url);
  await expect(pa.getByText("Página não encontrada")).toBeVisible();
  await expect(pa.getByText("Casa Beto")).toHaveCount(0);
  await a.close();
  await b.close();
});
