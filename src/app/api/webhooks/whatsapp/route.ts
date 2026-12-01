import { after, NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { verifyMetaSignature } from "@/domains/whatsapp/signature";
import { parseWebhookPayload } from "@/domains/whatsapp/parse";
import { defaultDeps, runWhatsAppWorker } from "@/domains/whatsapp/processor";

export const maxDuration = 60;

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Verificação do webhook pela Meta (hub.challenge). */
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const token = serverEnv.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (token && p.get("hub.mode") === "subscribe" && safeEqual(p.get("hub.verify_token") ?? "", token)) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new NextResponse("forbidden", { status: 403 });
}

/**
 * Recebe mensagens. Fluxo: assinatura HMAC → extrai mensagens → grava na fila (dedupe por wamid)
 * → responde 200 rapidamente → processa depois da resposta (after) e também pelo job agendado.
 */
export async function POST(req: NextRequest) {
  if (!serverEnv.META_APP_SECRET || !serverEnv.SUPABASE_SECRET_KEY) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  const raw = await req.text();
  if (raw.length > 512_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), serverEnv.META_APP_SECRET)) {
    logger.warn("whatsapp.bad_signature");
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const messages = parseWebhookPayload(body);
  if (messages.length) {
    const admin = createAdminClient();
    const rows = messages.map((m) => ({
      wamid: m.wamid,
      phone: m.phone,
      message_type: m.type,
      body: { text: m.text, buttonId: m.buttonId, mediaType: m.mediaType },
    }));
    const { error } = await admin.from("whatsapp_inbound").upsert(rows, { onConflict: "wamid", ignoreDuplicates: true });
    if (error) {
      // 500 faz a Meta reenviar; o dedupe por wamid evita processar duas vezes
      logger.error("whatsapp.enqueue_failed", { code: error.code });
      return NextResponse.json({ error: "enqueue_failed" }, { status: 500 });
    }
    after(async () => {
      try {
        await runWhatsAppWorker(defaultDeps(admin), { inboundLimit: 5 });
      } catch (e) {
        logger.error("whatsapp.after_worker_failed", { message: (e as Error).message });
      }
    });
  }
  return NextResponse.json({ ok: true });
}
