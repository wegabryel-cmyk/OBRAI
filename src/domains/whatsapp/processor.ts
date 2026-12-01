import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/domains/access/roles";
import { friendlyDbError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { confirmPendingAction, runAssistantTurn, type TurnResult } from "@/domains/assistant/service";
import { MENU_TEXT, NOT_LINKED_TEXT, cancelButtonId, confirmButtonId, parseButtonId, parseCommand, pickProject } from "./commands";
import { buttonsMessage, sendViaGraph, sendingConfigured, textMessage, type OutPayload, type SendResult } from "./graph";
import { openUserSession, type UserSession } from "./session";

type Admin = SupabaseClient<Database>;
type Inbound = Database["public"]["Tables"]["whatsapp_inbound"]["Row"];

/** Dependências injetáveis (testes usam IA e envio simulados). */
export type WorkerDeps = {
  admin: Admin;
  openSession: (userId: string) => Promise<UserSession>;
  assistant: typeof runAssistantTurn;
  send: (phone: string, payload: OutPayload, replyTo?: string | null) => Promise<SendResult>;
  canSend: () => boolean;
};

export function defaultDeps(admin: Admin): WorkerDeps {
  return { admin, openSession: (uid) => openUserSession(admin, uid), assistant: runAssistantTurn, send: sendViaGraph, canSend: sendingConfigured };
}

type Body = { text?: string; buttonId?: string; mediaType?: string };

/** Decide as respostas para uma mensagem recebida. Não envia nada: só devolve o que enviar. */
export async function handleInbound(deps: WorkerDeps, ev: Pick<Inbound, "phone" | "message_type" | "body">): Promise<OutPayload[]> {
  const { admin } = deps;
  const body = (ev.body ?? {}) as Body;
  const { data: link } = await admin.from("whatsapp_links").select("*").eq("phone", ev.phone).maybeSingle();

  const cmd = ev.message_type === "text" && body.text ? parseCommand(body.text, Boolean(link)) : null;

  if (cmd?.kind === "link") {
    const { data, error } = await admin.rpc("consume_whatsapp_link_code", { p_phone: ev.phone, p_code: cmd.code });
    if (error?.message.includes("rate_limited")) return [textMessage("Muitas tentativas com código errado. Aguarde uma hora e gere um novo código no app.")];
    if (error) throw error;
    if (!data) return [textMessage("Código inválido ou expirado. Gere um novo em *Mais › WhatsApp* no app (vale por 10 minutos).")];
    return [textMessage("Pronto! Este número está conectado à sua conta Obraí. ✅"), textMessage(MENU_TEXT)];
  }
  if (!link) return [textMessage(NOT_LINKED_TEXT)];

  await admin.from("whatsapp_links").update({ last_message_at: new Date().toISOString() }).eq("id", link.id);

  if (ev.message_type === "media") {
    return [textMessage("Por enquanto eu entendo só mensagens de texto por aqui. Áudios e fotos pelo WhatsApp: em breve. Fotos e documentos podem ser enviados pelo app.")];
  }
  if (cmd?.kind === "menu") return [textMessage(MENU_TEXT)];
  if (cmd?.kind === "disconnect") {
    await admin.from("whatsapp_links").delete().eq("id", link.id);
    return [textMessage("Número desconectado. Para usar de novo, gere um código em *Mais › WhatsApp* no app.")];
  }
  const button = ev.message_type === "button" && body.buttonId ? parseButtonId(body.buttonId) : null;
  if (!cmd && !button) return [textMessage("Não entendi esta mensagem. Escreva *menu* para ver o que posso fazer.")];

  const session = await deps.openSession(link.user_id);
  try {
    const supabase = session.client;
    const { data: member } = await supabase.from("workspace_members").select("role, status").eq("workspace_id", link.workspace_id).eq("user_id", link.user_id).maybeSingle();
    if (!member || member.status !== "active") {
      await admin.from("whatsapp_links").delete().eq("id", link.id);
      return [textMessage("Seu acesso a esta conta foi encerrado, então desconectei este número.")];
    }
    const { data: consent } = await supabase.from("user_consents").select("id").eq("user_id", link.user_id).eq("purpose", "whatsapp_messages").is("revoked_at", null).limit(1);
    if (!consent?.length) return [textMessage("A autorização de mensagens pelo WhatsApp está desligada. Ative em *Mais › Privacidade* no app.")];

    if (button?.action === "confirm") return [await confirmReply(supabase, button.id, button.hash)];
    if (button?.action === "cancel") return [await cancelReply(supabase, button.id)];
    if (!cmd) return [];

    const projects = async () => {
      const { data } = await supabase.from("projects").select("id, name").eq("workspace_id", link.workspace_id).not("status", "in", "(archived,cancelled)").order("created_at");
      return data ?? [];
    };

    switch (cmd.kind) {
      case "projects": {
        const ps = await projects();
        if (!ps.length) return [textMessage("Você ainda não tem obras ativas. Crie uma pelo app.")];
        const lines = ps.map((p, i) => `${i + 1}. ${p.name}${p.id === link.active_project_id ? " ← atual" : ""}`);
        return [textMessage(`*Suas obras*\n${lines.join("\n")}\n\nPara mudar, escreva: *trocar obra 2*`)];
      }
      case "current": {
        const ps = await projects();
        const cur = ps.find((p) => p.id === link.active_project_id);
        return [textMessage(cur ? `Obra atual: *${cur.name}*` : "Nenhuma obra selecionada. Escreva *minhas obras*.")];
      }
      case "switch": {
        const ps = await projects();
        const pick = pickProject(ps, cmd.arg);
        if (!pick) return [textMessage("Não encontrei essa obra. Escreva *minhas obras* e depois *trocar obra* com o número da lista.")];
        const { error } = await supabase.from("whatsapp_links").update({ active_project_id: pick.id }).eq("id", link.id);
        if (error) return [textMessage(friendlyDbError(error))];
        return [textMessage(`Pronto, agora a obra atual é *${pick.name}*.`)];
      }
      case "confirm":
      case "cancel": {
        const { data: pend } = await supabase
          .from("ai_pending_actions")
          .select("id, summary, payload_hash")
          .eq("user_id", link.user_id)
          .eq("workspace_id", link.workspace_id)
          .eq("status", "pending")
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(5);
        if (!pend?.length) return [textMessage("Não há nenhuma ação aguardando confirmação.")];
        if (pend.length > 1) {
          return [textMessage(`Há ${pend.length} ações aguardando. Use os botões de cada uma:`), ...pend.map((p) => pendingCard(p.id, p.summary, p.payload_hash ?? ""))];
        }
        return [cmd.kind === "confirm" ? await confirmReply(supabase, pend[0].id, pend[0].payload_hash ?? "") : await cancelReply(supabase, pend[0].id)];
      }
      case "free": {
        const [{ data: ws }, { data: profile }, ps] = await Promise.all([
          supabase.from("workspaces").select("name").eq("id", link.workspace_id).single(),
          supabase.from("profiles").select("full_name").eq("id", link.user_id).maybeSingle(),
          projects(),
        ]);
        const cur = ps.find((p) => p.id === link.active_project_id);
        const message = cur ? `[Obra selecionada no WhatsApp: ${cur.name} (id ${cur.id})]\n${cmd.text}` : cmd.text;
        const r: TurnResult = await deps.assistant({
          supabase: supabase as unknown as ServerSupabase,
          workspaceId: link.workspace_id,
          workspaceName: ws?.name ?? "",
          userId: link.user_id,
          userName: profile?.full_name ?? "",
          role: member.role as Role,
          channel: "whatsapp",
          message,
        });
        if (!r.ok) return [textMessage(r.message)];
        const out: OutPayload[] = [textMessage(toWhatsAppMarkdown(r.reply))];
        if (r.pendingIds.length) {
          const { data: pend } = await supabase.from("ai_pending_actions").select("id, summary, payload_hash").in("id", r.pendingIds).eq("status", "pending");
          for (const p of pend ?? []) out.push(pendingCard(p.id, p.summary, p.payload_hash ?? ""));
        }
        return out;
      }
      default:
        return [textMessage(MENU_TEXT)];
    }
  } finally {
    await session.close();
  }
}

function pendingCard(id: string, summary: string, hash: string): OutPayload {
  return buttonsMessage(`*Confirma o registro?*\n${summary}\n\nNada é gravado sem a sua confirmação. Para corrigir, escreva o que mudar.`, [
    { id: confirmButtonId(id, hash), title: "Confirmar" },
    { id: cancelButtonId(id), title: "Cancelar" },
  ]);
}

async function confirmReply(supabase: SupabaseClient<Database>, id: string, hash: string): Promise<OutPayload> {
  const r = await confirmPendingAction(supabase as unknown as ServerSupabase, id, hash);
  if (r.ok) return textMessage("Registrado! ✅ Você pode conferir no app.");
  if ("expired" in r) return textMessage("Esta ação expirou ou já foi encerrada. Nada foi registrado.");
  return textMessage(friendlyDbError(r.error));
}

async function cancelReply(supabase: SupabaseClient<Database>, id: string): Promise<OutPayload> {
  const { data } = await supabase.from("ai_pending_actions").update({ status: "cancelled" }).eq("id", id).eq("status", "pending").select("id");
  return textMessage(data?.length ? "Cancelado. Nada foi registrado." : "Esta ação já foi encerrada.");
}

/** Converte **negrito** (Markdown) para *negrito* (WhatsApp). */
export function toWhatsAppMarkdown(s: string) {
  return s.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^#{1,6}\s+/gm, "");
}

/**
 * Executa a fila: processa mensagens recebidas (com novas tentativas e "dead letter")
 * e envia as respostas quando as credenciais da Meta existem.
 */
export async function runWhatsAppWorker(deps: WorkerDeps, opts: { inboundLimit?: number; outboundLimit?: number } = {}) {
  const { admin } = deps;
  const stats = { processed: 0, failed: 0, sent: 0, sendFailed: 0, sendSkipped: false };
  await admin.rpc("requeue_stale_whatsapp_jobs");

  const { data: jobs } = await admin.rpc("claim_whatsapp_inbound", { p_limit: opts.inboundLimit ?? 10 });
  for (const job of jobs ?? []) {
    try {
      const replies = await handleInbound(deps, job);
      if (replies.length) {
        const { error } = await admin.from("whatsapp_outbound").insert(replies.map((payload) => ({ phone: job.phone, reply_to: job.wamid, payload: payload as never })));
        if (error) throw error;
      }
      await admin.rpc("finish_whatsapp_job", { p_table: "inbound", p_id: job.id, p_ok: true });
      stats.processed++;
    } catch (e) {
      stats.failed++;
      logger.error("whatsapp.inbound_failed", { jobId: job.id, attempts: job.attempts, message: (e as Error).message });
      await admin.rpc("finish_whatsapp_job", { p_table: "inbound", p_id: job.id, p_ok: false, p_error: (e as Error).message });
    }
  }

  if (!deps.canSend()) {
    stats.sendSkipped = true;
  } else {
    const { data: outs } = await admin.rpc("claim_whatsapp_outbound", { p_limit: opts.outboundLimit ?? 20 });
    for (const o of outs ?? []) {
      const r = await deps.send(o.phone, o.payload as OutPayload, o.reply_to);
      if (r.ok) {
        stats.sent++;
        await admin.rpc("finish_whatsapp_job", { p_table: "outbound", p_id: o.id, p_ok: true, p_provider_id: r.id ?? undefined });
      } else {
        stats.sendFailed++;
        logger.warn("whatsapp.send_failed", { outboundId: o.id, error: r.error, retryable: r.retryable });
        await admin.rpc("finish_whatsapp_job", { p_table: "outbound", p_id: o.id, p_ok: false, p_error: r.retryable ? r.error : `final:${r.error}` });
        if (!r.retryable) await admin.from("whatsapp_outbound").update({ status: "dead" }).eq("id", o.id);
      }
    }
  }
  if (Math.random() < 0.05) await admin.rpc("purge_whatsapp_history");
  return stats;
}
