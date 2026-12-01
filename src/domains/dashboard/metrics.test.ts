import { describe, expect, it } from "vitest";
import { budgetAlert, costForecast, physicalProgress, sumFinance } from "./metrics";

describe("indicadores", () => {
  it("sumFinance separa pago de comprometido e calcula saldo", () => {
    const r = sumFinance([
      { project_id: "a", budget_cents: 100_000, contingency_cents: 0, committed_cents: 60_000, paid_cents: 20_000, payable_cents: 40_000, overdue_cents: 5_000, contributions_cents: 0 },
      { project_id: "b", budget_cents: 0, contingency_cents: 0, committed_cents: 10_000, paid_cents: 10_000, payable_cents: 0, overdue_cents: 0, contributions_cents: 50_000 },
    ]);
    expect(r).toMatchObject({ budget: 100_000, committed: 70_000, paid: 30_000, payable: 40_000, balance: 30_000, financialPct: 30, committedPct: 70 });
  });

  it("progresso físico ponderado pelo planejado e não confundido com financeiro", () => {
    expect(physicalProgress([
      { project_id: "a", planned_cents: 300, physical_progress: 100, committed_cents: 0 },
      { project_id: "a", planned_cents: 100, physical_progress: 0, committed_cents: 999 },
    ])).toBe(75);
    expect(physicalProgress([{ project_id: "a", planned_cents: 0, physical_progress: 50, committed_cents: 0 }])).toBe(50);
    expect(physicalProgress([], 30)).toBe(30);
    expect(physicalProgress([])).toBeNull();
  });

  it("previsão de custo considera estouro por etapa", () => {
    expect(costForecast([
      { project_id: "a", planned_cents: 1000, physical_progress: 0, committed_cents: 1500 },
      { project_id: "a", planned_cents: 2000, physical_progress: 0, committed_cents: 500 },
    ], 2000)).toBe(3500);
    expect(costForecast([{ project_id: "a", planned_cents: 0, physical_progress: 0, committed_cents: 10 }], 10)).toBeNull();
  });

  it("alertas 75/90/100/estouro", () => {
    expect(budgetAlert(1000, 700)).toBeNull();
    expect(budgetAlert(1000, 750)?.level).toBe(75);
    expect(budgetAlert(1000, 950)?.level).toBe(90);
    expect(budgetAlert(1000, 1000)?.level).toBe(100);
    expect(budgetAlert(1000, 1001)?.level).toBe("over");
    expect(budgetAlert(0, 10)).toBeNull();
  });
});
