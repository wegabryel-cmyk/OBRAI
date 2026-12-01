import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { createProjectAction } from "@/domains/projects/actions";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata: Metadata = { title: "Nova obra" };

export default async function NewProjectPage() {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.create")) redirect("/obras");
  return (
    <div>
      <PageHeader title="Nova obra" back={{ href: "/obras", label: "Obras" }} />
      <ProjectForm action={createProjectAction} mode="create" />
    </div>
  );
}
