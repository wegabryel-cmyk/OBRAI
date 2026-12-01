import type { Metadata } from "next";
import Link from "next/link";
import { HardHat, MapPin, Plus } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { PROJECT_STATUSES, PROJECT_TYPES, type ProjectStatus, type ProjectType } from "@/domains/projects/constants";
import { formatBRL } from "@/domains/money/money";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Obras" };

export default async function ProjectsPage({ searchParams }: PageProps<"/obras">) {
  const ctx = await requireWorkspace();
  const sp = await searchParams;
  const showArchived = sp.arquivadas === "1";
  const supabase = await createClient();
  let q = supabase.from("projects").select("id, name, type, status, city, state, budget_cents").eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false });
  q = showArchived ? q.in("status", ["archived", "cancelled", "completed"]) : q.not("status", "in", "(archived,cancelled,completed)");
  const { data: projects } = await q;
  const ids = (projects ?? []).map((p) => p.id);
  const { data: fin } = ids.length ? await supabase.from("v_project_finance").select("project_id, paid_cents, budget_cents").in("project_id", ids) : { data: [] };

  return (
    <div>
      <PageHeader title="Obras" description={showArchived ? "Obras concluídas, arquivadas ou canceladas." : "Suas obras em andamento e em planejamento."}
        actions={can(ctx.role, "project.create") ? <Button asChild><Link href="/obras/nova"><Plus /> Nova obra</Link></Button> : undefined} />
      <div className="mb-4 flex gap-2 text-sm">
        <Link href="/obras" className={!showArchived ? "rounded-full bg-primary-soft px-3 py-1 font-medium text-primary-soft-foreground" : "rounded-full px-3 py-1 text-muted-foreground hover:bg-surface-muted"}>Ativas</Link>
        <Link href="/obras?arquivadas=1" className={showArchived ? "rounded-full bg-primary-soft px-3 py-1 font-medium text-primary-soft-foreground" : "rounded-full px-3 py-1 text-muted-foreground hover:bg-surface-muted"}>Encerradas</Link>
      </div>
      {!projects?.length ? (
        <EmptyState icon={HardHat} title={showArchived ? "Nenhuma obra encerrada" : "Nenhuma obra ativa"} description="Cadastre uma obra para acompanhar gastos, etapas e orçamento."
          action={can(ctx.role, "project.create") && !showArchived ? <Button asChild><Link href="/obras/nova">Cadastrar obra</Link></Button> : undefined} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const f = fin?.find((x) => x.project_id === p.id);
            const pct = f && Number(f.budget_cents) > 0 ? Math.floor((Number(f.paid_cents) * 100) / Number(f.budget_cents)) : 0;
            return (
              <li key={p.id}>
                <Link href={`/obras/${p.id}`}>
                  <Card className="h-full space-y-3 p-5 transition-shadow hover:shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-sm text-muted-foreground">{PROJECT_TYPES[p.type as ProjectType]}</p>
                      </div>
                      <Badge variant={p.status === "in_progress" ? "default" : "neutral"}>{PROJECT_STATUSES[p.status as ProjectStatus]}</Badge>
                    </div>
                    {(p.city || p.state) && <p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" aria-hidden />{[p.city, p.state].filter(Boolean).join(" - ")}</p>}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground"><span>{formatBRL(f?.paid_cents ?? 0)} pagos</span><span>de {formatBRL(p.budget_cents)}</span></div>
                      <Progress value={pct} tone="accent" label={`Execução financeira de ${p.name}`} />
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
