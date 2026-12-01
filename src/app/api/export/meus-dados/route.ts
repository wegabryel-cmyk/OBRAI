import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { allowRequest, RATE_LIMITS } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/auth/dal";
import { logger } from "@/lib/logger";

/** Portabilidade (LGPD art. 18): exporta os dados acessíveis ao titular, respeitando o RLS. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  if (!(await allowRequest(supabase, "export", RATE_LIMITS.export.max, RATE_LIMITS.export.window))) {
    return NextResponse.json({ error: "Muitas exportações em pouco tempo. Aguarde alguns minutos." }, { status: 429 });
  }
  const [profile, consents, memberships, workspaces, projects, stages, entries, payments, suppliers, workers] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("user_consents").select("purpose, document_version, granted_at, revoked_at").eq("user_id", user.id),
    supabase.from("workspace_members").select("workspace_id, role, status, created_at").eq("user_id", user.id),
    supabase.from("workspaces").select("*"),
    supabase.from("projects").select("*"),
    supabase.from("project_stages").select("*"),
    supabase.from("financial_entries").select("*"),
    supabase.from("entry_payments").select("*"),
    supabase.from("suppliers").select("*"),
    supabase.from("workers").select("*"),
  ]);
  logger.info("lgpd.data_export", { userId: user.id });
  const body = JSON.stringify({
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profile.data, consents: consents.data, memberships: memberships.data,
    workspaces: workspaces.data, projects: projects.data, project_stages: stages.data,
    financial_entries: entries.data, entry_payments: payments.data, suppliers: suppliers.data, workers: workers.data,
  }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="obrai-meus-dados-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
