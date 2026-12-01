import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, HardHat } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_STATUSES } from "@/domains/projects/constants";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Escolha a obra" };

const DESTINOS: Record<string, string> = {
  compras: "Compras",
  equipe: "Presença da equipe",
  diario: "Diário de obra",
  cronograma: "Cronograma",
  documentos: "Documentos",
  estoque: "Materiais",
  relatorio: "Relatório",
};

/** Atalho do menu "Registrar": leva direto para a seção da obra (ou pede para escolher quando há várias). */
export default async function ChooseProjectPage(props: PageProps<"/escolher-obra">) {
  const sp = await props.searchParams;
  const destino = typeof sp.destino === "string" && sp.destino in DESTINOS ? sp.destino : "compras";
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).in("status", ACTIVE_STATUSES).order("created_at", { ascending: false });
  if (projects?.length === 1) redirect(`/obras/${projects[0]!.id}/${destino}`);
  return (
    <div className="max-w-xl">
      <PageHeader title={DESTINOS[destino]!} description="Escolha a obra." />
      {!projects?.length ? (
        <EmptyState icon={HardHat} title="Nenhuma obra ativa" description="Cadastre uma obra para começar." action={<Link href="/obras/nova" className="font-medium text-primary underline">Cadastrar obra</Link>} />
      ) : (
        <Card>
          <ul className="divide-y">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/obras/${p.id}/${destino}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-muted">
                  <HardHat className="size-5 text-primary" aria-hidden />
                  <span className="flex-1 font-medium">{p.name}</span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
