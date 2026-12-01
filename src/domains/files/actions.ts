"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { isValidPath } from "./paths";

export async function attachEntryReceiptAction(entryId: string, path: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(entryId).success || !isValidPath(path, ctx.workspaceId, "receipts")) return fail("Arquivo inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("financial_entries").update({ receipt_path: path }).eq("id", entryId).eq("workspace_id", ctx.workspaceId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/financeiro/${entryId}`);
  return ok(undefined, "Comprovante anexado.");
}

export async function setProjectCoverAction(projectId: string, path: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.update")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(projectId).success || !isValidPath(path, ctx.workspaceId, "covers")) return fail("Arquivo inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").update({ cover_path: path }).eq("id", projectId).eq("workspace_id", ctx.workspaceId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/obras/${projectId}`);
  revalidatePath("/obras");
  return ok(undefined, "Foto de capa atualizada.");
}
