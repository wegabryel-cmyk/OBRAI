import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export const maxDuration = 60;

/** Job agendado (sugestão: a cada 15 minutos): gera avisos, lembretes e resumos. Idempotente. */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data, error } = await createAdminClient().rpc("generate_notifications", {});
  if (error) {
    logger.error("notifications.generate_failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: "generate_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, created: data }, { headers: { "Cache-Control": "no-store" } });
}
