import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { ENTRY_KINDS, ENTRY_SOURCES, ENTRY_STATUS, PAYMENT_METHODS, type EntryKind, type EntryStatus, type PaymentMethod } from "@/domains/finance/constants";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PaymentForm, CloseEntryForm } from "@/components/finance/entry-actions";
import { ReceiptUpload } from "@/components/files/bound-uploads";
import { signedUrl } from "@/domains/files/signed";
import { EntryHistory } from "@/components/finance/entry-history";

export const metadata: Metadata = { title: "Lançamento" };

export default async function EntryPage({ params }: PageProps<"/financeiro/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: e } = await supabase.from("v_entries").select("*").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!e) notFound();
  const [{ data: payments }, { data: project }, { data: category }, { data: stage }, { data: supplier }, { data: accounts }, { data: siblings }] = await Promise.all([
    supabase.from("entry_payments").select("id, amount_cents, paid_on, method, reversed_at, reversal_reason").eq("entry_id", id).order("paid_on"),
    e.project_id ? supabase.from("projects").select("id, name").eq("id", e.project_id).maybeSingle() : Promise.resolve({ data: null }),
    e.category_id ? supabase.from("finance_categories").select("name").eq("id", e.category_id).maybeSingle() : Promise.resolve({ data: null }),
    e.stage_id ? supabase.from("project_stages").select("name").eq("id", e.stage_id).maybeSingle() : Promise.resolve({ data: null }),
    e.supplier_id ? supabase.from("suppliers").select("name").eq("id", e.supplier_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("finance_accounts").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
    e.installment_group_id ? supabase.from("v_entries").select("id, installment_number, amount_cents, status, due_date").eq("installment_group_id", e.installment_group_id).order("installment_number") : Promise.resolve({ data: null }),
  ]);
  const status = e.status as EntryStatus;
  const closed = status === "cancelled" || status === "reversed";
  const paidPct = Number(e.amount_cents) ? Math.floor((Number(e.paid_cents) * 100) / Number(e.amount_cents)) : 0;
  const hasPayments = (payments ?? []).some((p) => !p.reversed_at);
  const receiptUrl = await signedUrl(supabase, e.receipt_path);

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title={e.description!} back={{ href: e.project_id ? `/financeiro?obra=${e.project_id}` : "/financeiro", label: "Financeiro" }} />
      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">{ENTRY_KINDS[e.kind as EntryKind]}</p>
              <p className={`text-3xl font-semibold tabular-nums ${closed ? "line-through opacity-60" : ""}`}>{formatBRL(e.amount_cents)}</p>
            </div>
            <Badge variant={status === "overdue" ? "danger" : status === "paid" ? "default" : closed ? "neutral" : "accent"}>{ENTRY_STATUS[status]}</Badge>
          </div>
          {!closed && e.kind !== "transfer" && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm"><span>Pago {formatBRL(e.paid_cents)}</span><span className="text-muted-foreground">Em aberto {formatBRL(e.open_cents)}</span></div>
              <Progress value={paidPct} label="Percentual pago" />
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <Item k="Obra" v={project?.name} />
            <Item k="Categoria" v={category?.name} />
            <Item k="Etapa" v={stage?.name} />
            <Item k="Fornecedor" v={supplier?.name} />
            <Item k="Data" v={formatDate(e.competence_date)} />
            <Item k="Vencimento" v={formatDate(e.due_date)} />
            <Item k="Forma" v={e.payment_method ? PAYMENT_METHODS[e.payment_method as PaymentMethod] : undefined} />
            <Item k="Origem" v={ENTRY_SOURCES[e.source as keyof typeof ENTRY_SOURCES]} />
            {e.installment_number && <Item k="Parcela" v={`${e.installment_number} de ${e.installment_total}`} />}
          </dl>
          {e.notes && <p className="rounded-md bg-surface-muted p-3 text-sm">{e.notes}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {receiptUrl && <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary underline">Ver comprovante</a>}
            {!closed && can(ctx.role, "finance.write") && <ReceiptUpload workspaceId={ctx.workspaceId} projectId={e.project_id} entryId={e.id!} hasReceipt={!!e.receipt_path} />}
          </div>
          {closed && <p className="rounded-md bg-surface-muted p-3 text-sm">{status === "reversed" ? `Estornado: ${e.reversal_reason}` : `Cancelado: ${e.cancel_reason}`}</p>}
        </CardContent>
      </Card>

      {siblings && siblings.length > 1 && (
        <Card>
          <CardHeader><CardTitle>Parcelas</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {siblings.map((s) => (
                <li key={s.id} className="flex justify-between py-2">
                  <a href={`/financeiro/${s.id}`} className={s.id === e.id ? "font-semibold" : "text-primary"}>{s.installment_number}ª · vence {formatDate(s.due_date)}</a>
                  <span className="tabular-nums">{formatBRL(s.amount_cents)} · {ENTRY_STATUS[s.status as EntryStatus]}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>{e.kind === "expense" ? "Pagamentos" : "Recebimentos"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {!payments?.length ? <p className="text-sm text-muted-foreground">Nenhum registrado.</p> : (
            <ul className="divide-y text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between py-2">
                  <span>{formatDate(p.paid_on)}{p.method ? ` · ${PAYMENT_METHODS[p.method as PaymentMethod]}` : ""}{p.reversed_at ? " · estornado" : ""}</span>
                  <span className={`tabular-nums ${p.reversed_at ? "line-through opacity-60" : "font-medium"}`}>{formatBRL(p.amount_cents)}</span>
                </li>
              ))}
            </ul>
          )}
          {!closed && Number(e.open_cents) > 0 && can(ctx.role, "finance.write") && (
            <PaymentForm entryId={e.id!} openCents={Number(e.open_cents)} today={todayISO()} accounts={accounts ?? []} />
          )}
        </CardContent>
      </Card>

      {can(ctx.role, "audit.read") && <EntryHistory entryId={e.id!} />}

      {!closed && can(ctx.role, "finance.write") && (
        <CloseEntryForm entryId={e.id!} mode={hasPayments ? "reverse" : "cancel"} allowed={hasPayments ? can(ctx.role, "budget.revise") : true} />
      )}
    </div>
  );
}

function Item({ k, v }: { k: string; v?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="font-medium">{v || "—"}</dd>
    </div>
  );
}
