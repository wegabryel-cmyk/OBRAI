import { expect, test, type Page } from "@playwright/test";
import { signUpAndConfirm, uniqueEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

async function onboardTo(page: Page, projectName: string) {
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

test("compras → cotações → pedido → recebimento → estoque → financeiro; diárias; cronograma; diário", async ({ page }) => {
  test.setTimeout(180_000);
  await signUpAndConfirm(page, "Carlos Obra", uniqueEmail("mod"));
  const id = await onboardTo(page, "Casa da Serra");

  // ---------------- Lista de compras
  await page.goto(`/obras/${id}/compras`);
  await page.getByLabel("Material", { exact: true }).fill("Cimento CP-II");
  await page.getByLabel("Quantidade", { exact: true }).fill("10");
  await page.getByLabel("Unidade", { exact: true }).fill("sc");
  await page.getByRole("button", { name: "Adicionar à lista" }).click();
  await expect(page.getByText("Item adicionado à lista de compras.")).toBeVisible();
  await expect(page.getByLabel("Material", { exact: true })).toHaveValue("");
  await page.getByLabel("Material", { exact: true }).fill("Areia média");
  await page.getByLabel("Quantidade", { exact: true }).fill("2");
  await page.getByLabel("Unidade", { exact: true }).fill("m³");
  await page.getByRole("button", { name: "Adicionar à lista" }).click();
  await expect(page.getByText("Areia média").first()).toBeVisible();

  // ---------------- Duas cotações
  async function quote(supplier: string, cimento: string, areia: string, freight = "") {
    const details = page.locator("details", { hasText: "Registrar cotação de um fornecedor" });
    if (!(await details.getAttribute("open").then((v) => v !== null))) await details.locator("summary").click();
    await page.getByLabel("Fornecedor").fill(supplier);
    await page.getByLabel(/^Cimento CP-II/).fill(cimento);
    await page.getByLabel(/^Areia média/).fill(areia);
    await page.getByLabel("Frete (R$)").fill(freight);
    await page.getByRole("button", { name: "Salvar cotação" }).click();
    await expect(page.getByText("Cotação registrada.")).toBeVisible();
    await expect(page.getByLabel("Fornecedor")).toHaveValue("");
    await expect(page.getByText("Cotação registrada.")).toBeHidden({ timeout: 10_000 });
  }
  await quote("Depósito Alfa", "38,90", "120,00", "50,00");
  await quote("Depósito Beta", "35,00", "110,00");
  const beta = page.locator("div.space-y-3.rounded-lg.border", { hasText: "Depósito Beta" }).filter({ hasText: "Menor total" });
  await expect(beta).toBeVisible();
  await expect(beta).toContainText("R$ 570,00");

  // ---------------- Pedido (gera uma conta a pagar)
  await beta.getByText("Aprovar e gerar pedido").click();
  await beta.getByRole("button", { name: "Gerar pedido" }).click();
  await expect(page.getByText(/Pedido criado e conta a pagar registrada/)).toBeVisible();
  await expect(page).toHaveURL(/\/compras\/pedidos\//);
  await expect(page.getByRole("heading", { name: "Pedido #1" }).first()).toBeVisible();
  await expect(page.getByText(/Pedido #1 — Depósito Beta/)).toBeVisible();

  // ---------------- Recebimento parcial → estoque
  await page.getByLabel(/^Cimento CP-II/).fill("6");
  await page.getByLabel("Divergência").fill("Faltaram 4 sacos");
  await page.getByRole("button", { name: "Confirmar recebimento" }).click();
  await expect(page.getByText(/Recebimento registrado/)).toBeVisible();
  await expect(page.getByText("Entregue em parte").first()).toBeVisible();
  await page.goto(`/obras/${id}/estoque`);
  await expect(page.getByRole("cell", { name: "6 sc" }).last()).toBeVisible();

  // Consumo maior que o saldo é recusado
  await page.getByLabel("Material", { exact: true }).selectOption({ label: "Cimento CP-II (saldo 6 sc)" });
  await page.getByLabel("Quantidade", { exact: true }).fill("8");
  await page.getByRole("button", { name: "Registrar movimentação" }).click();
  await expect(page.getByText("Não há estoque suficiente deste material na obra.")).toBeVisible();

  // ---------------- Financeiro: uma única despesa do pedido
  await page.goto(`/financeiro?obra=${id}`);
  await expect(page.getByRole("link", { name: /Pedido #1 — Depósito Beta/ })).toHaveCount(1);

  // ---------------- Mão de obra e diárias
  await page.goto("/mao-de-obra");
  await page.getByLabel("Nome", { exact: true }).fill("João Pedreiro");
  await page.getByLabel("Função").fill("Pedreiro");
  await page.getByLabel("Valor da diária (R$)").fill("250,00");
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText("Trabalhador cadastrado.")).toBeVisible();
  await page.goto(`/obras/${id}/equipe`);
  const cell = page.getByRole("button", { name: /^João Pedreiro, .*sem registro.*Toque para mudar/ }).last();
  await cell.click();
  await expect(page.getByRole("button", { name: /^João Pedreiro, .*: presente\./ }).last()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByText(/1 diária\(s\)/)).toBeVisible();
  await page.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(page.getByText("Pagamento registrado no financeiro.")).toBeVisible();
  await expect(page.getByRole("button", { name: /João Pedreiro, .*presente \(paga\)/ })).toBeDisabled();
  await expect(page.getByText("Nenhuma diária pendente.")).toBeVisible();

  // ---------------- Cronograma
  await page.goto(`/obras/${id}/cronograma`);
  await page.getByLabel("Tarefa", { exact: true }).fill("Fundação");
  await page.locator("#t-start").fill("2026-01-05");
  await page.locator("#t-due").fill("2026-01-30");
  await page.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.getByText("Tarefa criada.")).toBeVisible();
  await expect(page.getByText("Atrasada").first()).toBeVisible();
  await page.getByRole("link", { name: "Quadro" }).click();
  await expect(page.getByRole("region", { name: "Não iniciada" })).toContainText("Fundação");
  await page.getByRole("link", { name: "Linha do tempo" }).click();
  await expect(page.getByRole("img", { name: /Fundação/ })).toBeVisible();

  // ---------------- Diário
  await page.goto(`/obras/${id}/diario`);
  await page.getByLabel("Atividades realizadas").fill("Escavação das sapatas");
  await page.getByRole("button", { name: "Publicar no diário" }).click();
  await expect(page.getByText("Registro publicado no diário.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Linha do tempo do diário" })).toContainText("Escavação das sapatas");

  // ---------------- Documentos e relatório
  await page.goto(`/obras/${id}/documentos`);
  await expect(page.getByText("Nenhum documento")).toBeVisible();
  await page.goto(`/obras/${id}/relatorio`);
  await expect(page.getByRole("heading", { name: "Casa da Serra" })).toBeVisible();
  await expect(page.getByText(/Pedido #1 — Depósito Beta/)).toBeVisible();
});
