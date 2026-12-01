import "server-only";
import { serverEnv } from "@/lib/env.server";

/** Conteúdo de uma mensagem de saída (formato da Cloud API, sem destinatário). */
export type OutPayload =
  | { type: "text"; text: { body: string; preview_url?: boolean } }
  | {
      type: "interactive";
      interactive: {
        type: "button";
        body: { text: string };
        action: { buttons: { type: "reply"; reply: { id: string; title: string } }[] };
      };
    };

export function textMessage(body: string): OutPayload {
  return { type: "text", text: { body: body.slice(0, 4000) } };
}

export function buttonsMessage(body: string, buttons: { id: string; title: string }[]): OutPayload {
  return {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body.slice(0, 1000) },
      action: { buttons: buttons.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) } })) },
    },
  };
}

export function sendingConfigured() {
  return Boolean(serverEnv.WHATSAPP_ACCESS_TOKEN && serverEnv.WHATSAPP_PHONE_NUMBER_ID);
}

export type SendResult = { ok: true; id: string | null } | { ok: false; retryable: boolean; error: string };

/**
 * Envia via Meta Graph API. Só é chamado quando as credenciais existem.
 * ATENÇÃO: não testado contra o serviço real (sem credenciais neste ambiente). Ver docs/WHATSAPP_INTEGRATION.md.
 */
export async function sendViaGraph(phone: string, payload: OutPayload, replyTo?: string | null, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  if (!sendingConfigured()) return { ok: false, retryable: false, error: "not_configured" };
  const url = `https://graph.facebook.com/${serverEnv.WHATSAPP_API_VERSION}/${serverEnv.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${serverEnv.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone,
        ...(replyTo ? { context: { message_id: replyTo } } : {}),
        ...payload,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { code?: number; message?: string } };
    if (res.ok) return { ok: true, id: json.messages?.[0]?.id ?? null };
    // 429 e 5xx: tentar de novo; 4xx: erro definitivo (ex.: fora da janela de 24h, número inválido)
    const retryable = res.status === 429 || res.status >= 500;
    return { ok: false, retryable, error: `http_${res.status}:${json.error?.code ?? ""}` };
  } catch (e) {
    return { ok: false, retryable: true, error: (e as Error).name };
  }
}
