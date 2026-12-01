/**
 * Indicadores do painel. Fórmulas documentadas em docs/METRICS.md.
 * Todos os valores em centavos (inteiros).
 */
export type ProjectFinanceRow = {
  project_id: string;
  budget_cents: number;
  contingency_cents: number;
  committed_cents: number;
  paid_cents: number;
  payable_cents: number;
  overdue_cents: number;
  contributions_cents: number;
};

export type StageRow = { project_id: string; planned_cents: number; physical_progress: number; committed_cents: number };

export function sumFinance(rows: ProjectFinanceRow[]) {
  const t = rows.reduce(
    (a, r) => ({
      budget: a.budget + Number(r.budget_cents),
      committed: a.committed + Number(r.committed_cents),
      paid: a.paid + Number(r.paid_cents),
      payable: a.payable + Number(r.payable_cents),
      overdue: a.overdue + Number(r.overdue_cents),
      contributions: a.contributions + Number(r.contributions_cents),
    }),
    { budget: 0, committed: 0, paid: 0, payable: 0, overdue: 0, contributions: 0 },
  );
  return {
    ...t,
    /** Saldo do orçamento = Orçamento − Comprometido */
    balance: t.budget - t.committed,
    /** % financeiro executado = Pago / Orçamento */
    financialPct: t.budget > 0 ? Math.floor((t.paid * 100) / t.budget) : null,
    /** % do orçamento comprometido = Comprometido / Orçamento (base dos alertas 75/90/100%) */
    committedPct: t.budget > 0 ? Math.floor((t.committed * 100) / t.budget) : null,
  };
}

/**
 * Progresso físico = média das etapas ponderada pelo valor planejado.
 * Se nenhuma etapa tiver valor planejado, usa média simples. Override manual prevalece.
 */
export function physicalProgress(stages: StageRow[], override?: number | null): number | null {
  if (override !== null && override !== undefined) return override;
  if (!stages.length) return null;
  const totalPlanned = stages.reduce((a, s) => a + Number(s.planned_cents), 0);
  if (totalPlanned > 0) {
    const weighted = stages.reduce((a, s) => a + Number(s.planned_cents) * s.physical_progress, 0);
    return Math.floor(weighted / totalPlanned);
  }
  return Math.floor(stages.reduce((a, s) => a + s.physical_progress, 0) / stages.length);
}

/**
 * Previsão de custo final (só quando há orçamento por etapa):
 * Σ max(planejado da etapa, comprometido da etapa) + comprometido sem etapa.
 * Retorna null quando não há dados suficientes (nenhuma etapa com valor planejado).
 */
export function costForecast(stages: StageRow[], committedTotal: number): number | null {
  const withPlan = stages.filter((s) => Number(s.planned_cents) > 0);
  if (!withPlan.length) return null;
  const committedInStages = stages.reduce((a, s) => a + Number(s.committed_cents), 0);
  const outsideStages = committedTotal - committedInStages;
  return stages.reduce((a, s) => a + Math.max(Number(s.planned_cents), Number(s.committed_cents)), 0) + Math.max(outsideStages, 0);
}

export type BudgetAlert = { level: 75 | 90 | 100 | "over"; pct: number };

/** Alerta de consumo do orçamento com base no comprometido. */
export function budgetAlert(budget: number, committed: number, thresholds: number[] = [75, 90, 100]): BudgetAlert | null {
  if (budget <= 0) return null;
  const pct = Math.floor((committed * 100) / budget);
  if (committed > budget) return { level: "over", pct };
  const hit = [...thresholds].sort((a, b) => b - a).find((t) => pct >= t);
  return hit ? { level: hit as 75 | 90 | 100, pct } : null;
}
