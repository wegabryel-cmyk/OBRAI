import type { Metadata } from "next";
import Link from "next/link";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FileSpreadsheet, Lock } from "lucide-react";
import { ImportWizard } from "@/components/finance/import-wizard";

export const metadata: Metadata = { title: "Importar planilha" };

export default async function ImportPage(props: PageProps<"/financeiro/importar">) {
  const sp = await props.searchParams;
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false });
  const wanted = typeof sp.obra === "string" ? sp.obra : undefined;
  return (
    <div className="max-w-5xl">
      <PageHeader title="Importar planilha" description="Traga os gastos que você já anotou no Excel ou Google Planilhas." back={{ href: "/financeiro", label: "Financeiro" }} />
      {!can(ctx.role, "finance.write") ? (
        <EmptyState icon={Lock} title="Sem permissão" description="Seu perfil não permite importar lançamentos." />
      ) : !projects?.length ? (
        <EmptyState icon={FileSpreadsheet} title="Cadastre uma obra primeiro" description="Os gastos importados ficam vinculados a uma obra." action={<Link className="text-primary underline" href="/obras/nova">Cadastrar obra</Link>} />
      ) : (
        <Card><CardContent className="pt-5">
          <ImportWizard projects={projects} defaultProject={projects.find((p) => p.id === wanted)?.id ?? projects[0]!.id} />
        </CardContent></Card>
      )}
    </div>
  );
}
