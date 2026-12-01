import type { Metadata } from "next";
import { requireProject } from "@/domains/projects/queries";
import { PROJECT_STATUSES, type ProjectStatus } from "@/domains/projects/constants";
import { ENTRY_KINDS, ENTRY_STATUS, type EntryKind, type EntryStatus } from "@/domains/finance/constants";
import { formatBRL, percent } from "@/domains/money/money";
import { costForecast, physicalProgress, type StageRow } from "@/domains/dashboard/metrics";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { PrintButton } from "@/components/layout/print-button";
import { ProjectNav } from "@/components/projects/project-nav";

export const metadata: Metadata = { title: "Relatório da obra" };

export default async function ReportPage(props: PageProps<"/obras/[id]/relatorio">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const { ctx, supabase, project: p } = await requireProject(id);
  const from = typeof sp.de === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.de) ? sp.de : null;
  const to = typeof sp.ate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.ate) ? sp.ate : null;

  let entriesQ = supabase
    .from("v_entries")
    .select("id, kind, description, amount_cents, paid_cents, open_cents, status, competence_date, due_date, category_id, stage_id")
    .eq("project_id", id)
    .order("competence_date");
  if (from) entriesQ = entriesQ.gte("competence_date", from);
  if (to) entriesQ = entriesQ.lte("competence_date", to);

  const [{ data: fin }, { data: stages }, { data: entries }, { data: cats }, { data: ws }] = await Promise.all([
    supabase.from("v_project_finance").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("v_stage_finance").select("*").eq("project_id", id).order("position"),
    entriesQ.limit(2000),
    supabase.from("finance_categories").select("id, name").eq("workspace_id", ctx.workspaceId),
    supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).maybeSingle(),
  ]);
  const st = (stages ?? []) as unknown as (StageRow & { stage_id: string; name: string; paid_cents: number })[];
  const budget = Number(p.budget_cents);
  const committed = Number(fin?.committed_cents ?? 0);
  const paid = Number(fin?.paid_cents ?? 0);
  const catName = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const active = (entries ?? []).filter((e) => e.status !== "cancelled" && e.status !== "reversed");
  const byCat = new Map<string, number>();
  for (const e of active.filter((e) => e.kind === "expense")) {
    const k = catName.get(e.category_id ?? "") ?? "Sem categoria";
    byCat.set(k, (byCat.get(k) ?? 0) + Number(e.amount_cents));
  }
  const catRows = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const catTotal = catRows.reduce((s, [, v]) => s + v, 0);
  const physical = physicalProgress(st, p.physical_progress_override);
  const forecast = costForecast(st, committed);

  return (
    <div className="space-y-6 print:space-y-4 print:text-[11px]">
      <div className="print:hidden">
        <PageHeader title="Relatório da obra" back={{ href: `/obras/${id}`, label: p.name }} actions={<PrintButton />} />
        <ProjectNav projectId={id} active="report" />
        <form className="mt-4 flex flex-wrap items-end gap-3 text-sm" method="get">
          <label className="grid gap-1">De<input type="date" name="de" defaultValue={from ?? ""} className="h-10 rounded-md border bg-surface px-2" /></label>
          <label className="grid gap-1">Até<input type="date" name="ate" defaultValue={to ?? ""} className="h-10 rounded-md border bg-surface px-2" /></label>
          <button className="h-10 rounded-md border px-3 hover:bg-surface-muted">Aplicar período</button>
        </form>
      </div>

      <article className="space-y-6 rounded-lg border bg-surface p-5 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Obraí · {ws?.name}</p>
            <h1 className="text-xl font-semibold">{p.name}</h1>
            <p className="text-sm text-muted-foreground">
              {PROJECT_STATUSES[p.status as ProjectStatus]} · {[p.city, p.state].filter(Boolean).join("/") || "Endereço não informado"}
            </p>
          </div>
          <p className="text-right text-xs text-muted-foreground">
            Gerado em {formatDate(todayISO())}
            <br />
            Período: {from || to ? `${from ? formatDate(from) : "início"} a ${to ? formatDate(to) : "hoje"}` : "toda a obra"}
          </p>
        </header>

        <section>
          <h2 className="mb-2 font-semibold">Resumo (obra inteira)</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
            {[
              ["Orçamento", formatBRL(budget)],
              ["Comprometido", formatBRL(committed)],
              ["Pago", formatBRL(paid)],
              ["A pagar", formatBRL(fin?.payable_cents ?? 0)],
              ["Saldo do orçamento", formatBRL(budget - committed)],
              ["Aportes recebidos", formatBRL(fin?.contributions_cents ?? 0)],
              ["Avanço físico", physical !== null ? `${physical}%` : "—"],
              ["Previsão de custo", forecast !== null ? formatBRL(forecast) : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-dashed py-1">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-2 font-semibold">Etapas</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Etapa</th><th className="py-1 text-right">Planejado</th><th className="py-1 text-right">Comprometido</th><th className="py-1 text-right">Pago</th><th className="py-1 text-right">Avanço</th></tr></thead>
            <tbody className="divide-y">
              {st.map((s) => (
                <tr key={s.stage_id}>
                  <td className="py-1">{s.name}</td>
                  <td className="py-1 text-right tabular-nums">{formatBRL(s.planned_cents)}</td>
                  <td className="py-1 text-right tabular-nums">{formatBRL(s.committed_cents)}</td>
                  <td className="py-1 text-right tabular-nums">{formatBRL(s.paid_cents)}</td>
                  <td className="py-1 text-right tabular-nums">{s.physical_progress ?? 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-2 font-semibold">Gastos por categoria {from || to ? "(período)" : ""}</h2>
          {!catRows.length ? <p className="text-sm text-muted-foreground">Nenhuma despesa no período.</p> : (
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {catRows.map(([k, v]) => (
                  <tr key={k}><td className="py-1">{k}</td><td className="py-1 text-right tabular-nums">{formatBRL(v)}</td><td className="w-16 py-1 text-right text-muted-foreground">{percent(v, catTotal) ?? 0}%</td></tr>
                ))}
                <tr className="font-semibold"><td className="py-1">Total</td><td className="py-1 text-right tabular-nums">{formatBRL(catTotal)}</td><td /></tr>
              </tbody>
            </table>
          )}
        </section>

        <section>
          <h2 className="mb-2 font-semibold">Lançamentos {from || to ? "do período" : ""} ({entries?.length ?? 0})</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Data</th><th className="py-1">Descrição</th><th className="py-1">Tipo</th><th className="py-1">Situação</th><th className="py-1 text-right">Valor</th><th className="py-1 text-right">Pago</th></tr></thead>
            <tbody className="divide-y">
              {(entries ?? []).map((e) => (
                <tr key={e.id} className={e.status === "cancelled" || e.status === "reversed" ? "text-muted-foreground line-through" : undefined}>
                  <td className="py-1 whitespace-nowrap">{formatDate(e.competence_date)}</td>
                  <td className="py-1">{e.description}</td>
                  <td className="py-1">{ENTRY_KINDS[e.kind as EntryKind]}</td>
                  <td className="py-1">{ENTRY_STATUS[e.status as EntryStatus] ?? e.status}</td>
                  <td className="py-1 text-right tabular-nums">{formatBRL(e.amount_cents)}</td>
                  <td className="py-1 text-right tabular-nums">{formatBRL(e.paid_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <footer className="border-t pt-2 text-xs text-muted-foreground">
          Valores registrados no Obraí pelos membros do workspace. Comprometido = despesas registradas (pagas ou não), exceto canceladas e estornadas.
        </footer>
      </article>
    </div>
  );
}
