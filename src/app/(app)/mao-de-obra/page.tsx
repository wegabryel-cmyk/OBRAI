import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ArchiveRestore, HardHat, Phone } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { ACTIVE_STATUSES } from "@/domains/projects/constants";
import { createWorkerAction, setWorkerArchivedAction } from "@/domains/labor/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mão de obra" };

export default async function WorkersPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const [{ data: workers }, { data: projects }, { data: paid }] = await Promise.all([
    supabase.from("workers").select("*").eq("workspace_id", ctx.workspaceId).order("archived_at", { nullsFirst: true }).order("name"),
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).in("status", ACTIVE_STATUSES).order("created_at"),
    supabase.from("v_entries").select("worker_id, paid_cents, status").eq("workspace_id", ctx.workspaceId).not("worker_id", "is", null),
  ]);
  const paidBy = new Map<string, number>();
  for (const e of paid ?? []) if (e.worker_id && e.status !== "reversed") paidBy.set(e.worker_id, (paidBy.get(e.worker_id) ?? 0) + Number(e.paid_cents));
  const write = can(ctx.role, "labor.write");

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Mão de obra" description="Pedreiros, ajudantes, eletricistas e outros profissionais da obra." />

      {!!projects?.length && (
        <Card>
          <CardHeader>
            <CardTitle>Presença e pagamento de diárias</CardTitle>
            <CardDescription>Marque os dias trabalhados e pague as diárias pela obra.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {projects.map((p) => <Link key={p.id} href={`/obras/${p.id}/equipe`} className="rounded-full border px-3 py-2 text-sm hover:bg-surface-muted">{p.name}</Link>)}
          </CardContent>
        </Card>
      )}

      {write && (
        <Card>
          <CardHeader><CardTitle>Cadastrar profissional</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={createWorkerAction} submitLabel="Cadastrar" className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome" htmlFor="w-name"><Input id="w-name" name="name" required maxLength={120} /></Field>
              <Field label="Função" htmlFor="w-trade" optional><Input id="w-trade" name="trade" maxLength={60} placeholder="Ex.: Pedreiro" /></Field>
              <Field label="Valor da diária (R$)" htmlFor="w-rate" optional><Input id="w-rate" name="daily_rate" inputMode="decimal" placeholder="0,00" /></Field>
              <Field label="Telefone/WhatsApp" htmlFor="w-phone" optional><Input id="w-phone" name="phone" type="tel" maxLength={32} /></Field>
              <Field label="Chave Pix" htmlFor="w-pix" optional><Input id="w-pix" name="pix_key" maxLength={120} /></Field>
              <Field label="CPF" htmlFor="w-doc" optional hint="Guarde só se precisar para recibos."><Input id="w-doc" name="document" maxLength={20} /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      {!workers?.length ? (
        <EmptyState icon={HardHat} title="Nenhum profissional cadastrado" description="Cadastre quem trabalha na obra para controlar presença e pagamentos." />
      ) : (
        <Card>
          <ul className="divide-y">
            {workers.map((w) => (
              <li key={w.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3", w.archived_at && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{w.name}{w.archived_at && <span className="ml-2 text-xs text-muted-foreground">(arquivado)</span>}</p>
                  <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {w.trade && <span>{w.trade}</span>}
                    {w.daily_rate_cents !== null && <span>Diária {formatBRL(w.daily_rate_cents)}</span>}
                    {w.phone && <a className="inline-flex items-center gap-1 hover:text-foreground" href={`tel:${w.phone.replace(/[^\d+]/g, "")}`}><Phone className="size-3" aria-hidden />{w.phone}</a>}
                    {w.pix_key && <span>Pix: {w.pix_key}</span>}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-muted-foreground" title="Total já pago">{formatBRL(paidBy.get(w.id) ?? 0)} pagos</span>
                {write && (
                  <ActionButton variant="ghost" size="icon" aria-label={w.archived_at ? `Reativar ${w.name}` : `Arquivar ${w.name}`} action={setWorkerArchivedAction.bind(null, w.id, !w.archived_at)}>
                    {w.archived_at ? <ArchiveRestore /> : <Archive />}
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
