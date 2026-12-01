import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { ENTRY_STATUS, type EntryStatus } from "@/domains/finance/constants";
import { formatQty, lineTotalCents, PO_STATUS } from "@/domains/purchases/quantity";
import { receivePurchaseOrderAction } from "@/domains/purchases/actions";
import { signedUrl } from "@/domains/files/signed";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { PrintButton } from "@/components/layout/print-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";
import { InvoiceUpload } from "@/components/files/bound-uploads";

export const metadata: Metadata = { title: "Pedido de compra" };

export default async function PurchaseOrderPage(props: PageProps<"/obras/[id]/compras/pedidos/[poId]">) {
  const { id, poId } = await props.params;
  const sp = await props.searchParams;
  if (!/^[0-9a-f-]{36}$/.test(poId)) notFound();
  const { ctx, supabase, project: p } = await requireProject(id);
  const { data: po } = await supabase.from("purchase_orders").select("*").eq("id", poId).eq("project_id", id).maybeSingle();
  if (!po) notFound();
  const [{ data: items }, { data: receipts }, { data: entries }, { data: supplier }, { data: ws }] = await Promise.all([
    supabase.from("purchase_order_items").select("*").eq("purchase_order_id", poId).order("description"),
    supabase.from("material_receipts").select("id, received_on, divergence, notes, material_receipt_items(purchase_order_item_id, quantity)").eq("purchase_order_id", poId).order("created_at"),
    supabase.from("v_entries").select("id, description, amount_cents, paid_cents, status, due_date").eq("purchase_order_id", poId).order("installment_number"),
    supabase.from("suppliers").select("name, phone, email, document").eq("id", po.supplier_id).maybeSingle(),
    supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).maybeSingle(),
  ]);
  const received = new Map<string, number>();
  for (const r of receipts ?? []) for (const ri of r.material_receipt_items ?? []) received.set(ri.purchase_order_item_id, (received.get(ri.purchase_order_item_id) ?? 0) + Number(ri.quantity));
  const canReceive = can(ctx.role, "purchases.write") && (po.status === "open" || po.status === "partially_received");
  const invoiceUrl = await signedUrl(supabase, po.invoice_path);
  const itemsCents = (items ?? []).reduce((s, i) => s + lineTotalCents(String(i.quantity), Number(i.unit_price_cents)), 0);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="print:hidden">
        <PageHeader title={`Pedido #${po.number}`} back={{ href: `/obras/${id}/compras`, label: "Compras" }} actions={<PrintButton label="Imprimir pedido" />} />
      </div>

      {typeof sp.novo === "string" && (
        <p role="status" className="rounded-lg bg-primary-soft p-3 text-sm text-primary-soft-foreground print:hidden">
          {sp.novo === "none" ? "Pedido criado." : sp.novo === "paid" ? "Pedido criado e pagamento registrado no financeiro." : "Pedido criado e conta a pagar registrada no financeiro."}
        </p>
      )}

      <article className="space-y-4 rounded-lg border bg-surface p-5 print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-3 border-b pb-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Pedido de compra · {ws?.name}</p>
            <h1 className="text-xl font-semibold">Pedido #{po.number}</h1>
            <p className="text-sm text-muted-foreground">Obra: {p.name}{p.address_line ? ` · Entrega: ${[p.address_line, p.city, p.state].filter(Boolean).join(", ")}` : ""}</p>
          </div>
          <div className="text-right text-sm">
            <Badge variant={po.status === "received" ? "default" : "accent"}>{PO_STATUS[po.status as keyof typeof PO_STATUS]}</Badge>
            <p className="mt-1 text-muted-foreground">Emitido em {formatDate(po.created_at)}</p>
            {po.expected_delivery && <p className="text-muted-foreground">Entrega prevista {formatDate(po.expected_delivery)}</p>}
          </div>
        </header>
        <section className="text-sm">
          <p className="font-medium">{supplier?.name}</p>
          <p className="text-muted-foreground">{[supplier?.document, supplier?.phone, supplier?.email].filter(Boolean).join(" · ")}</p>
        </section>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Item</th><th className="py-1 text-right">Qtd.</th><th className="py-1 text-right">Recebido</th><th className="py-1 text-right">Preço un.</th><th className="py-1 text-right">Total</th></tr></thead>
          <tbody className="divide-y">
            {(items ?? []).map((i) => (
              <tr key={i.id}>
                <td className="py-1.5">{i.description}</td>
                <td className="py-1.5 text-right tabular-nums">{formatQty(i.quantity)} {i.unit}</td>
                <td className="py-1.5 text-right tabular-nums">{formatQty(received.get(i.id) ?? 0)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatBRL(i.unit_price_cents)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatBRL(lineTotalCents(String(i.quantity), Number(i.unit_price_cents)))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            <tr><td colSpan={4} className="pt-2 text-right text-muted-foreground">Itens</td><td className="pt-2 text-right tabular-nums">{formatBRL(itemsCents)}</td></tr>
            {Number(po.discount_cents) > 0 && <tr><td colSpan={4} className="text-right text-muted-foreground">Desconto</td><td className="text-right tabular-nums">− {formatBRL(po.discount_cents)}</td></tr>}
            {Number(po.freight_cents) > 0 && <tr><td colSpan={4} className="text-right text-muted-foreground">Frete</td><td className="text-right tabular-nums">+ {formatBRL(po.freight_cents)}</td></tr>}
            <tr className="font-semibold"><td colSpan={4} className="text-right">Total</td><td className="text-right tabular-nums">{formatBRL(po.total_cents)}</td></tr>
          </tfoot>
        </table>
      </article>

      <div className="grid gap-4 print:hidden lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Financeiro do pedido</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {!entries?.length ? (
              <p className="text-muted-foreground">Este pedido não foi lançado no financeiro.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {entries.map((e) => (
                  <li key={e.id}><Link href={`/financeiro/${e.id}`} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-muted">
                    <span className="flex-1">{e.description}{e.due_date && <span className="block text-xs text-muted-foreground">Vence {formatDate(e.due_date)}</span>}</span>
                    <Badge variant="neutral">{ENTRY_STATUS[e.status as EntryStatus]}</Badge>
                    <span className="tabular-nums">{formatBRL(e.amount_cents)}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Nota fiscal</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3 text-sm">
            {invoiceUrl ? <a href={invoiceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary"><FileText className="size-4" aria-hidden />Ver nota fiscal</a> : <span className="text-muted-foreground">Nenhuma nota anexada.</span>}
            {can(ctx.role, "purchases.write") && <InvoiceUpload workspaceId={ctx.workspaceId} projectId={id} poId={poId} hasInvoice={!!invoiceUrl} />}
          </CardContent>
        </Card>
      </div>

      {canReceive && (
        <Card className="print:hidden">
          <CardHeader><CardTitle>Registrar recebimento</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={receivePurchaseOrderAction} submitLabel="Confirmar recebimento" className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="project_id" value={id} />
              <input type="hidden" name="purchase_order_id" value={poId} />
              <fieldset className="space-y-2 sm:col-span-2">
                <legend className="mb-1 text-sm font-medium">Quantidade que chegou agora</legend>
                {(items ?? []).map((i) => {
                  const left = Number(i.quantity) - (received.get(i.id) ?? 0);
                  return (
                    <div key={i.id} className="grid grid-cols-[1fr_8rem] items-center gap-2 text-sm">
                      <label htmlFor={`recv_${i.id}`}>{i.description} <span className="text-muted-foreground">(faltam {formatQty(Math.max(left, 0).toFixed(3))} {i.unit})</span></label>
                      <Input id={`recv_${i.id}`} name={`recv_${i.id}`} inputMode="decimal" disabled={left <= 0} placeholder={left > 0 ? formatQty(left.toFixed(3)) : "completo"} />
                    </div>
                  );
                })}
              </fieldset>
              <Field label="Data do recebimento" htmlFor="rc-date"><Input id="rc-date" name="received_on" type="date" defaultValue={todayISO()} /></Field>
              <Field label="Divergência" htmlFor="rc-div" optional hint="Ex.: veio 1 saco rasgado, faltou areia."><Input id="rc-div" name="divergence" maxLength={1000} /></Field>
              <Field label="Observações" htmlFor="rc-notes" optional className="sm:col-span-2"><Textarea id="rc-notes" name="notes" maxLength={1000} /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      {!!receipts?.length && (
        <Card className="print:hidden">
          <CardHeader><CardTitle>Recebimentos</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {receipts.map((r) => (
                <li key={r.id} className="py-2">
                  <p className="font-medium">{formatDate(r.received_on)} · {r.material_receipt_items?.length ?? 0} item(ns)</p>
                  {r.divergence && <p className="text-danger">Divergência: {r.divergence}</p>}
                  {r.notes && <p className="text-muted-foreground">{r.notes}</p>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
