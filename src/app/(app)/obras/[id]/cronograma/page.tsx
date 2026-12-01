import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Flag, GanttChart, Link2, ListTodo } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { PRIORITY } from "@/domains/purchases/quantity";
import { createTaskAction, resetBaselineAction, updateTaskAction } from "@/domains/schedule/actions";
import { ganttLayout, isDueSoon, monthGrid, TASK_STATUS, type TaskStatus } from "@/domains/schedule/timeline";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ActionForm } from "@/components/forms/action-form";
import { TaskStatusSelect } from "@/components/schedule/task-status-select";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Cronograma" };

const VIEWS = { lista: "Lista", kanban: "Quadro", calendario: "Calendário", gantt: "Linha do tempo" } as const;
type View = keyof typeof VIEWS;
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

type Task = {
  id: string; name: string; stage_id: string | null; assignee_name: string | null; start_date: string | null; due_date: string | null;
  baseline_start: string | null; baseline_due: string | null; priority: string; status: TaskStatus; progress: number; is_milestone: boolean;
  notes: string | null; is_overdue: boolean; pending_dependencies: number; slip_days: number | null;
};

export default async function SchedulePage(props: PageProps<"/obras/[id]/cronograma">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const view: View = typeof sp.vista === "string" && sp.vista in VIEWS ? (sp.vista as View) : "lista";
  const { ctx, supabase, project: p } = await requireProject(id);
  const today = todayISO();
  const [{ data: raw }, { data: stages }, { data: deps }] = await Promise.all([
    supabase.from("v_project_tasks").select("*").eq("project_id", id).order("start_date", { nullsFirst: false }).order("position"),
    supabase.from("project_stages").select("id, name").eq("project_id", id).order("position"),
    supabase.from("task_dependencies").select("task_id, depends_on_id").eq("project_id", id),
  ]);
  const tasks = (raw ?? []) as unknown as Task[];
  const stageName = new Map((stages ?? []).map((s) => [s.id, s.name]));
  const taskName = new Map(tasks.map((t) => [t.id, t.name]));
  const depsOf = new Map<string, string[]>();
  for (const d of deps ?? []) depsOf.set(d.task_id, [...(depsOf.get(d.task_id) ?? []), d.depends_on_id]);
  const write = can(ctx.role, "schedule.write");
  const open = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const overdue = open.filter((t) => t.is_overdue);
  const soon = open.filter((t) => isDueSoon(t, today));
  const blocked = open.filter((t) => t.status === "blocked" || t.pending_dependencies > 0);
  const slipped = tasks.filter((t) => (t.slip_days ?? 0) > 0);
  const avg = tasks.length ? Math.round(tasks.filter((t) => t.status !== "cancelled").reduce((s, t) => s + t.progress, 0) / Math.max(tasks.filter((t) => t.status !== "cancelled").length, 1)) : 0;

  const month = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : today.slice(0, 7);
  const [yy, mm] = month.split("-").map(Number) as [number, number];
  const prevMonth = mm === 1 ? `${yy - 1}-12` : `${yy}-${String(mm - 1).padStart(2, "0")}`;
  const nextMonth = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, "0")}`;

  function TaskMeta({ t }: { t: Task }) {
    return (
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {t.stage_id && <span>{stageName.get(t.stage_id)}</span>}
        {t.assignee_name && <span>Resp.: {t.assignee_name}</span>}
        {(t.start_date || t.due_date) && <span>{formatDate(t.start_date)} → {formatDate(t.due_date)}</span>}
        {(t.slip_days ?? 0) !== 0 && <span className={(t.slip_days ?? 0) > 0 ? "text-danger" : "text-primary"}>{(t.slip_days ?? 0) > 0 ? `+${t.slip_days}` : t.slip_days} dia(s) vs. original</span>}
        {(depsOf.get(t.id) ?? []).length > 0 && <span className="inline-flex items-center gap-1"><Link2 className="size-3" aria-hidden />depois de: {(depsOf.get(t.id) ?? []).map((d) => taskName.get(d)).join(", ")}</span>}
      </p>
    );
  }
  function Flags({ t }: { t: Task }) {
    return (
      <>
        {t.is_milestone && <Badge variant="accent"><Flag className="mr-1 size-3" aria-hidden />Marco</Badge>}
        {t.is_overdue && <Badge variant="danger">Atrasada</Badge>}
        {t.pending_dependencies > 0 && t.status !== "done" && <Badge variant="neutral">Aguardando {t.pending_dependencies} tarefa(s)</Badge>}
        {(t.priority === "high" || t.priority === "urgent") && <Badge variant="danger">{PRIORITY[t.priority as keyof typeof PRIORITY]}</Badge>}
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Cronograma" description={p.name} back={{ href: `/obras/${id}`, label: p.name }} />
      <ProjectNav projectId={id} active="schedule" />

      <section aria-label="Resumo do cronograma" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Tarefas", String(tasks.length)],
          ["Concluído (média)", `${avg}%`],
          ["Atrasadas", String(overdue.length)],
          ["Vencem em 7 dias", String(soon.length)],
          ["Com desvio do original", String(slipped.length)],
        ].map(([k, v]) => (
          <Card key={k} className="p-3" role="group" aria-label={k}>
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className={cn("text-xl font-semibold tabular-nums", k === "Atrasadas" && overdue.length > 0 && "text-danger")}>{v}</p>
          </Card>
        ))}
      </section>

      {(overdue.length > 0 || blocked.length > 0) && (
        <div className="space-y-1 rounded-lg bg-accent-soft p-3 text-sm text-accent-foreground" role="status">
          {overdue.length > 0 && <p className="flex items-center gap-2"><AlertTriangle className="size-4" aria-hidden />{overdue.length} tarefa(s) atrasada(s): {overdue.slice(0, 3).map((t) => t.name).join(", ")}{overdue.length > 3 ? "…" : ""}</p>}
          {blocked.length > 0 && <p className="flex items-center gap-2"><Link2 className="size-4" aria-hidden />{blocked.length} tarefa(s) bloqueada(s) ou aguardando outras.</p>}
        </div>
      )}

      <nav aria-label="Visualização" className="flex flex-wrap gap-2 text-sm">
        {(Object.entries(VIEWS) as [View, string][]).map(([k, v]) => (
          <Link key={k} href={`?vista=${k}`} aria-current={view === k ? "page" : undefined}
            className={cn("inline-flex min-h-10 items-center rounded-md border px-3", view === k ? "border-transparent bg-primary text-primary-foreground" : "hover:bg-surface-muted")}>{v}</Link>
        ))}
      </nav>

      {!tasks.length ? (
        <EmptyState icon={ListTodo} title="Nenhuma tarefa no cronograma" description="Cadastre as tarefas com início e prazo. O Obraí mostra atrasos, dependências e desvios em relação ao planejado." />
      ) : view === "lista" ? (
        <Card>
          <ul className="divide-y">
            {tasks.map((t) => (
              <li key={t.id} className={cn("space-y-2 px-4 py-3", t.status === "cancelled" && "opacity-50")}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("flex-1 font-medium", t.status === "done" && "line-through decoration-muted-foreground")}>{t.name}</span>
                  <Flags t={t} />
                  <TaskStatusSelect projectId={id} taskId={t.id} taskName={t.name} status={t.status} disabled={!write} />
                </div>
                <TaskMeta t={t} />
                <Progress value={t.progress} label={`Andamento de ${t.name}`} tone={t.is_overdue ? "danger" : "primary"} />
                {write && t.status !== "cancelled" && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-muted-foreground">Atualizar datas e andamento</summary>
                    <ActionForm action={updateTaskAction} submitLabel="Salvar" resetOnSuccess={false} className="mt-2 grid gap-3 sm:grid-cols-5 sm:items-end">
                      <input type="hidden" name="project_id" value={id} />
                      <input type="hidden" name="task_id" value={t.id} />
                      <input type="hidden" name="status" value={t.status} />
                      <Field label="Início" htmlFor={`s-${t.id}`}><Input id={`s-${t.id}`} name="start_date" type="date" defaultValue={t.start_date ?? ""} /></Field>
                      <Field label="Prazo" htmlFor={`d-${t.id}`}><Input id={`d-${t.id}`} name="due_date" type="date" defaultValue={t.due_date ?? ""} /></Field>
                      <Field label="Concluído (%)" htmlFor={`p-${t.id}`}><Input id={`p-${t.id}`} name="progress" type="number" min={0} max={100} defaultValue={t.progress} /></Field>
                    </ActionForm>
                  </details>
                )}
                {t.notes && <p className="text-sm text-muted-foreground">{t.notes}</p>}
              </li>
            ))}
          </ul>
        </Card>
      ) : view === "kanban" ? (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="grid w-max grid-flow-col gap-3 sm:w-auto sm:grid-flow-row sm:grid-cols-5">
            {(Object.keys(TASK_STATUS) as TaskStatus[]).map((s) => {
              const col = tasks.filter((t) => t.status === s);
              return (
                <section key={s} aria-label={TASK_STATUS[s]} className="w-64 space-y-2 rounded-lg bg-surface-muted p-2 sm:w-auto">
                  <h2 className="px-1 text-sm font-semibold">{TASK_STATUS[s]} <span className="text-muted-foreground">({col.length})</span></h2>
                  {col.map((t) => (
                    <Card key={t.id} className="space-y-2 p-3">
                      <p className="text-sm font-medium">{t.name}</p>
                      <div className="flex flex-wrap gap-1"><Flags t={t} /></div>
                      <p className="text-xs text-muted-foreground">{t.due_date ? `Prazo ${formatDate(t.due_date)}` : "Sem prazo"} · {t.progress}%</p>
                      <TaskStatusSelect projectId={id} taskId={t.id} taskName={t.name} status={t.status} disabled={!write} />
                    </Card>
                  ))}
                </section>
              );
            })}
          </div>
        </div>
      ) : view === "calendario" ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="capitalize">{MONTHS[mm - 1]} de {yy}</CardTitle>
            <div className="flex gap-1 text-sm">
              <Link href={`?vista=calendario&mes=${prevMonth}`} className="rounded-md border px-3 py-2 hover:bg-surface-muted" aria-label="Mês anterior">‹</Link>
              <Link href={`?vista=calendario&mes=${nextMonth}`} className="rounded-md border px-3 py-2 hover:bg-surface-muted" aria-label="Próximo mês">›</Link>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[40rem] table-fixed text-xs">
              <thead><tr>{["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <th key={d} className="p-1 text-muted-foreground">{d}</th>)}</tr></thead>
              <tbody>
                {monthGrid(yy, mm).map((week) => (
                  <tr key={week[0]}>
                    {week.map((d) => {
                      const items = tasks.filter((t) => t.due_date === d || t.start_date === d);
                      return (
                        <td key={d} className={cn("h-24 border p-1 align-top", d.slice(0, 7) !== month && "bg-surface-muted/60 text-muted-foreground", d === today && "ring-2 ring-inset ring-primary")}>
                          <span className="font-medium">{Number(d.slice(8))}</span>
                          <ul className="mt-1 space-y-0.5">
                            {items.slice(0, 3).map((t) => (
                              <li key={t.id} className={cn("truncate rounded px-1", t.due_date === d ? (t.is_overdue ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary-soft-foreground") : "bg-surface-muted")} title={`${t.name} (${t.due_date === d ? "prazo" : "início"})`}>
                                {t.due_date === d ? "⏱ " : "▶ "}{t.name}
                              </li>
                            ))}
                            {items.length > 3 && <li className="text-muted-foreground">+{items.length - 3}</li>}
                          </ul>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">▶ início · ⏱ prazo</p>
          </CardContent>
        </Card>
      ) : (
        <GanttView tasks={tasks} today={today} />
      )}

      {write && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="size-5 text-primary" aria-hidden />Nova tarefa</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={createTaskAction} submitLabel="Adicionar tarefa" className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <input type="hidden" name="project_id" value={id} />
              <Field label="Tarefa" htmlFor="t-name" className="sm:col-span-2"><Input id="t-name" name="name" required maxLength={160} placeholder="Ex.: Concretar laje do 1º andar" /></Field>
              <Field label="Responsável" htmlFor="t-resp" optional><Input id="t-resp" name="assignee_name" maxLength={120} /></Field>
              <Field label="Início" htmlFor="t-start" optional><Input id="t-start" name="start_date" type="date" /></Field>
              <Field label="Prazo" htmlFor="t-due" optional><Input id="t-due" name="due_date" type="date" /></Field>
              <Field label="Prioridade" htmlFor="t-prio"><NativeSelect id="t-prio" name="priority" defaultValue="normal">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
              {!!stages?.length && <Field label="Etapa" htmlFor="t-stage" optional><NativeSelect id="t-stage" name="stage_id" defaultValue=""><option value="">—</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>}
              {open.length > 0 && <Field label="Só começa depois de" htmlFor="t-dep" optional><NativeSelect id="t-dep" name="depends_on" defaultValue=""><option value="">—</option>{open.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></Field>}
              <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="is_milestone" className="size-4" /> Marco importante</label>
              <Field label="Observações" htmlFor="t-notes" optional className="sm:col-span-3"><Textarea id="t-notes" name="notes" maxLength={2000} className="min-h-16" /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      {can(ctx.role, "finance.manage") && tasks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Cronograma original</CardTitle>
            <CardDescription>As datas de cada tarefa ao ser criada ficam guardadas como “original”. Se o planejamento mudou de vez, salve as datas atuais como novo original. O motivo fica no histórico.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={resetBaselineAction} submitLabel="Salvar datas atuais como original" submitVariant="outline" className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <input type="hidden" name="project_id" value={id} />
              <Field label="Motivo" htmlFor="bl-reason" className="flex-1"><Input id="bl-reason" name="reason" required minLength={3} maxLength={300} placeholder="Ex.: replanejamento após atraso da fundação" /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">O cronograma é uma ferramenta de organização. A conclusão técnica de etapas construtivas deve ser validada pelo profissional responsável.</p>
    </div>
  );
}

function GanttView({ tasks, today }: { tasks: Task[]; today: string }) {
  const { start, end, bars } = ganttLayout(tasks);
  const base = ganttLayout(tasks.map((t) => ({ ...t, start_date: t.baseline_start, due_date: t.baseline_due })));
  if (!start || !end) return <EmptyState icon={GanttChart} title="Sem datas" description="Informe início e prazo nas tarefas para ver a linha do tempo." />;
  const s = Date.parse(start);
  const e = Date.parse(end);
  const todayPct = ((Date.parse(today) - s) / (e - s + 86_400_000)) * 100;
  const baseBy = new Map(base.bars.map((b) => [b.id, b]));
  // a linha de base usa a mesma escala quando cabe na janela
  const sameScale = base.start === start && base.end === end;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Linha do tempo</CardTitle>
        <CardDescription>{formatDate(start)} a {formatDate(end)}. Barra cheia = datas atuais{sameScale ? "; contorno = original" : ""}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {bars.map((b) => {
          const o = sameScale ? baseBy.get(b.id) : undefined;
          return (
            <div key={b.id} className="grid grid-cols-[minmax(7rem,12rem)_1fr] items-center gap-2 text-sm">
              <span className="truncate" title={b.name}>{b.is_milestone ? "◆ " : ""}{b.name}</span>
              <div className="relative h-7 rounded bg-surface-muted">
                {o && <div className="absolute top-0 h-7 rounded border-2 border-dashed border-muted-foreground/50" style={{ left: `${o.left}%`, width: `${o.width}%` }} aria-hidden />}
                <div className={cn("absolute top-1 h-5 overflow-hidden rounded", b.is_overdue ? "bg-danger/80" : b.status === "done" ? "bg-primary/50" : "bg-primary")} style={{ left: `${b.left}%`, width: `${b.width}%` }}
                  role="img" aria-label={`${b.name}: ${formatDate(b.start_date)} a ${formatDate(b.due_date)}, ${b.progress}%`}>
                  <div className="h-full bg-black/15" style={{ width: `${b.progress}%` }} />
                </div>
                {todayPct >= 0 && todayPct <= 100 && <div className="absolute inset-y-0 w-px bg-danger" style={{ left: `${todayPct}%` }} aria-hidden />}
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">Linha vermelha = hoje.</p>
      </CardContent>
    </Card>
  );
}
