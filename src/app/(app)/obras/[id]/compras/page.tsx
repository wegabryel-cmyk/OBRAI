import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, PackageCheck, Trophy, X } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { PAYMENT_METHODS } from "@/domains/finance/constants";
import { formatQty, PO_STATUS, PRIORITY, SHOPPING_STATUS, UNITS } from "@/domains/purchases/quantity";
import {
  addShoppingItemAction,
  cancelShoppingItemAction,
  createPurchaseOrderAction,
  createQuotationAction,
  rejectQuotationAction,
} from "@/domains/purchases/actions";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Compras" };

const OPEN_ITEM = ["pending", "quoting", "approved"];

export default async function PurchasesPage(props: PageProps<"/obras/[id]/compras">) {
  const { id } = await props.params;
  const { ctx, supabase, project: p } = await requireProject(id);
  const [{ data: items }, { data: quotes }, { data: qitems }, { data: orders }, { data: suppliers }, { data: stages }, { data: accounts }] = await Promise.all([
    supabase.from("shopping_items").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("v_quotation_totals").select("*").eq("project_id", id).eq("status", "open").order("total_cents"),
    supabase.from("quotation_items").select("quotation_id, shopping_item_id, quantity, unit_price_cents, quotations!inner(project_id, status)").eq("quotations.project_id", id).eq("quotations.status", "open"),
    supabase.from("purchase_orders").select("id, number, status, total_cents, expected_delivery, created_at, supplier_id").eq("project_id", id).order("number", { ascending: false }),
    supabase.from("suppliers").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("name"),
    supabase.from("project_stages").select("id, name").eq("project_id", id).order("position"),
    supabase.from("finance_accounts").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("created_at"),
  ]);
  const write = can(ctx.role, "purchases.write");
  const supplierName = new Map((suppliers ?? []).map((s) => [s.id, s.name]));
  // fornecedores arquivados ainda aparecem em pedidos antigos
  const missing = [...new Set([...(quotes ?? []).map((q) => q.supplier_id), ...(orders ?? []).map((o) => o.supplier_id)].filter((s): s is string => !!s && !supplierName.has(s)))];
  if (missing.length) {
    const { data } = await supabase.from("suppliers").select("id, name").in("id", missing);
    for (const s of data ?? []) supplierName.set(s.id, s.name);
  }
  const openItems = (items ?? []).filter((i) => OPEN_ITEM.includes(i.status));
  const itemName = new Map((items ?? []).map((i) => [i.id, i]));
  const best = quotes?.[0];
  // menor preço unitário por item entre as cotações abertas
  const priceBy = new Map<string, Map<string, number>>();
  for (const qi of qitems ?? []) {
    if (!priceBy.has(qi.shopping_item_id)) priceBy.set(qi.shopping_item_id, new Map());
    priceBy.get(qi.shopping_item_id)!.set(qi.quotation_id, Number(qi.unit_price_cents));
  }
  const quotedItems = [...priceBy.keys()].filter((k) => itemName.has(k));

  return (
    <div className="space-y-6">
      <PageHeader title="Compras" description={p.name} back={{ href: `/obras/${id}`, label: p.name }} />
      <ProjectNav projectId={id} active="purchases" />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ClipboardList className="size-5 text-primary" aria-hidden /> Lista de compras</CardTitle>
          <CardDescription>Anote o que precisa ser comprado. Depois registre as cotações e escolha a melhor.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {write && (
            <ActionForm action={addShoppingItemAction} submitLabel="Adicionar à lista" className="grid gap-3 sm:grid-cols-6 sm:items-end">
              <input type="hidden" name="project_id" value={id} />
              <Field label="Material" htmlFor="si-name" className="sm:col-span-2"><Input id="si-name" name="name" required maxLength={120} placeholder="Ex.: Cimento CP-II 50kg" /></Field>
              <Field label="Quantidade" htmlFor="si-qty"><Input id="si-qty" name="quantity" required inputMode="decimal" placeholder="10" /></Field>
              <Field label="Unidade" htmlFor="si-unit">
                <Input id="si-unit" name="unit" required defaultValue="un" list="units" maxLength={12} />
                <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
              </Field>
              <Field label="Prioridade" htmlFor="si-prio">
                <NativeSelect id="si-prio" name="priority" defaultValue="normal">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect>
              </Field>
              <Field label="Precisa até" htmlFor="si-need" optional><Input id="si-need" name="needed_by" type="date" /></Field>
              {!!stages?.length && (
                <Field label="Etapa" htmlFor="si-stage" optional className="sm:col-span-2">
                  <NativeSelect id="si-stage" name="stage_id" defaultValue=""><option value="">Sem etapa</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect>
                </Field>
              )}
            </ActionForm>
          )}
          {!items?.length ? (
            <p className="text-sm text-muted-foreground">A lista está vazia.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {items.map((i) => (
                <li key={i.id} className={cn("flex flex-wrap items-center gap-2 px-3 py-2 text-sm", i.status === "cancelled" && "opacity-50")}>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{i.name}</span> · {formatQty(i.quantity)} {i.unit}
                    {i.needed_by && <span className="block text-xs text-muted-foreground">Precisa até {formatDate(i.needed_by)}</span>}
                  </span>
                  {(i.priority === "high" || i.priority === "urgent") && <Badge variant="danger">{PRIORITY[i.priority as keyof typeof PRIORITY]}</Badge>}
                  <Badge variant={i.status === "received" ? "default" : i.status === "cancelled" ? "outline" : "neutral"}>{SHOPPING_STATUS[i.status as keyof typeof SHOPPING_STATUS]}</Badge>
                  {write && OPEN_ITEM.includes(i.status) && (
                    <ActionButton variant="ghost" size="icon" aria-label={`Cancelar ${i.name}`} confirm={`Cancelar "${i.name}" da lista?`} action={cancelShoppingItemAction.bind(null, id, i.id)}><X /></ActionButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cotações</CardTitle>
          <CardDescription>Total = Σ (quantidade × preço) − desconto + frete. A cotação com menor total aparece primeiro.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!quotes?.length ? (
            <p className="text-sm text-muted-foreground">Nenhuma cotação aberta.</p>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {quotes.map((q) => (
                  <div key={q.quotation_id} className={cn("space-y-3 rounded-lg border p-4", q.quotation_id === best?.quotation_id && quotes.length > 1 && "border-primary ring-1 ring-primary")}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{supplierName.get(q.supplier_id!) ?? "Fornecedor"}</p>
                        <p className="text-xs text-muted-foreground">
                          {q.item_count} item(ns){q.delivery_days !== null ? ` · entrega em ${q.delivery_days} dia(s)` : ""}{q.payment_terms ? ` · ${q.payment_terms}` : ""}
                          {q.valid_until ? ` · válida até ${formatDate(q.valid_until)}` : ""}
                        </p>
                      </div>
                      {q.quotation_id === best?.quotation_id && quotes.length > 1 && <Badge><Trophy className="mr-1 size-3" aria-hidden />Menor total</Badge>}
                    </div>
                    <dl className="grid grid-cols-2 gap-1 text-sm">
                      <dt className="text-muted-foreground">Itens</dt><dd className="text-right tabular-nums">{formatBRL(q.items_cents)}</dd>
                      {Number(q.discount_cents) > 0 && <><dt className="text-muted-foreground">Desconto</dt><dd className="text-right tabular-nums">− {formatBRL(q.discount_cents)}</dd></>}
                      {Number(q.freight_cents) > 0 && <><dt className="text-muted-foreground">Frete</dt><dd className="text-right tabular-nums">+ {formatBRL(q.freight_cents)}</dd></>}
                      <dt className="font-semibold">Total</dt><dd className="text-right font-semibold tabular-nums">{formatBRL(q.total_cents)}</dd>
                    </dl>
                    {write && (
                      <details className="rounded-md bg-surface-muted p-3">
                        <summary className="cursor-pointer text-sm font-medium">Aprovar e gerar pedido</summary>
                        <ActionForm action={createPurchaseOrderAction} submitLabel="Gerar pedido" className="mt-3 grid gap-3 sm:grid-cols-2">
                          <input type="hidden" name="project_id" value={id} />
                          <input type="hidden" name="quotation_id" value={q.quotation_id!} />
                          <Field label="Como fica o pagamento?" htmlFor={`m-${q.quotation_id}`} className="sm:col-span-2">
                            <NativeSelect id={`m-${q.quotation_id}`} name="mode" defaultValue="payable">
                              <option value="payable">Vou pagar depois (gera conta a pagar)</option>
                              <option value="paid">Já paguei (registra como pago)</option>
                              <option value="none">Não lançar no financeiro agora</option>
                            </NativeSelect>
                          </Field>
                          <Field label="Vencimento" htmlFor={`d-${q.quotation_id}`}><Input id={`d-${q.quotation_id}`} name="due_date" type="date" defaultValue={todayISO()} /></Field>
                          <Field label="Parcelas" htmlFor={`i-${q.quotation_id}`}><Input id={`i-${q.quotation_id}`} name="installments" type="number" min={1} max={60} defaultValue={1} /></Field>
                          <Field label="Forma de pagamento" htmlFor={`pm-${q.quotation_id}`} optional>
                            <NativeSelect id={`pm-${q.quotation_id}`} name="payment_method" defaultValue=""><option value="">—</option>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect>
                          </Field>
                          <Field label="Conta" htmlFor={`a-${q.quotation_id}`} optional>
                            <NativeSelect id={`a-${q.quotation_id}`} name="account_id" defaultValue=""><option value="">—</option>{(accounts ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>
                          </Field>
                          <Field label="Entrega prevista" htmlFor={`e-${q.quotation_id}`} optional><Input id={`e-${q.quotation_id}`} name="expected_delivery" type="date" /></Field>
                        </ActionForm>
                      </details>
                    )}
                    {write && (
                      <ActionButton variant="ghost" size="sm" className="text-muted-foreground" confirm="Descartar esta cotação?" action={rejectQuotationAction.bind(null, id, q.quotation_id!)}>Descartar</ActionButton>
                    )}
                  </div>
                ))}
              </div>
              {quotes.length > 1 && quotedItems.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[32rem] text-sm">
                    <caption className="mb-2 text-left text-xs text-muted-foreground">Preço unitário por item (menor preço destacado)</caption>
                    <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Item</th>{quotes.map((q) => <th key={q.quotation_id} className="p-2 text-right">{supplierName.get(q.supplier_id!)}</th>)}</tr></thead>
                    <tbody className="divide-y">
                      {quotedItems.map((itemId) => {
                        const prices = priceBy.get(itemId)!;
                        const min = Math.min(...prices.values());
                        return (
                          <tr key={itemId}>
                            <td className="p-2">{itemName.get(itemId)?.name}</td>
                            {quotes.map((q) => {
                              const v = prices.get(q.quotation_id!);
                              return <td key={q.quotation_id} className={cn("p-2 text-right tabular-nums", v === min && prices.size > 1 && "font-semibold text-primary")}>{v === undefined ? "—" : formatBRL(v)}</td>;
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {write && openItems.length > 0 && (
            <details className="rounded-md border p-3" open={!quotes?.length}>
              <summary className="cursor-pointer font-medium">Registrar cotação de um fornecedor</summary>
              <ActionForm action={createQuotationAction} submitLabel="Salvar cotação" className="mt-3 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="project_id" value={id} />
                <Field label="Fornecedor" htmlFor="q-sup" className="sm:col-span-2">
                  <Input id="q-sup" name="supplier_name" required list="suppliers" maxLength={120} placeholder="Digite ou escolha" />
                  <datalist id="suppliers">{(suppliers ?? []).map((s) => <option key={s.id} value={s.name} />)}</datalist>
                </Field>
                <fieldset className="space-y-2 sm:col-span-2">
                  <legend className="mb-1 text-sm font-medium">Preço unitário de cada item (deixe em branco o que o fornecedor não tem)</legend>
                  {openItems.map((i) => (
                    <div key={i.id} className="grid grid-cols-[1fr_6rem_8rem] items-center gap-2 text-sm">
                      <label htmlFor={`price_${i.id}`}>{i.name} <span className="text-muted-foreground">({i.unit})</span></label>
                      <Input aria-label={`Quantidade de ${i.name}`} name={`qty_${i.id}`} defaultValue={formatQty(i.quantity)} inputMode="decimal" />
                      <Input id={`price_${i.id}`} name={`price_${i.id}`} inputMode="decimal" placeholder="R$ 0,00" />
                    </div>
                  ))}
                </fieldset>
                <Field label="Frete (R$)" htmlFor="q-freight" optional><Input id="q-freight" name="freight" inputMode="decimal" placeholder="0,00" /></Field>
                <Field label="Desconto (R$)" htmlFor="q-disc" optional><Input id="q-disc" name="discount" inputMode="decimal" placeholder="0,00" /></Field>
                <Field label="Prazo de entrega (dias)" htmlFor="q-days" optional><Input id="q-days" name="delivery_days" type="number" min={0} max={365} /></Field>
                <Field label="Condição de pagamento" htmlFor="q-terms" optional><Input id="q-terms" name="payment_terms" maxLength={120} placeholder="Ex.: 30 dias no boleto" /></Field>
                <Field label="Válida até" htmlFor="q-valid" optional><Input id="q-valid" name="valid_until" type="date" /></Field>
              </ActionForm>
            </details>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><PackageCheck className="size-5 text-primary" aria-hidden /> Pedidos</CardTitle>
          <CardDescription>Cada pedido gera no máximo uma conta a pagar. Receber o material não é pagar.</CardDescription>
        </CardHeader>
        <CardContent>
          {!orders?.length ? (
            <EmptyState icon={PackageCheck} title="Nenhum pedido" description="Aprove uma cotação para gerar o pedido de compra." />
          ) : (
            <ul className="divide-y rounded-md border">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/obras/${id}/compras/pedidos/${o.id}`} className="flex flex-wrap items-center gap-2 px-3 py-3 text-sm hover:bg-surface-muted">
                    <span className="flex-1"><span className="font-medium">Pedido #{o.number}</span> · {supplierName.get(o.supplier_id) ?? "Fornecedor"}<span className="block text-xs text-muted-foreground">{formatDate(o.created_at)}{o.expected_delivery ? ` · entrega prevista ${formatDate(o.expected_delivery)}` : ""}</span></span>
                    <Badge variant={o.status === "received" ? "default" : o.status === "cancelled" ? "outline" : "accent"}>{PO_STATUS[o.status as keyof typeof PO_STATUS]}</Badge>
                    <span className="font-medium tabular-nums">{formatBRL(o.total_cents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
