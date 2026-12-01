"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { integrationStatus } from "@/lib/env.server";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";

export async function createWhatsAppCodeAction(): Promise<ActionResult<{ code: string }>> {
  const ctx = await requireWorkspace();
  if (!integrationStatus().whatsapp) return fail("A conexão com o WhatsApp ainda não está disponível.");
  const supabase = await createClient();
  const { data: consent } = await supabase.from("user_consents").select("id").eq("user_id", ctx.user.id).eq("purpose", "whatsapp_messages").is("revoked_at", null).limit(1);
  if (!consent?.length) return fail("Antes, autorize “Mensagens pelo WhatsApp” em Mais › Privacidade.");
  const { data, error } = await supabase.rpc("create_whatsapp_link_code", { p_workspace: ctx.workspaceId });
  if (error || !data) return fail(error?.message.includes("rate_limited") ? "Muitos códigos gerados. Tente de novo em uma hora." : friendlyDbError(error));
  return ok({ code: data }, "Código gerado. Ele vale por 10 minutos.");
}

export async function unlinkWhatsAppAction(id: string): Promise<ActionResult> {
  await requireWorkspace();
  if (!z.uuid().safeParse(id).success) return fail("Vínculo inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("whatsapp_links").delete().eq("id", id).select("id");
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/whatsapp");
  return data?.length ? ok(undefined, "Número desconectado.") : fail("Este número já estava desconectado.");
}

export async function setWhatsAppProjectAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  await requireWorkspace();
  const id = String(form.get("link_id") ?? "");
  const projectId = String(form.get("project_id") ?? "");
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(projectId).success) return fail("Obra inválida.");
  const supabase = await createClient();
  const { error } = await supabase.from("whatsapp_links").update({ active_project_id: projectId }).eq("id", id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/whatsapp");
  return ok(undefined, "Obra do WhatsApp atualizada.");
}
