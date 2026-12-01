import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, Receipt, Upload } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { ENTRY_KINDS, ENTRY_SOURCES, ENTRY_STATUS, type EntryKind, type EntryStatus } from "@/domains/finance/constants";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FinanceFilters } from "@/components/finance/filters";

export const metadata: Metadata = { title: "Financeiro" };

const UUID = /^[0-9a-f-]{36}$/;
const STATUS_GROUPS: Record<string, string[]> = {
  open: ["pending", "overdue", "partially_paid"],
  overdue: ["overdue"],
  paid: ["paid", "settled"],
  closed: ["cancelled", "reversed"],
};

export default async function FinancePage({ searchParams }: PageProps<"/financeiro">) {
  const ctx = await requireWorkspace();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const obra = str("obra") && UUID.test(str("obra")!) ? str("obra") : undefined;
  const categoria = str("categoria") && UUID.test(str("categoria")!) ? str("categoria") : undefined;
  const tipo = str("tipo") && str("tipo")! in ENTRY_KINDS ? str("tipo") : undefined;
  const status = str("status") && str("status")! in STATUS_GROUPS ? str("status") : undefined;
  const de = str("de") && /^\d{4}-\d{2}-\d{2}$/.test(str("de")!) ? str("de") : undefined;
  const ate = str("ate") && /^\d{4}-\d{2}-\d{2}$/.test(str("ate")!) ? str("ate") : undefined;

  const supabase = await createClient();
  let q = supabase.from("v_entries")
    .select("id, description, amount_cents, paid_cents, open_cents, kind, status, competence_date, due_date, project_id, source, category_id")
    .eq("workspace_id", ctx.workspaceId)
    .order("competence_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (obra) q = q.eq("project_id", obra);
  if (categoria) q = q.eq("category_id", categoria);
  if (tipo) q = q.eq("kind", tipo as EntryKind);
  if (status) q = q.in("status", STATUS_GROUPS[status]!);
  if (de) q = q.gte("competence_date", de);
  if (ate) q = q.lte("competence_date", ate);

  const [{ data: entries }, { data: projects }, { data: categories }] = await Promise.all([
    q,
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).order("created_at"),
    supabase.from("finance_categories").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("name"),
  ]);
  const list = entries ?? [];
  const expenses = list.filter((e) => e.kind === "expense" && !["cancelled", "reversed"].includes(e.status ?? ""));
  const totalCommitted = expenses.reduce((a, e) => a + Number(e.amount_cents), 0);
  const totalPaid = expenses.reduce((a, e) => a + Number(e.paid_cents), 0);
  const pName = (id: string | null) => projects?.find((p) => p.id === id)?.name ?? "";
  const exportQs = new URLSearchParams(Object.entries({ obra, categoria, tipo, status, de, ate }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div>
      <PageHeader title="Financeiro" description="Despesas, contas a pagar, aportes e pagamentos."
        actions={<>
          {can(ctx.role, "finance.write") && <Button asChild variant="outline"><Link href="/financeiro/importar"><Upload /> <span className="hidden sm:inline">Importar</span></Link></Button>}
          <Button asChild variant="outline"><a href={`/api/export/financeiro${exportQs ? `?${exportQs}` : ""}`}><Download /> <span className="hidden sm:inline">Exportar CSV</span></a></Button>
          {can(ctx.role, "finance.write") && <Button asChild><Link href={`/financeiro/novo${obra ? `?obra=${obra}` : ""}`}><Plus /> Novo</Link></Button>}
        </>} />
      <FinanceFilters projects={projects ?? []} categories={categories ?? []} values={{ obra, categoria, tipo, status, de, ate }} />
      <div className="my-4 grid grid-cols-3 gap-3 text-sm">
        <Card className="p-3"><p className="text-xs text-muted-foreground">Despesas (filtro)</p><p className="font-semibold tabular-nums">{formatBRL(totalCommitted)}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">Pago</p><p className="font-semibold tabular-nums">{formatBRL(totalPaid)}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">Em aberto</p><p className="font-semibold tabular-nums">{formatBRL(totalCommitted - totalPaid)}</p></Card>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Receipt} title="Nenhum lançamento encontrado" description="Registre gastos, contas a pagar e aportes da sua obra."
          action={can(ctx.role, "finance.write") ? <Button asChild><Link href="/financeiro/novo">Registrar lançamento</Link></Button> : undefined} />
      ) : (
        <Card>
          <ul className="divide-y">
            {list.map((e) => (
              <li key={e.id}>
                <Link href={`/financeiro/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{e.description}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {ENTRY_KINDS[e.kind as EntryKind]} · {formatDate(e.competence_date)}{e.due_date && e.status !== "paid" ? ` · vence ${formatDate(e.due_date)}` : ""}
                      {!obra && e.project_id ? ` · ${pName(e.project_id)}` : ""}
                      {e.source !== "app" ? ` · via ${ENTRY_SOURCES[e.source as keyof typeof ENTRY_SOURCES]}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block font-semibold tabular-nums ${e.kind !== "expense" ? "text-primary" : ""} ${["cancelled", "reversed"].includes(e.status ?? "") ? "line-through opacity-60" : ""}`}>
                      {e.kind !== "expense" ? "+" : ""}{formatBRL(e.amount_cents)}
                    </span>
                    <StatusBadge status={e.status as EntryStatus} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: EntryStatus }) {
  const variant = status === "overdue" ? "danger" : status === "paid" || status === "settled" ? "default" : status === "partially_paid" || status === "pending" ? "accent" : "neutral";
  return <Badge variant={variant}>{ENTRY_STATUS[status]}</Badge>;
}
