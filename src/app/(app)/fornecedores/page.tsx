import type { Metadata } from "next";
import { Archive, ArchiveRestore, Mail, Phone, Truck } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { createSupplierAction, setSupplierArchivedAction } from "@/domains/suppliers/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fornecedores" };

export default async function SuppliersPage(props: PageProps<"/fornecedores">) {
  const sp = await props.searchParams;
  const showArchived = sp.arquivados === "1";
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  let q = supabase.from("suppliers").select("*").eq("workspace_id", ctx.workspaceId).order("name");
  if (!showArchived) q = q.is("archived_at", null);
  const [{ data: suppliers }, { data: spent }] = await Promise.all([
    q,
    supabase.from("v_entries").select("supplier_id, amount_cents, status").eq("workspace_id", ctx.workspaceId).eq("kind", "expense").not("supplier_id", "is", null),
  ]);
  const totals = new Map<string, number>();
  for (const e of spent ?? []) {
    if (e.status === "cancelled" || e.status === "reversed" || !e.supplier_id) continue;
    totals.set(e.supplier_id, (totals.get(e.supplier_id) ?? 0) + Number(e.amount_cents));
  }
  const write = can(ctx.role, "purchases.write");

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Fornecedores" description="Lojas, depósitos e prestadores com quem você compra." />
      {write && (
        <Card>
          <CardHeader><CardTitle>Novo fornecedor</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={createSupplierAction} submitLabel="Cadastrar fornecedor" className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome" htmlFor="sup-name"><Input id="sup-name" name="name" required maxLength={120} placeholder="Ex.: Depósito São José" /></Field>
              <Field label="Ramo" htmlFor="sup-cat" optional><Input id="sup-cat" name="category" maxLength={60} placeholder="Ex.: Materiais básicos" /></Field>
              <Field label="Telefone/WhatsApp" htmlFor="sup-phone" optional><Input id="sup-phone" name="phone" type="tel" maxLength={32} /></Field>
              <Field label="Contato" htmlFor="sup-contact" optional><Input id="sup-contact" name="contact_name" maxLength={120} placeholder="Com quem falar" /></Field>
              <Field label="E-mail" htmlFor="sup-email" optional><Input id="sup-email" name="email" type="email" /></Field>
              <Field label="CPF/CNPJ" htmlFor="sup-doc" optional><Input id="sup-doc" name="document" maxLength={20} /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end text-sm">
        <a className="text-primary underline-offset-4 hover:underline" href={showArchived ? "/fornecedores" : "/fornecedores?arquivados=1"}>
          {showArchived ? "Esconder arquivados" : "Mostrar arquivados"}
        </a>
      </div>

      {!suppliers?.length ? (
        <EmptyState icon={Truck} title="Nenhum fornecedor ainda" description="Fornecedores também são criados automaticamente quando você informa a loja em uma despesa ou cotação." />
      ) : (
        <Card>
          <ul className="divide-y">
            {suppliers.map((s) => (
              <li key={s.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3", s.archived_at && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{s.name}{s.archived_at && <span className="ml-2 text-xs text-muted-foreground">(arquivado)</span>}</p>
                  <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {s.category && <span>{s.category}</span>}
                    {s.contact_name && <span>{s.contact_name}</span>}
                    {s.phone && <a className="inline-flex items-center gap-1 hover:text-foreground" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}><Phone className="size-3" aria-hidden />{s.phone}</a>}
                    {s.email && <a className="inline-flex items-center gap-1 hover:text-foreground" href={`mailto:${s.email}`}><Mail className="size-3" aria-hidden />{s.email}</a>}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-muted-foreground" title="Total de despesas registradas com este fornecedor">{formatBRL(totals.get(s.id) ?? 0)}</span>
                {write && (
                  <ActionButton variant="ghost" size="icon" aria-label={s.archived_at ? `Reativar ${s.name}` : `Arquivar ${s.name}`} action={setSupplierArchivedAction.bind(null, s.id, !s.archived_at)}>
                    {s.archived_at ? <ArchiveRestore /> : <Archive />}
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
