import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, HardHat } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { centsToInput, formatBRL } from "@/domains/money/money";
import { PAYMENT_METHODS } from "@/domains/finance/constants";
import { payAttendanceAction } from "@/domains/labor/actions";
import { todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";
import { AttendanceCell } from "@/components/labor/attendance-cell";

export const metadata: Metadata = { title: "Equipe da obra" };

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function mondayOf(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}
const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default async function TeamPage(props: PageProps<"/obras/[id]/equipe">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const { ctx, supabase, project: p } = await requireProject(id);
  const today = todayISO();
  const week = mondayOf(typeof sp.semana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? sp.semana : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));

  const [{ data: workers }, { data: weekAtt }, { data: unpaid }, { data: accounts }] = await Promise.all([
    supabase.from("workers").select("id, name, trade, daily_rate_cents, pix_key").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("name"),
    supabase.from("worker_attendance").select("id, worker_id, work_date, status, payment_entry_id").eq("project_id", id).gte("work_date", days[0]!).lte("work_date", days[6]!),
    supabase.from("worker_attendance").select("id, worker_id, work_date, status").eq("project_id", id).is("payment_entry_id", null).neq("status", "absent").order("work_date"),
    supabase.from("finance_accounts").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
  ]);
  const att = new Map((weekAtt ?? []).map((a) => [`${a.worker_id}|${a.work_date}`, a]));
  const write = can(ctx.role, "labor.write");
  const canPay = write && can(ctx.role, "finance.write");
  const unpaidBy = new Map<string, { ids: string[]; full: number; half: number; first: string; last: string }>();
  for (const a of unpaid ?? []) {
    const u = unpaidBy.get(a.worker_id) ?? { ids: [], full: 0, half: 0, first: a.work_date, last: a.work_date };
    u.ids.push(a.id);
    if (a.status === "half_day") u.half++;
    else u.full++;
    u.last = a.work_date;
    unpaidBy.set(a.worker_id, u);
  }
  const fmt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Equipe" description={p.name} back={{ href: `/obras/${id}`, label: p.name }} />
      <ProjectNav projectId={id} active="team" />

      {!workers?.length ? (
        <EmptyState icon={HardHat} title="Nenhum profissional cadastrado" description="Cadastre os profissionais em Mão de obra para marcar presença aqui."
          action={<Link className="font-medium text-primary underline" href="/mao-de-obra">Ir para Mão de obra</Link>} />
      ) : (
        <>
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Presença da semana</CardTitle>
                <CardDescription>Toque no dia para marcar: P = presente, ½ = meia diária, F = faltou. Dias pagos ficam travados.</CardDescription>
              </div>
              <div className="flex items-center gap-1">
                <Link aria-label="Semana anterior" href={`?semana=${addDays(week, -7)}`} className="inline-flex size-10 items-center justify-center rounded-md border hover:bg-surface-muted"><ChevronLeft className="size-4" /></Link>
                <span className="px-2 text-sm tabular-nums">{fmt(days[0]!)} – {fmt(days[6]!)}</span>
                <Link aria-label="Próxima semana" href={`?semana=${addDays(week, 7)}`} className="inline-flex size-10 items-center justify-center rounded-md border hover:bg-surface-muted"><ChevronRight className="size-4" /></Link>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="p-1 text-left">Profissional</th>
                    {days.map((d, i) => <th key={d} className={d === today ? "p-1 text-primary" : "p-1"}>{WD[i]}<br />{fmt(d)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {workers.map((w) => (
                    <tr key={w.id}>
                      <th scope="row" className="p-1 text-left font-medium">{w.name}<span className="block text-xs font-normal text-muted-foreground">{w.trade}</span></th>
                      {days.map((d, i) => {
                        const a = att.get(`${w.id}|${d}`);
                        return (
                          <td key={d} className="p-1 text-center">
                            <AttendanceCell projectId={id} workerId={w.id} workerName={w.name} date={d} dateLabel={`${WD[i]} ${fmt(d)}`}
                              status={(a?.status as "present" | "half_day" | "absent" | undefined) ?? "none"} paid={!!a?.payment_entry_id} disabled={!write || d > today} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Diárias a pagar</CardTitle>
              <CardDescription>Cada diária só pode ser paga uma vez. O pagamento entra no financeiro como despesa de mão de obra.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!unpaidBy.size ? <p className="text-sm text-muted-foreground">Nenhuma diária pendente.</p> : workers.filter((w) => unpaidBy.has(w.id)).map((w) => {
                const u = unpaidBy.get(w.id)!;
                const rate = Number(w.daily_rate_cents ?? 0);
                const suggested = rate * u.full + Math.round(rate / 2) * u.half;
                return (
                  <div key={w.id} className="rounded-lg border p-4">
                    <p className="font-medium">{w.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {u.full} diária(s){u.half ? ` + ${u.half} meia(s)` : ""} de {fmt(u.first)} a {fmt(u.last)}
                      {rate ? ` · ${formatBRL(rate)}/dia = ${formatBRL(suggested)}` : " · diária não cadastrada"}
                      {w.pix_key ? ` · Pix: ${w.pix_key}` : ""}
                    </p>
                    {canPay && (
                      <ActionForm action={payAttendanceAction} submitLabel="Registrar pagamento" className="mt-3 grid gap-3 sm:grid-cols-4 sm:items-end">
                        <input type="hidden" name="project_id" value={id} />
                        <input type="hidden" name="worker_id" value={w.id} />
                        <input type="hidden" name="attendance_ids" value={u.ids.join(",")} />
                        <Field label="Valor (R$)" htmlFor={`pa-${w.id}`}><Input id={`pa-${w.id}`} name="amount" required inputMode="decimal" defaultValue={suggested ? centsToInput(suggested) : ""} /></Field>
                        <Field label="Situação" htmlFor={`pp-${w.id}`}>
                          <NativeSelect id={`pp-${w.id}`} name="paid" defaultValue="yes"><option value="yes">Já paguei</option><option value="no">Vou pagar depois</option></NativeSelect>
                        </Field>
                        <Field label="Data" htmlFor={`pd-${w.id}`}><Input id={`pd-${w.id}`} name="paid_on" type="date" required defaultValue={today} /></Field>
                        <Field label="Forma" htmlFor={`pm-${w.id}`}>
                          <NativeSelect id={`pm-${w.id}`} name="method" defaultValue="pix">{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect>
                        </Field>
                        {!!accounts?.length && (
                          <Field label="Conta" htmlFor={`pc-${w.id}`} optional>
                            <NativeSelect id={`pc-${w.id}`} name="account_id" defaultValue=""><option value="">—</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>
                          </Field>
                        )}
                      </ActionForm>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
