import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Job diário: encerra testes vencidos, cancelamentos no fim do período e inadimplência prolongada (sem apagar dados). */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv.SUPABASE_SECRET_KEY) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data, error } = await createAdminClient().rpc("expire_subscriptions");
  if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ ok: true, updated: data }, { headers: { "Cache-Control": "no-store" } });
}
