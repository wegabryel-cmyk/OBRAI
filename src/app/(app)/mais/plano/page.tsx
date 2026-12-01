import type { Metadata } from "next";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/domains/money/money";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = { title: "Plano e limites" };

const STATUS: Record<string, string> = { trialing: "Período de teste", active: "Ativa", past_due: "Pagamento pendente", unpaid: "Inadimplente", cancelled: "Cancelada", expired: "Expirada" };
type Limits = { max_active_projects: number; max_members: number; storage_mb: number; ai_monthly_credits: number };

export default async function PlanPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const [{ data: sub }, { data: plans }, { count: activeProjects }, { count: members }] = await Promise.all([
    supabase.from("subscriptions").select("plan_code, status, current_period_end").eq("workspace_id", ctx.workspaceId).maybeSingle(),
    supabase.from("plans").select("code, name, price_cents, billing_interval, limits, is_public").eq("is_public", true).order("sort_order"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("workspace_id", ctx.workspaceId).not("status", "in", "(completed,archived,cancelled)"),
    supabase.from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", ctx.workspaceId).eq("status", "active"),
  ]);
  const current = plans?.find((p) => p.code === sub?.plan_code);
  const limits = current?.limits as unknown as Limits | undefined;
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Plano e limites" back={{ href: "/mais", label: "Mais" }} />
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div><CardTitle>Plano {current?.name ?? sub?.plan_code}</CardTitle><CardDescription>Assinatura: {STATUS[sub?.status ?? "active"]}</CardDescription></div>
          <Badge>{current && current.price_cents > 0 ? `${formatBRL(current.price_cents)}/${current.billing_interval === "month" ? "mês" : "único"}` : "Grátis"}</Badge>
        </CardHeader>
        {limits && (
          <CardContent className="space-y-4">
            <Usage label="Obras ativas" used={activeProjects ?? 0} max={limits.max_active_projects} />
            <Usage label="Pessoas no workspace" used={members ?? 0} max={limits.max_members} />
            <p className="text-xs text-muted-foreground">Os limites são verificados no servidor e no banco de dados. Se a assinatura ficar inadimplente, seus dados continuam guardados e os limites do plano Free passam a valer.</p>
          </CardContent>
        )}
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Planos disponíveis</CardTitle>
          <CardDescription>A contratação online será liberada em breve (integração de pagamentos em desenvolvimento). Valores provisórios.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2">
            {plans?.map((p) => {
              const l = p.limits as unknown as Limits;
              return (
                <li key={p.code} className={`rounded-lg border p-4 ${p.code === sub?.plan_code ? "border-primary bg-primary-soft/40" : ""}`}>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{p.price_cents ? `${formatBRL(p.price_cents)}${p.billing_interval === "month" ? "/mês" : " (pagamento único)"}` : "R$ 0"}</p>
                  <p className="mt-2 text-sm">{l.max_active_projects} obra(s) ativa(s) · até {l.max_members} pessoas</p>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Usage({ label, used, max }: { label: string; used: number; max: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{used} de {max}</span></div>
      <Progress value={(used / Math.max(max, 1)) * 100} tone={used >= max ? "accent" : "primary"} label={label} />
    </div>
  );
}
