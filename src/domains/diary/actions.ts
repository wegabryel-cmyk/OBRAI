"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { diarySchema } from "./schema";

type Prev = ActionResult<unknown> | null;
export async function createDiaryEntryAction(_: Prev, form: FormData): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "diary.write")) return fail("Seu perfil não permite registrar no diário.");
  const parsed = diarySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  if (d.entry_date > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) return fail("A data do registro não pode ser no futuro.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("diary_entries")
    .insert({
      workspace_id: ctx.workspaceId,
      project_id: d.project_id,
      entry_date: d.entry_date,
      weather: d.weather || null,
      activities: d.activities || null,
      services: d.services || null,
      materials_received: d.materials_received || null,
      materials_used: d.materials_used || null,
      occurrences: d.occurrences || null,
      unforeseen: d.unforeseen || null,
      notes: d.notes || null,
      workers_present: d.workers_present === "" || d.workers_present === undefined ? null : d.workers_present,
      status: d.status,
      source: "app",
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/obras/${d.project_id}/diario`);
  return ok({ id: data.id }, d.status === "draft" ? "Rascunho salvo. Publique quando estiver tudo certo." : "Registro publicado no diário.");
}

export async function publishDiaryEntryAction(projectId: string, id: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "diary.write")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(id).success) return fail("Registro inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("diary_entries").update({ status: "published" }).eq("id", id).eq("project_id", projectId).eq("status", "draft").select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/obras/${projectId}/diario`);
  return ok(undefined, "Registro publicado.");
}

export async function discardDiaryDraftAction(projectId: string, id: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "diary.write")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(id).success) return fail("Registro inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("diary_entries").delete().eq("id", id).eq("project_id", projectId).eq("status", "draft").select("id");
  if (error || !data?.length) return fail("Só é possível descartar rascunhos criados por você.");
  revalidatePath(`/obras/${projectId}/diario`);
  return ok(undefined, "Rascunho descartado.");
}
