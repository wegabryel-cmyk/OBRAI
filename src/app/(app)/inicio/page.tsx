import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, HardHat, Receipt } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { loadDashboard } from "@/domains/dashboard/queries";
import { budgetAlert, costForecast, physicalProgress, sumFinance, type ProjectFinanceRow, type StageRow } from "@/domains/dashboard/metrics";
import { formatBRL } from "@/domains/money/money";
import { ENTRY_KINDS, ENTRY_STATUS, type EntryKind, type EntryStatus } from "@/domains/finance/constants";
import { formatDate, firstName } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Stat } from "@/components/dashboard/stat";
import { ExpenseChart } from "@/components/dashboard/expense-chart";
import { ProjectFilter } from "@/components/dashboard/project-filter";

export const metadata: Metadata = { title: "Início" };

export default async function DashboardPage({ searchParams }: PageProps<"/inicio">) {
  const ctx = await requireWorkspace();
  const sp = await searchParams;
  const projectFilter = typeof sp.obra === "string" && /^[0-9a-f-]{36}$/.test(sp.obra) ? sp.obra : undefined;
  const supabase = await createClient();
  const [data, allProjects] = await Promise.all([
    loadDashboard(supabase, ctx.workspaceId, projectFilter),
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).not("status", "in", "(archived,cancelled)").order("created_at"),
  ]);
  const name = firstName(ctx.profile.full_name);

  if (!data.projects.length && !projectFilter) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Olá{name ? `, ${name}` : ""}</h1>
        <EmptyState icon={HardHat} title="Nenhuma obra ativa" description="Cadastre sua obra para começar a acompanhar gastos, orçamento e andamento."
          action={<Button asChild><Link href="/obras/nova">Cadastrar obra</Link></Button>} />
      </div>
    );
  }

  const finance = data.finance as unknown as ProjectFinanceRow[];
  const stages = data.stages as unknown as StageRow[];
  const totals = sumFinance(finance);
  const overrides = data.projects.filter((p) => p.physical_progress_override !== null);
  const physical = data.projects.length === 1
    ? physicalProgress(stages, data.projects[0]!.physical_progress_override)
    : overrides.length === 0 ? physicalProgress(stages) : null;
  const forecast = costForecast(stages, totals.committed);

  const alerts = data.projects.flatMap((p) => {
    const f = finance.find((x) => x.project_id === p.id);
    if (!f) return [];
    const a = budgetAlert(Number(f.budget_cents), Number(f.committed_cents), p.budget_alert_thresholds ?? [75, 90, 100]);
    const out: { key: string; text: string; tone: "danger" | "accent" }[] = [];
    if (a) out.push({ key: `b-${p.id}`, tone: a.level === "over" || a.level === 100 ? "danger" : "accent",
      text: a.level === "over" ? `${p.name}: orçamento ultrapassado (${a.pct}% comprometido).` : `${p.name}: ${a.level}% do orçamento já foi comprometido.` });
    if (Number(f.overdue_cents) > 0) out.push({ key: `o-${p.id}`, tone: "danger", text: `${p.name}: ${formatBRL(f.overdue_cents)} em contas atrasadas.` });
    return out;
  });
  const projectName = (id: string | null) => data.projects.find((p) => p.id === id)?.name ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Olá{name ? `, ${name}` : ""}</h1>
          <p className="text-muted-foreground">Aqui está o resumo {projectFilter ? "desta obra" : "das suas obras"}.</p>
        </div>
        {(allProjects.data?.length ?? 0) > 1 && <ProjectFilter projects={allProjects.data ?? []} value={projectFilter} />}
      </div>

      {alerts.length > 0 && (
        <ul className="space-y-2" aria-label="Alertas">
          {alerts.map((a) => (
            <li key={a.key} className={a.tone === "danger" ? "flex items-center gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger" : "flex items-center gap-2 rounded-lg bg-accent-soft p-3 text-sm text-accent-foreground"}>
              <AlertTriangle className="size-4 shrink-0" aria-hidden /> {a.text}
            </li>
          ))}
        </ul>
      )}

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orçamento total" value={formatBRL(totals.budget)} hint={`${data.projects.length} obra(s) ativa(s)`} formula="Soma do orçamento aprovado das obras ativas." />
        <Stat label="Total pago" value={formatBRL(totals.paid)} hint={totals.financialPct !== null ? `${totals.financialPct}% do orçamento` : undefined} formula="Soma dos pagamentos efetivamente realizados em despesas (sem estornos)." />
        <Stat label="Comprometido" value={formatBRL(totals.committed)} hint={totals.committedPct !== null ? `${totals.committedPct}% do orçamento` : undefined} formula="Soma das despesas registradas (pagas ou não), exceto canceladas e estornadas." />
        <Stat label="Contas a pagar" value={formatBRL(totals.payable)} hint={totals.overdue > 0 ? `${formatBRL(totals.overdue)} atrasado` : "Nada atrasado"} tone={totals.overdue > 0 ? "danger" : undefined} formula="Comprometido − Pago." />
        <Stat label="Saldo do orçamento" value={formatBRL(totals.balance)} tone={totals.balance < 0 ? "danger" : undefined} formula="Orçamento − Comprometido." />
        <Stat label="Previsão de custo final" value={forecast !== null ? formatBRL(forecast) : "—"} hint={forecast === null ? "Defina valores por etapa" : undefined} formula="Soma, por etapa, do maior valor entre planejado e comprometido, mais despesas sem etapa." />
        <Stat label="Execução financeira" value={totals.financialPct !== null ? `${totals.financialPct}%` : "—"} formula="Total pago ÷ orçamento total. Não representa o avanço físico da obra." />
        <Stat label="Avanço físico" value={physical !== null ? `${physical}%` : "—"} hint={physical === null ? "Atualize o avanço das etapas" : undefined} formula="Média do avanço das etapas ponderada pelo valor planejado (ou informado manualmente na obra)." />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Evolução das despesas</CardTitle></CardHeader>
          <CardContent>
            <ExpenseChart data={data.monthly} />
            <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-primary/35" /> Comprometido</span>
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-primary" /> Pago</span>
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" aria-hidden /> Próximos pagamentos</CardTitle>
          </CardHeader>
          <CardContent>
            {data.upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma conta em aberto.</p>
            ) : (
              <ul className="divide-y">
                {data.upcoming.map((e) => (
                  <li key={e.id}>
                    <Link href={`/financeiro/${e.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{e.description}</span>
                        <span className="text-xs text-muted-foreground">Vence {formatDate(e.due_date)}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-semibold tabular-nums">{formatBRL(e.open_cents)}</span>
                        {e.status === "overdue" && <Badge variant="danger">Atrasada</Badge>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Últimos registros</CardTitle>
            <Link href="/financeiro" className="flex items-center gap-1 text-sm font-medium text-primary">Ver todos <ArrowRight className="size-4" aria-hidden /></Link>
          </CardHeader>
          <CardContent>
            {data.recent.length === 0 ? (
              <EmptyState icon={Receipt} title="Nenhum gasto registrado" description="Registre o primeiro gasto em poucos segundos." className="border-0 py-6"
                action={<Button asChild size="sm"><Link href="/financeiro/novo?tipo=expense">Registrar gasto</Link></Button>} />
            ) : (
              <ul className="divide-y">
                {data.recent.map((e) => (
                  <li key={e.id}>
                    <Link href={`/financeiro/${e.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{e.description}</span>
                        <span className="text-xs text-muted-foreground">{ENTRY_KINDS[e.kind as EntryKind]} · {formatDate(e.competence_date)}{data.projects.length > 1 ? ` · ${projectName(e.project_id)}` : ""}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-semibold tabular-nums">{formatBRL(e.amount_cents)}</span>
                        <span className="text-xs text-muted-foreground">{ENTRY_STATUS[e.status as EntryStatus]}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Obras ativas</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {data.projects.map((p) => {
                const f = finance.find((x) => x.project_id === p.id);
                const ps = stages.filter((s) => s.project_id === p.id);
                const phys = physicalProgress(ps, p.physical_progress_override);
                const fin = f && Number(f.budget_cents) > 0 ? Math.floor((Number(f.paid_cents) * 100) / Number(f.budget_cents)) : null;
                return (
                  <li key={p.id}>
                    <Link href={`/obras/${p.id}`} className="block space-y-2 rounded-md p-1 hover:bg-surface-muted">
                      <div className="flex justify-between text-sm"><span className="font-medium">{p.name}</span><span className="text-muted-foreground">{formatBRL(f?.paid_cents ?? 0)} pagos</span></div>
                      <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                        <div className="space-y-1"><span>Avanço físico {phys ?? 0}%</span><Progress value={phys ?? 0} label={`Avanço físico de ${p.name}`} /></div>
                        <div className="space-y-1"><span>Financeiro {fin ?? 0}%</span><Progress value={fin ?? 0} tone="accent" label={`Execução financeira de ${p.name}`} /></div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
