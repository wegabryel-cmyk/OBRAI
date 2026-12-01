import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/domains/access/roles";
import { allowRequest, RATE_LIMITS } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { todayISO } from "@/lib/format";
import { buildSystemPrompt, getEngine, type ChatTurn } from "./engine";
import type { ToolContext } from "./tools";

export type TurnResult =
  | { ok: true; reply: string; pendingIds: string[] }
  | { ok: false; reason: "disabled" | "consent" | "rate_limited" | "no_credits" | "provider_error"; message: string };

/**
 * Um turno de conversa com o assistente. Mesmo serviço para o chat web e para o WhatsApp.
 * Ordem: consentimento → limite de requisições → franquia do plano → IA (com ferramentas sob RLS) → histórico.
 */
export async function runAssistantTurn(args: {
  supabase: ServerSupabase;
  workspaceId: string;
  workspaceName: string;
  userId: string;
  userName: string;
  role: Role;
  channel: "web" | "whatsapp";
  message: string;
}): Promise<TurnResult> {
  const { supabase, workspaceId, userId, channel } = args;
  const engine = getEngine();
  if (!engine) return { ok: false, reason: "disabled", message: "O assistente ainda não está ativado neste ambiente." };

  const { data: consent } = await supabase.from("user_consents").select("id").eq("user_id", userId).eq("purpose", "ai_processing").is("revoked_at", null).limit(1);
  if (!consent?.length) {
    return { ok: false, reason: "consent", message: "Para usar o assistente, autorize o processamento por IA em Mais › Privacidade." };
  }
  if (!(await allowRequest(supabase, "assistant", RATE_LIMITS.assistant.max, RATE_LIMITS.assistant.window))) {
    return { ok: false, reason: "rate_limited", message: "Muitas mensagens em pouco tempo. Tente de novo daqui a pouco." };
  }
  const { data: credit } = await supabase.rpc("consume_ai_credit", { p_workspace: workspaceId });
  if (credit !== true) {
    return { ok: false, reason: "no_credits", message: "Os créditos de IA do seu plano acabaram neste mês. Você continua registrando tudo pelas telas do app." };
  }

  const { data: last } = await supabase.from("ai_messages").select("role, content").eq("workspace_id", workspaceId).eq("user_id", userId).order("created_at", { ascending: false }).limit(12);
  const history: ChatTurn[] = (last ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  // o histórico precisa começar com mensagem da pessoa
  while (history[0]?.role === "assistant") history.shift();

  const message = args.message.trim().slice(0, 4000);
  await supabase.from("ai_messages").insert({ workspace_id: workspaceId, user_id: userId, channel, role: "user", content: message });

  const ctx: ToolContext = { supabase, workspaceId, userId, role: args.role, channel, today: todayISO(), created: [] };
  try {
    const r = await engine.run({ system: buildSystemPrompt({ userName: args.userName, today: ctx.today, workspaceName: args.workspaceName }), history, message, ctx });
    await supabase.rpc("record_ai_tokens", { p_workspace: workspaceId, p_input: r.inputTokens, p_output: r.outputTokens });
    await supabase.from("ai_messages").insert({ workspace_id: workspaceId, user_id: userId, channel, role: "assistant", content: r.text.slice(0, 8000), pending_action_ids: ctx.created.length ? ctx.created : null });
    return { ok: true, reply: r.text, pendingIds: ctx.created };
  } catch (e) {
    // falha do provedor não deixa gravação parcial: ações pendentes criadas continuam só pendentes
    logger.error("assistant.provider_failed", { workspaceId, engine: engine.name, message: (e as Error).message });
    return { ok: false, reason: "provider_error", message: "O assistente está indisponível agora. Nada foi registrado. Tente novamente em instantes." };
  }
}

/** Confirmação vinda da pessoa (botão no app ou resposta no WhatsApp) — nunca da IA. */
export async function confirmPendingAction(supabase: ServerSupabase, id: string, hash: string) {
  const { data, error } = await supabase.rpc("confirm_pending_action", { p_id: id, p_hash: hash });
  if (error) return { ok: false as const, error };
  if (data === null) return { ok: false as const, expired: true };
  return { ok: true as const, ids: (data ?? []) as string[] };
}
