import { expect, test } from "@playwright/test";

test("site público: início, planos do banco, ajuda, SEO", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Construir já dá trabalho demais. Organizar sua obra não precisa dar.");
  await expect(page.getByText("Exemplo ilustrativo. Valores fictícios.").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Começar gratuitamente/ }).first()).toHaveAttribute("href", "/cadastro");

  await page.goto("/planos");
  await expect(page.getByRole("heading", { name: "Inteligente" })).toBeVisible();
  await expect(page.getByText("R$ 59,90").first()).toBeVisible();

  await page.goto("/ajuda");
  await page.getByText("Errei um lançamento. Posso apagar?").click();
  await expect(page.getByText(/você cancela; se já tiveram pagamento, você estorna/)).toBeVisible();

  for (const path of ["/funcionalidades", "/sobre", "/contato", "/termos", "/privacidade"]) {
    const r = await page.goto(path);
    expect(r?.status(), path).toBe(200);
  }

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Sitemap:");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/planos");
  const og = await request.get("/opengraph-image");
  expect(og.headers()["content-type"]).toContain("image/png");

  await page.goto("/");
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!)).toEqual(expect.arrayContaining([expect.objectContaining({ "@type": "FAQPage" })]));
});
