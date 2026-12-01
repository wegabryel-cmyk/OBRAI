import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { defaultDeps, runWhatsAppWorker } from "@/domains/whatsapp/processor";

export const maxDuration = 60;

/** Job agendado: reprocessa a fila do WhatsApp (novas tentativas com espera exponencial). */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const stats = await runWhatsAppWorker(defaultDeps(createAdminClient()), { inboundLimit: 25, outboundLimit: 50 });
  return NextResponse.json({ ok: true, ...stats }, { headers: { "Cache-Control": "no-store" } });
}
