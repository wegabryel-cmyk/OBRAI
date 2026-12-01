import { expect, test } from "@playwright/test";
import { onboardTo, signUpAndConfirm, uniqueEmail } from "./helpers";

test("avisos: lembrete e preferências; WhatsApp aparece como em breve sem credenciais", async ({ page }) => {
  test.setTimeout(120_000);
  await signUpAndConfirm(page, "Dora Avisos", uniqueEmail("avisos"));
  await onboardTo(page, "Casa Avisos");
  await page.goto("/notificacoes");
  await expect(page.getByRole("heading", { name: "Avisos", exact: true })).toBeVisible();
  await expect(page.getByText("Nenhum aviso por enquanto")).toBeVisible();

  const next = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Lembrete", { exact: true }).fill("Ligar para o eletricista");
  await page.getByLabel("Data").fill(next);
  await page.getByLabel("Hora").fill("09:30");
  await page.getByLabel("Repetir").selectOption("weekly");
  await page.getByRole("button", { name: "Criar lembrete" }).click();
  await expect(page.getByText("Lembrete criado.")).toBeVisible();
  await expect(page.getByText(/09:30 · Toda semana/)).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancelar lembrete Ligar para o eletricista" }).click();
  await expect(page.getByText("Lembrete cancelado.")).toBeVisible();

  await page.goto("/mais/notificacoes");
  await page.getByLabel("Fuso horário").selectOption("America/Sao_Paulo");
  await page.getByLabel("Resumo semanal (segunda-feira)").uncheck();
  await page.getByRole("button", { name: "Salvar preferências" }).click();
  await expect(page.getByText("Preferências salvas.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Fuso horário")).toHaveValue("America/Sao_Paulo");
  await expect(page.getByLabel("Resumo semanal (segunda-feira)")).not.toBeChecked();

  await page.goto("/mais/whatsapp");
  await expect(page.getByRole("heading", { name: "Em breve" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gerar código" })).toHaveCount(0);
});
