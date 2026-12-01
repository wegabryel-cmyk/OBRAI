"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { isValidPath } from "@/domains/files/paths";
import { findOrCreateSupplier } from "@/domains/finance/service";
import { numericParam, parseQty, PRIORITY } from "./quantity";

type Prev = ActionResult<unknown> | null;
const uuid = z.uuid();
const dateOpt = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""));
const qty = z.string().refine((v) => parseQty(v) !== null, "Quantidade inválida. Ex.: 10 ou 2,5");
const money = z.string().trim().refine((v) => parseBRL(v) !== null && (parseBRL(v) ?? -1) >= 0, "Valor inválido. Ex.: 38,90");

async function guard(perm: "purchases.write" = "purchases.write") {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, perm)) return { ctx, denied: fail("Seu perfil não permite registrar compras.") };
  return { ctx, denied: null };
}
const refresh = (projectId: string) => {
  revalidatePath(`/obras/${projectId}/compras`);
  revalidatePath(`/obras/${projectId}/estoque`);
  revalidatePath(`/obras/${projectId}`);
  revalidatePath("/financeiro");
  revalidatePath("/inicio");
};

// ---------------------------------------------------------------- lista de compras
const itemSchema = z.object({
  project_id: uuid,
  name: z.string().trim().min(2, "Informe o material. Ex.: Cimento CP-II 50kg").max(120),
  quantity: qty,
  unit: z.string().trim().min(1).max(12),
  priority: z.enum(Object.keys(PRIORITY) as [keyof typeof PRIORITY, ...(keyof typeof PRIORITY)[]]).default("normal"),
  stage_id: uuid.optional().or(z.literal("")),
  needed_by: dateOpt,
  notes: z.string().trim().max(1000).optional(),
});

export async function addShoppingItemAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  const parsed = itemSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").insert({
    workspace_id: ctx.workspaceId,
    project_id: d.project_id,
    name: d.name,
    quantity: numericParam(parseQty(d.quantity)!),
    unit: d.unit,
    priority: d.priority,
    stage_id: d.stage_id || null,
    needed_by: d.needed_by || null,
    notes: d.notes || null,
    created_by: ctx.user.id,
  });
  if (error) return fail(friendlyDbError(error));
  refresh(d.project_id);
  return ok(undefined, "Item adicionado à lista de compras.");
}

export async function cancelShoppingItemAction(projectId: string, itemId: string): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  if (!uuid.safeParse(itemId).success) return fail("Item inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shopping_items")
    .update({ status: "cancelled" })
    .eq("id", itemId)
    .eq("workspace_id", ctx.workspaceId)
    .in("status", ["pending", "quoting", "approved"])
    .select("id");
  if (error) return fail(friendlyDbError(error));
  if (!data?.length) return fail("Este item já foi comprado e não pode ser cancelado.");
  refresh(projectId);
  return ok(undefined, "Item cancelado.");
}

// ---------------------------------------------------------------- cotações
const quotationSchema = z.object({
  project_id: uuid,
  supplier_name: z.string().trim().min(2, "Informe o fornecedor.").max(120),
  freight: money.optional().or(z.literal("")),
  discount: money.optional().or(z.literal("")),
  delivery_days: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().int().min(0).max(365).optional()),
  payment_terms: z.string().trim().max(120).optional(),
  valid_until: dateOpt,
  notes: z.string().trim().max(1000).optional(),
});

/**
 * Cria uma cotação com preços por item. Campos do formulário: price_<shoppingItemId> e qty_<shoppingItemId>.
 * Itens sem preço não entram na cotação.
 */
export async function createQuotationAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  const raw = Object.fromEntries(form) as Record<string, string>;
  const parsed = quotationSchema.safeParse(raw);
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;

  const lines: { shopping_item_id: string; quantity: string; unit_price_cents: number }[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!k.startsWith("price_") || !String(v).trim()) continue;
    const id = k.slice(6);
    if (!uuid.safeParse(id).success) continue;
    const cents = parseBRL(String(v));
    const q = parseQty(raw[`qty_${id}`]);
    if (cents === null || cents < 0) return fail("Há um preço inválido. Use o formato 38,90.");
    if (!q) return fail("Há uma quantidade inválida.");
    lines.push({ shopping_item_id: id, quantity: q, unit_price_cents: cents });
  }
  if (!lines.length) return fail("Informe o preço de pelo menos um item.");

  const supabase = await createClient();
  try {
    const supplierId = await findOrCreateSupplier(supabase, ctx.workspaceId, d.supplier_name);
    const { data: q, error } = await supabase
      .from("quotations")
      .insert({
        workspace_id: ctx.workspaceId,
        project_id: d.project_id,
        supplier_id: supplierId!,
        freight_cents: d.freight ? parseBRL(d.freight)! : 0,
        discount_cents: d.discount ? parseBRL(d.discount)! : 0,
        delivery_days: d.delivery_days ?? null,
        payment_terms: d.payment_terms || null,
        valid_until: d.valid_until || null,
        notes: d.notes || null,
        created_by: ctx.user.id,
      })
      .select("id")
      .single();
    if (error) throw error;
    const { error: e2 } = await supabase.from("quotation_items").insert(lines.map((l) => ({ ...l, quantity: numericParam(l.quantity), workspace_id: ctx.workspaceId, quotation_id: q.id })));
    if (e2) {
      await supabase.from("quotations").update({ status: "rejected" }).eq("id", q.id);
      throw e2;
    }
    await supabase
      .from("shopping_items")
      .update({ status: "quoting" })
      .in("id", lines.map((l) => l.shopping_item_id))
      .eq("status", "pending");
  } catch (e) {
    return fail(friendlyDbError(e as { message?: string }));
  }
  refresh(d.project_id);
  return ok(undefined, "Cotação registrada.");
}

export async function rejectQuotationAction(projectId: string, quotationId: string): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  if (!uuid.safeParse(quotationId).success) return fail("Cotação inválida.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("quotations").update({ status: "rejected" }).eq("id", quotationId).eq("workspace_id", ctx.workspaceId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  refresh(projectId);
  return ok(undefined, "Cotação descartada.");
}

// ---------------------------------------------------------------- pedidos
const poSchema = z.object({
  project_id: uuid,
  quotation_id: uuid,
  expected_delivery: dateOpt,
  mode: z.enum(["payable", "paid", "none"]),
  due_date: dateOpt,
  installments: z.coerce.number().int().min(1).max(60).default(1),
  payment_method: z.string().max(30).optional(),
  account_id: uuid.optional().or(z.literal("")),
});

export async function createPurchaseOrderAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { denied } = await guard();
  if (denied) return denied;
  const parsed = poSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_purchase_order", {
    p_quotation: d.quotation_id,
    p_expected_delivery: (d.expected_delivery || null) as string,
    p_billing: {
      mode: d.mode,
      due_date: d.due_date || null,
      installments: d.installments,
      payment_method: d.payment_method || null,
      account_id: d.account_id || null,
    },
  });
  if (error) return fail(friendlyDbError(error));
  refresh(d.project_id);
  // a cotação deixa de estar aberta: leva a pessoa direto ao pedido criado
  redirect(`/obras/${d.project_id}/compras/pedidos/${data as string}?novo=${d.mode}`);
}

const receiveSchema = z.object({
  project_id: uuid,
  purchase_order_id: uuid,
  received_on: dateOpt,
  divergence: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
});

/** Recebimento parcial ou total. Campos: recv_<poItemId>. Não gera pagamento. */
export async function receivePurchaseOrderAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { denied } = await guard();
  if (denied) return denied;
  const raw = Object.fromEntries(form) as Record<string, string>;
  const parsed = receiveSchema.safeParse(raw);
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const items: { po_item_id: string; quantity: string }[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!k.startsWith("recv_") || !String(v).trim()) continue;
    const id = k.slice(5);
    const q = parseQty(String(v));
    if (!uuid.safeParse(id).success) continue;
    if (!q) return fail("Há uma quantidade inválida.");
    items.push({ po_item_id: id, quantity: q });
  }
  if (!items.length) return fail("Informe a quantidade recebida de pelo menos um item.");
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("receive_purchase_order", {
    p_po: d.purchase_order_id,
    p_items: items,
    p_received_on: (d.received_on || null) as string,
    p_divergence: d.divergence ?? "",
    p_notes: d.notes ?? "",
  });
  if (error) return fail(friendlyDbError(error));
  refresh(d.project_id);
  revalidatePath(`/obras/${d.project_id}/compras/pedidos/${d.purchase_order_id}`);
  return ok(undefined, "Recebimento registrado. O estoque foi atualizado.");
}

export async function attachInvoiceAction(projectId: string, poId: string, path: string): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  if (!uuid.safeParse(poId).success || !isValidPath(path, ctx.workspaceId, "invoices")) return fail("Arquivo inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("purchase_orders").update({ invoice_path: path }).eq("id", poId).eq("workspace_id", ctx.workspaceId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/obras/${projectId}/compras/pedidos/${poId}`);
  return ok(undefined, "Nota fiscal anexada.");
}

// ---------------------------------------------------------------- estoque
const consumeSchema = z.object({
  project_id: uuid,
  material_id: uuid,
  kind: z.enum(["consumption", "adjustment", "return"]),
  quantity: qty,
  direction: z.enum(["in", "out"]).default("out"),
  stage_id: uuid.optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional(),
});

export async function recordStockMovementAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { ctx, denied } = await guard();
  if (denied) return denied;
  const parsed = consumeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const q = parseQty(d.quantity)!;
  const negative = d.kind === "consumption" || (d.kind === "adjustment" && d.direction === "out") || d.kind === "return";
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_movements").insert({
    workspace_id: ctx.workspaceId,
    project_id: d.project_id,
    material_id: d.material_id,
    kind: d.kind,
    quantity: numericParam(negative ? `-${q}` : q),
    stage_id: d.stage_id || null,
    notes: d.notes || null,
    created_by: ctx.user.id,
  });
  if (error) return fail(friendlyDbError(error));
  refresh(d.project_id);
  return ok(undefined, d.kind === "consumption" ? "Consumo registrado." : "Movimentação registrada.");
}

const minimumSchema = z.object({ project_id: uuid, material_id: uuid, min_quantity: z.string().trim().max(20) });

/** Estoque mínimo do material (vazio = sem alerta). */
export async function setMaterialMinimumAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { denied } = await guard();
  if (denied) return denied;
  const parsed = minimumSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.");
  const raw = parsed.data.min_quantity;
  const q = raw === "" ? null : parseQty(raw);
  if (raw !== "" && q === null) return fail("Quantidade mínima inválida.", { min_quantity: ["Use um número, ex.: 10 ou 2,5."] });
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_material_minimum", { p_material: parsed.data.material_id, p_min: (q === null ? null : numericParam(q)) as unknown as number });
  if (error) return fail(friendlyDbError(error));
  refresh(parsed.data.project_id);
  return ok(undefined, q === null ? "Alerta de estoque mínimo removido." : "Estoque mínimo salvo. Você será avisado quando o saldo ficar abaixo dele.");
}
