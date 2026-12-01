import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Pencil, Receipt, Ruler } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { PROJECT_STATUSES, PROJECT_TYPES, type ProjectStatus, type ProjectType } from "@/domains/projects/constants";
import { formatBRL } from "@/domains/money/money";
import { budgetAlert, costForecast, physicalProgress, type StageRow } from "@/domains/dashboard/metrics";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Stat } from "@/components/dashboard/stat";
import { StagesTable } from "@/components/projects/stages-table";
import { BudgetDialog } from "@/components/projects/budget-dialog";
import { CoverUpload } from "@/components/files/bound-uploads";
import { signedUrl } from "@/domains/files/signed";

export async function generateMetadata({ params }: PageProps<"/obras/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Obra" };
}

const UPCOMING_SECTIONS = ["Compras", "Materiais", "Equipe", "Cronograma", "Diário", "Documentos", "Relatórios"];

export default async function ProjectPage({ params }: PageProps<"/obras/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("*").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!p) notFound();

  const [{ data: fin }, { data: stages }, { data: revisions }] = await Promise.all([
    supabase.from("v_project_finance").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("v_stage_finance").select("*").eq("project_id", id).order("position"),
    supabase.from("budget_revisions").select("version, reason, budget_cents, created_at").eq("project_id", id).order("version", { ascending: false }).limit(5),
  ]);
  const st = (stages ?? []) as unknown as (StageRow & { stage_id: string; name: string; paid_cents: number; payable_cents: number })[];
  const committed = Number(fin?.committed_cents ?? 0);
  const paid = Number(fin?.paid_cents ?? 0);
  const budget = Number(p.budget_cents);
  const physical = physicalProgress(st, p.physical_progress_override);
  const forecast = costForecast(st, committed);
  const alert = budgetAlert(budget, committed, p.budget_alert_thresholds ?? undefined);
  const plannedSum = st.reduce((a, s) => a + Number(s.planned_cents), 0);
  const coverUrl = await signedUrl(supabase, p.cover_path);

  return (
    <div className="space-y-6">
      <PageHeader title={p.name} back={{ href: "/obras", label: "Obras" }}
        actions={can(ctx.role, "project.update") ? <Button asChild variant="outline"><Link href={`/obras/${p.id}/editar`}><Pencil /> Editar</Link></Button> : undefined} />

      <div className="-mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <Badge>{PROJECT_STATUSES[p.status as ProjectStatus]}</Badge>
        <span>{PROJECT_TYPES[p.type as ProjectType]}</span>
        {(p.address_line || p.city) && <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{[p.address_line, p.city, p.state].filter(Boolean).join(", ")}</span>}
        {p.area_m2 && <span className="flex items-center gap-1"><Ruler className="size-3.5" aria-hidden />{String(p.area_m2).replace(".", ",")} m²</span>}
        {(p.start_date || p.expected_end_date) && <span className="flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{formatDate(p.start_date)} → {formatDate(p.expected_end_date)}</span>}
      </div>

      {(coverUrl || can(ctx.role, "project.update")) && (
        <div className="relative overflow-hidden rounded-lg border bg-surface-muted">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária de bucket privado
            <img src={coverUrl} alt={`Foto da obra ${p.name}`} className="h-44 w-full object-cover sm:h-56" />
          ) : (
            <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">Sem foto de capa</div>
          )}
          {can(ctx.role, "project.update") && <div className="absolute bottom-3 right-3"><CoverUpload workspaceId={ctx.workspaceId} projectId={p.id} hasCover={!!coverUrl} /></div>}
        </div>
      )}

      <nav aria-label="Seções da obra" className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-primary-soft px-3 py-1 font-medium text-primary-soft-foreground" aria-current="page">Visão geral</span>
        <Link href={`/financeiro?obra=${p.id}`} className="rounded-full border px-3 py-1 hover:bg-surface-muted">Financeiro</Link>
        <a href="#orcamento" className="rounded-full border px-3 py-1 hover:bg-surface-muted">Orçamento</a>
        {can(ctx.role, "project.update") && <Link href={`/obras/${p.id}/editar`} className="rounded-full border px-3 py-1 hover:bg-surface-muted">Configurações</Link>}
        {UPCOMING_SECTIONS.map((s) => <span key={s} className="rounded-full border border-dashed px-3 py-1 text-muted-foreground" title="Em desenvolvimento">{s}</span>)}
      </nav>

      {alert && (
        <p className={alert.level === "over" || alert.level === 100 ? "rounded-lg bg-danger-soft p-3 text-sm text-danger" : "rounded-lg bg-accent-soft p-3 text-sm text-accent-foreground"} role="status">
          {alert.level === "over" ? `Orçamento ultrapassado: ${alert.pct}% comprometido.` : `${alert.level}% do orçamento já está comprometido.`}
        </p>
      )}

      <section aria-label="Indicadores da obra" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orçamento" value={formatBRL(budget)} hint={Number(p.contingency_cents) > 0 ? `+ ${formatBRL(p.contingency_cents)} de reserva` : undefined} formula="Orçamento aprovado. Só muda por revisão registrada." />
        <Stat label="Pago" value={formatBRL(paid)} hint={budget ? `${Math.floor((paid * 100) / budget)}% do orçamento` : undefined} formula="Pagamentos efetivos de despesas, sem estornos." />
        <Stat label="A pagar" value={formatBRL(fin?.payable_cents ?? 0)} tone={Number(fin?.overdue_cents ?? 0) > 0 ? "danger" : undefined} hint={Number(fin?.overdue_cents ?? 0) > 0 ? `${formatBRL(fin?.overdue_cents)} atrasado` : undefined} formula="Comprometido − Pago." />
        <Stat label="Saldo" value={formatBRL(budget - committed)} tone={budget - committed < 0 ? "danger" : undefined} formula="Orçamento − Comprometido." />
        <Stat label="Comprometido" value={formatBRL(committed)} formula="Despesas registradas (pagas ou não), exceto canceladas e estornadas." />
        <Stat label="Avanço físico" value={physical !== null ? `${physical}%` : "—"} formula="Média do avanço das etapas ponderada pelo valor planejado, ou valor manual." />
        <Stat label="Previsão de custo" value={forecast !== null ? formatBRL(forecast) : "—"} formula="Σ max(planejado, comprometido) por etapa + despesas sem etapa." />
        <Stat label="Aportes recebidos" value={formatBRL(fin?.contributions_cents ?? 0)} formula="Dinheiro que entrou para a obra. Não é lucro nem receita." />
      </section>

      <Card id="orcamento">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Etapas e orçamento</CardTitle>
            <CardDescription>
              Planejado por etapa: {formatBRL(plannedSum)}{budget > 0 && plannedSum !== budget ? ` (orçamento total: ${formatBRL(budget)})` : ""}
            </CardDescription>
          </div>
          {can(ctx.role, "budget.revise") && (
            <BudgetDialog projectId={p.id} budgetCents={budget} contingencyCents={Number(p.contingency_cents)}
              stages={st.map((s) => ({ id: s.stage_id, name: s.name, planned_cents: Number(s.planned_cents) }))} />
          )}
        </CardHeader>
        <CardContent>
          <StagesTable projectId={p.id} canEditProgress={can(ctx.role, "progress.update")} canAddStage={can(ctx.role, "project.update")}
            stages={st.map((s) => ({ id: s.stage_id, name: s.name, planned_cents: Number(s.planned_cents), committed_cents: Number(s.committed_cents), paid_cents: Number(s.paid_cents), physical_progress: s.physical_progress }))} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Lançamentos desta obra</CardTitle>
            {can(ctx.role, "finance.write") && <Button asChild size="sm"><Link href={`/financeiro/novo?obra=${p.id}`}><Receipt /> Registrar</Link></Button>}
          </CardHeader>
          <CardContent><Link href={`/financeiro?obra=${p.id}`} className="text-sm font-medium text-primary">Ver todos os lançamentos da obra</Link></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Histórico do orçamento</CardTitle></CardHeader>
          <CardContent>
            {!revisions?.length ? <p className="text-sm text-muted-foreground">Nenhuma revisão registrada ainda.</p> : (
              <ul className="divide-y text-sm">
                {revisions.map((r) => (
                  <li key={r.version} className="flex justify-between gap-3 py-2">
                    <span><span className="font-medium">v{r.version}</span> · {r.reason}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{formatBRL(r.budget_cents)} · {formatDate(r.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
