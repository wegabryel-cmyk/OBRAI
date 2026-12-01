"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { confirmPendingAction, runAssistantTurn } from "./service";

export async function sendAssistantMessageAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "assistant.use")) return fail("Seu perfil não pode usar o assistente.");
  const message = String(form.get("message") ?? "").trim();
  if (message.length < 2) return fail("Escreva sua mensagem.");
  if (message.length > 4000) return fail("Mensagem muito longa (máximo 4.000 caracteres).");
  const supabase = await createClient();
  const { data: ws } = await supabase.from("workspaces").select("name").eq("id", ctx.workspaceId).single();
  const r = await runAssistantTurn({
    supabase,
    workspaceId: ctx.workspaceId,
    workspaceName: ws?.name ?? "",
    userId: ctx.user.id,
    userName: ctx.profile.full_name ?? "",
    role: ctx.role,
    channel: "web",
    message,
  });
  revalidatePath("/assistente");
  if (!r.ok) return fail(r.message);
  return ok(undefined, r.pendingIds.length ? "Confira e confirme a ação preparada." : "Resposta recebida.");
}

const confirmSchema = z.object({ id: z.uuid(), hash: z.string().min(32).max(32) });

export async function confirmPendingActionAction(id: string, hash: string): Promise<ActionResult> {
  await requireWorkspace();
  const parsed = confirmSchema.safeParse({ id, hash });
  if (!parsed.success) return fail("Ação inválida.");
  const supabase = await createClient();
  const r = await confirmPendingAction(supabase, id, hash);
  revalidatePath("/assistente");
  if (!r.ok) return fail("expired" in r && r.expired ? "Esta ação expirou. Peça ao assistente para preparar de novo." : friendlyDbError(r.error));
  revalidatePath("/financeiro");
  revalidatePath("/inicio");
  return ok(undefined, "Confirmado e registrado.");
}

export async function cancelPendingActionAction(id: string): Promise<ActionResult> {
  await requireWorkspace();
  if (!z.uuid().safeParse(id).success) return fail("Ação inválida.");
  const supabase = await createClient();
  const { data } = await supabase.from("ai_pending_actions").update({ status: "cancelled" }).eq("id", id).eq("status", "pending").select("id");
  revalidatePath("/assistente");
  return data?.length ? ok(undefined, "Ação cancelada. Nada foi registrado.") : fail("Esta ação já foi encerrada.");
}

export async function clearAssistantHistoryAction(): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  await supabase.from("ai_messages").delete().eq("user_id", ctx.user.id).eq("workspace_id", ctx.workspaceId);
  revalidatePath("/assistente");
  return ok(undefined, "Conversa apagada.");
}
