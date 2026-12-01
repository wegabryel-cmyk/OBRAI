import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { EntryForm } from "@/components/finance/entry-form";

export const metadata: Metadata = { title: "Novo lançamento" };

export default async function NewEntryPage({ searchParams }: PageProps<"/financeiro/novo">) {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) redirect("/financeiro");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: projects }, { data: categories }, { data: stages }, { data: accounts }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).not("status", "in", "(archived,cancelled)").order("created_at"),
    supabase.from("finance_categories").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("name"),
    supabase.from("project_stages").select("id, name, project_id").eq("workspace_id", ctx.workspaceId).order("position"),
    supabase.from("finance_accounts").select("id, name").eq("workspace_id", ctx.workspaceId).is("archived_at", null).order("created_at"),
  ]);
  const kind = sp.tipo === "contribution" || sp.tipo === "income" || sp.tipo === "refund" ? sp.tipo : "expense";
  const obra = typeof sp.obra === "string" && projects?.some((p) => p.id === sp.obra) ? sp.obra : projects?.length === 1 ? projects[0]!.id : "";
  return (
    <div>
      <PageHeader title={kind === "contribution" ? "Novo aporte" : "Novo lançamento"} back={{ href: "/financeiro", label: "Financeiro" }} />
      <EntryForm kind={kind} projectId={obra} today={todayISO()} projects={projects ?? []} categories={categories ?? []} stages={stages ?? []} accounts={accounts ?? []} />
    </div>
  );
}
