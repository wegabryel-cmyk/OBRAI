import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { asaasEventSchema, toPaymentJson, verifyWebhookToken } from "@/domains/billing/webhook";
import type { Json } from "@/lib/supabase/database.types";

/**
 * Webhook do Asaas. Único caminho que ativa/altera assinatura.
 * Autenticação: cabeçalho asaas-access-token = ASAAS_WEBHOOK_TOKEN. Idempotente pelo id do evento.
 * NÃO testado contra o Asaas real (sem conta neste ambiente).
 */
export async function POST(req: Request) {
  if (!serverEnv.ASAAS_WEBHOOK_TOKEN || !serverEnv.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (!verifyWebhookToken(req.headers.get("asaas-access-token"), serverEnv.ASAAS_WEBHOOK_TOKEN)) {
    logger.warn("billing.bad_webhook_token");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const raw = await req.text();
  if (raw.length > 256_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let parsed;
  try {
    parsed = asaasEventSchema.safeParse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  const payment = toPaymentJson(parsed.data);
  if (!payment) return NextResponse.json({ ok: true, result: "ignored" });

  const { data, error } = await createAdminClient().rpc("apply_billing_event", { p_event_id: parsed.data.id, p_event: parsed.data.event, p_payment: payment as Json });
  if (error) {
    // 500 → o Asaas reenvia; o id do evento garante que não haverá aplicação dupla
    logger.error("billing.apply_failed", { event: parsed.data.event, code: error.code });
    return NextResponse.json({ error: "apply_failed" }, { status: 500 });
  }
  if (data !== "activated" && data !== "duplicate" && data !== "ignored") logger.info("billing.event", { event: parsed.data.event, result: data });
  return NextResponse.json({ ok: true, result: data });
}
