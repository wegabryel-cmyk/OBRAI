"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { isValidPath, type FileKind } from "@/domains/files/paths";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "./constants";

const schema = z.object({
  project_id: z.uuid().nullable(),
  category: z.enum(Object.keys(DOCUMENT_CATEGORIES) as [DocumentCategory, ...DocumentCategory[]]),
  name: z.string().trim().min(1).max(160),
  path: z.string().max(300),
  kind: z.enum(["documents", "photos", "diary"]),
  diary_entry_id: z.uuid().optional(),
  task_id: z.uuid().optional(),
  notes: z.string().trim().max(1000).optional(),
});

/** Registra no índice de documentos um arquivo que já foi enviado ao bucket privado. */
export async function registerDocumentAction(input: z.input<typeof schema>): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "documents.write")) return fail("Seu perfil não permite enviar documentos.");
  const parsed = schema.safeParse(input);
  if (!parsed.success || !isValidPath(parsed.data.path, ctx.workspaceId, parsed.data.kind as FileKind)) return fail("Arquivo inválido.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .insert({
      workspace_id: ctx.workspaceId,
      project_id: d.project_id,
      category: d.category,
      name: d.name,
      path: d.path,
      mime_type: "application/octet-stream", // substituído pelo valor real do Storage no banco
      size_bytes: 1, // substituído pelo valor real do Storage no banco
      diary_entry_id: d.diary_entry_id ?? null,
      task_id: d.task_id ?? null,
      notes: d.notes || null,
      uploaded_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) {
    await supabase.storage.from("workspace-files").remove([d.path]);
    return fail(friendlyDbError(error));
  }
  if (d.project_id) {
    revalidatePath(`/obras/${d.project_id}/documentos`);
    revalidatePath(`/obras/${d.project_id}/diario`);
  }
  return ok({ id: data.id }, "Arquivo enviado.");
}

/** Exclusão controlada: marca o documento como excluído (auditado) e remove o arquivo do Storage. */
export async function deleteDocumentAction(id: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Somente proprietário, administrador ou sócio podem excluir documentos.");
  if (!z.uuid().safeParse(id).success) return fail("Documento inválido.");
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("id, path, project_id").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!doc) return fail("Documento não encontrado.");
  const { error } = await supabase.from("documents").update({ deleted_at: new Date().toISOString(), deleted_by: ctx.user.id }).eq("id", id);
  if (error) return fail(friendlyDbError(error));
  const { error: se } = await supabase.storage.from("workspace-files").remove([doc.path]);
  if (se) logger.warn("documents.storage_remove_failed", { workspaceId: ctx.workspaceId, documentId: id });
  if (doc.project_id) {
    revalidatePath(`/obras/${doc.project_id}/documentos`);
    revalidatePath(`/obras/${doc.project_id}/diario`);
  }
  return ok(undefined, "Documento excluído.");
}
