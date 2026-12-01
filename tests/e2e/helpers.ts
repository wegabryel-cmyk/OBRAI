import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** Busca o link de confirmação no Mailpit (servidor de e-mail local do Supabase). */
export async function confirmationLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    const id = data.messages?.[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { HTML: string };
      const m = msg.HTML.match(/href="([^"]+auth\/confirm[^"]+)"/);
      if (m) return m[1]!.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`e-mail de confirmação não encontrado para ${email}`);
}

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@teste.obrai.local`;
}

export async function signUpAndConfirm(page: Page, name: string, email: string, password = "Senha1234") {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta grátis" }).click();
  await page.getByText("Confirme seu e-mail").waitFor();
  const link = await confirmationLink(email);
  await page.goto(link);
}

/** Conclui o onboarding e abre a obra criada; devolve o id da obra. */
export async function onboardTo(page: Page, projectName: string) {
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /Construção residencial/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /já está em andamento/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nome da obra").fill(projectName);
  await page.getByLabel(/Orçamento disponível/).fill("300.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /Ir para o painel/ }).click();
  await page.getByRole("button", { name: "Concluir" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  await page.goto("/obras");
  await page.getByRole("link", { name: new RegExp(projectName) }).first().click();
  await expect(page).toHaveURL(/\/obras\/[0-9a-f-]{36}$/);
  return page.url().split("/obras/")[1]!;
}
