import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { updateProjectAction } from "@/domains/projects/actions";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata: Metadata = { title: "Editar obra" };

export default async function EditProjectPage({ params }: PageProps<"/obras/[id]/editar">) {
  const { id } = await params;
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.update")) redirect(`/obras/${id}`);
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("*").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!p) notFound();
  const action = updateProjectAction.bind(null, p.id);
  return (
    <div>
      <PageHeader title="Editar obra" back={{ href: `/obras/${p.id}`, label: p.name }} />
      <ProjectForm action={action} mode="edit" defaults={{
        name: p.name, type: p.type, status: p.status, description: p.description ?? "", notes: p.notes ?? "",
        address_line: p.address_line ?? "", city: p.city ?? "", state: p.state ?? "", area_m2: p.area_m2 ? String(p.area_m2).replace(".", ",") : "",
        start_date: p.start_date ?? "", expected_end_date: p.expected_end_date ?? "",
        physical_progress_override: p.physical_progress_override !== null ? String(p.physical_progress_override) : "",
      }} />
    </div>
  );
}
