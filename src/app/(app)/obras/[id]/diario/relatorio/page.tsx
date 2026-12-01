import type { Metadata } from "next";
import Link from "next/link";
import { requireProject } from "@/domains/projects/queries";
import { formatBRL } from "@/domains/money/money";
import { formatDate, todayISO } from "@/lib/format";
import { fromDay, toDay } from "@/domains/schedule/timeline";
import { PageHeader } from "@/components/layout/page-header";
import { PrintButton } from "@/components/layout/print-button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Relatório do diário" };

const FIELDS = [
  ["activities", "Atividades"],
  ["services", "Serviços"],
  ["materials_received", "Materiais recebidos"],
  ["materials_used", "Materiais utilizados"],
  ["occurrences", "Ocorrências"],
  ["unforeseen", "Imprevistos"],
  ["notes", "Observações"],
] as const;

export default async function DiaryReportPage(props: PageProps<"/obras/[id]/diario/relatorio">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const { supabase, project: p } = await requireProject(id);
  const period = sp.periodo === "mes" ? "mes" : "semana";
  const today = todayISO();
  const ref = typeof sp.ref === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.ref) ? sp.ref : today;
  let from: string;
  let to: string;
  if (period === "mes") {
    from = `${ref.slice(0, 7)}-01`;
    const [y, m] = ref.split("-").map(Number) as [number, number];
    to = fromDay(toDay(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`) - 1);
  } else {
    const dow = (new Date(`${ref}T12:00:00Z`).getUTCDay() + 6) % 7;
    from = fromDay(toDay(ref) - dow);
    to = fromDay(toDay(from) + 6);
  }
  const prevRef = period === "mes" ? fromDay(toDay(from) - 1) : fromDay(toDay(from) - 7);
  const nextRef = period === "mes" ? fromDay(toDay(to) + 1) : fromDay(toDay(from) + 7);

  const [{ data: entries }, { data: paidExpenses }, { data: tasksDone }, { data: attendance }] = await Promise.all([
    supabase.from("diary_entries").select("*").eq("project_id", id).eq("status", "published").gte("entry_date", from).lte("entry_date", to).order("entry_date"),
    supabase.from("v_entries").select("amount_cents, status, kind").eq("project_id", id).eq("kind", "expense").gte("competence_date", from).lte("competence_date", to),
    supabase.from("project_tasks").select("name, completed_at").eq("project_id", id).eq("status", "done").gte("completed_at", `${from}T00:00:00`).lte("completed_at", `${to}T23:59:59`),
    supabase.from("worker_attendance").select("status").eq("project_id", id).gte("work_date", from).lte("work_date", to).neq("status", "absent"),
  ]);
  const spent = (paidExpenses ?? []).filter((e) => e.status !== "cancelled" && e.status !== "reversed").reduce((s, e) => s + Number(e.amount_cents), 0);
  const days = (attendance ?? []).reduce((s, a) => s + (a.status === "half_day" ? 0.5 : 1), 0);

  return (
    <div className="max-w-4xl space-y-4">
      <div className="space-y-3 print:hidden">
        <PageHeader title="Relatório do diário" back={{ href: `/obras/${id}/diario`, label: "Diário" }} actions={<PrintButton />} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {(["semana", "mes"] as const).map((k) => (
            <Link key={k} href={`?periodo=${k}&ref=${ref}`} aria-current={period === k ? "page" : undefined}
              className={cn("rounded-md border px-3 py-2", period === k && "border-transparent bg-primary text-primary-foreground")}>{k === "mes" ? "Mensal" : "Semanal"}</Link>
          ))}
          <Link href={`?periodo=${period}&ref=${prevRef}`} className="rounded-md border px-3 py-2" aria-label="Período anterior">‹</Link>
          <Link href={`?periodo=${period}&ref=${nextRef}`} className="rounded-md border px-3 py-2" aria-label="Próximo período">›</Link>
        </div>
      </div>
      <article className="space-y-4 rounded-lg border bg-surface p-5 print:border-0 print:p-0">
        <header className="border-b pb-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Relatório {period === "mes" ? "mensal" : "semanal"} do diário de obra</p>
          <h1 className="text-xl font-semibold">{p.name}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(from)} a {formatDate(to)}</p>
        </header>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div><dt className="text-muted-foreground">Dias com registro</dt><dd className="font-semibold">{entries?.length ?? 0}</dd></div>
          <div><dt className="text-muted-foreground">Diárias trabalhadas</dt><dd className="font-semibold">{String(days).replace(".", ",")}</dd></div>
          <div><dt className="text-muted-foreground">Tarefas concluídas</dt><dd className="font-semibold">{tasksDone?.length ?? 0}</dd></div>
          <div><dt className="text-muted-foreground">Despesas do período</dt><dd className="font-semibold">{formatBRL(spent)}</dd></div>
        </dl>
        {!!tasksDone?.length && <p className="text-sm"><span className="font-medium">Concluídas:</span> {tasksDone.map((t) => t.name).join("; ")}</p>}
        {!entries?.length ? (
          <p className="text-sm text-muted-foreground">Nenhum registro publicado neste período.</p>
        ) : (
          entries.map((e) => (
            <section key={e.id} className="break-inside-avoid space-y-1 border-t pt-3 text-sm">
              <h2 className="font-semibold">{formatDate(e.entry_date)}{e.weather ? ` · ${e.weather}` : ""}{e.workers_present !== null ? ` · ${e.workers_present} trabalhador(es)` : ""}</h2>
              {FIELDS.filter(([k]) => e[k]).map(([k, label]) => <p key={k}><span className="font-medium">{label}:</span> <span className="whitespace-pre-line">{e[k]}</span></p>)}
            </section>
          ))
        )}
        <footer className="border-t pt-2 text-xs text-muted-foreground">Registro administrativo gerado pelo Obraí. Não substitui documentos técnicos oficiais.</footer>
      </article>
    </div>
  );
}
