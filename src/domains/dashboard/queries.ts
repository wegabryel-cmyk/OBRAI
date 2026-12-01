import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import { ACTIVE_STATUSES } from "@/domains/projects/constants";
import type { EntryRow } from "@/domains/finance/service";

export async function loadDashboard(supabase: ServerSupabase, workspaceId: string, projectId?: string) {
  let projectsQ = supabase
    .from("projects")
    .select("id, name, status, budget_cents, physical_progress_override, budget_alert_thresholds, expected_end_date")
    .eq("workspace_id", workspaceId)
    .in("status", ACTIVE_STATUSES)
    .order("created_at");
  if (projectId) projectsQ = projectsQ.eq("id", projectId);
  const { data: projects } = await projectsQ;
  const ids = (projects ?? []).map((p) => p.id);
  if (!ids.length) return { projects: [], finance: [], stages: [], upcoming: [], recent: [], monthly: [] };

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
  const from = sixMonthsAgo.toISOString().slice(0, 10);

  const [finance, stages, upcoming, recent, monthly] = await Promise.all([
    supabase.from("v_project_finance").select("*").in("project_id", ids),
    supabase.from("v_stage_finance").select("project_id, planned_cents, physical_progress, committed_cents").in("project_id", ids),
    supabase
      .from("v_entries")
      .select("id, description, open_cents, due_date, status, project_id")
      .eq("workspace_id", workspaceId)
      .in("project_id", ids)
      .eq("kind", "expense")
      .in("status", ["pending", "overdue", "partially_paid"])
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(6),
    supabase
      .from("v_entries")
      .select("id, description, amount_cents, kind, status, competence_date, source, project_id")
      .eq("workspace_id", workspaceId)
      .in("project_id", ids)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("v_entries")
      .select("amount_cents, paid_cents, competence_date, status")
      .eq("workspace_id", workspaceId)
      .in("project_id", ids)
      .eq("kind", "expense")
      .not("status", "in", "(cancelled,reversed)")
      .gte("competence_date", from),
  ]);

  // Agregação mensal (comprometido por mês de competência)
  const months: { key: string; label: string; committed: number; paid: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(sixMonthsAgo);
    d.setMonth(sixMonthsAgo.getMonth() + i);
    const key = d.toISOString().slice(0, 7);
    months.push({ key, label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), committed: 0, paid: 0 });
  }
  for (const e of monthly.data ?? []) {
    const m = months.find((x) => x.key === String(e.competence_date).slice(0, 7));
    if (m) {
      m.committed += Number(e.amount_cents);
      m.paid += Number(e.paid_cents);
    }
  }

  return {
    projects: projects ?? [],
    finance: finance.data ?? [],
    stages: stages.data ?? [],
    upcoming: (upcoming.data ?? []) as Pick<EntryRow, "id" | "description" | "open_cents" | "due_date" | "status" | "project_id">[],
    recent: (recent.data ?? []) as Pick<EntryRow, "id" | "description" | "amount_cents" | "kind" | "status" | "competence_date" | "source" | "project_id">[],
    monthly: months,
  };
}
