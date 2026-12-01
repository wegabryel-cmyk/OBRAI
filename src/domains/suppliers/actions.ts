"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  contact_name: z.string().trim().max(120).optional(),
  category: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(32).optional(),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("E-mail inválido."))]).optional(),
  document: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function createSupplierAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "purchases.write")) return fail("Seu perfil não permite cadastrar fornecedores.");
  const parsed = supplierSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { data: dup } = await supabase.from("suppliers").select("id").eq("workspace_id", ctx.workspaceId).ilike("name", d.name).limit(1);
  if (dup?.length) return fail("Já existe um fornecedor com este nome.");
  const { error } = await supabase.from("suppliers").insert({
    workspace_id: ctx.workspaceId,
    name: d.name,
    contact_name: d.contact_name || null,
    category: d.category || null,
    phone: d.phone || null,
    email: d.email || null,
    document: d.document || null,
    notes: d.notes || null,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/fornecedores");
  return ok(undefined, "Fornecedor cadastrado.");
}

export async function setSupplierArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "purchases.write")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(id).success) return fail("Fornecedor inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", ctx.workspaceId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/fornecedores");
  return ok(undefined, archived ? "Fornecedor arquivado." : "Fornecedor reativado.");
}
