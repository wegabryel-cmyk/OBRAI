import type { Metadata } from "next";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/domains/money/money";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { can } from "@/domains/access/roles";
import { integrationStatus } from "@/lib/env.server";
import { formatDate } from "@/lib/format";
import { cancelSubscriptionAction, startCheckoutAction, startTrialAction } from "@/domains/billing/actions";

export const metadata: Metadata = { title: "Plano e limites" };

const STATUS: Record<string, string> = { trialing: "Período de teste", active: "Ativa", past_due: "Pagamento pendente", unpaid: "Inadimplente", cancelled: "Cancelada", expired: "Expirada" };
type Limits = { max_active_projects: number; max_members: number; storage_mb: number; ai_monthly_credits: number };

export default async function PlanPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const owner = can(ctx.role, "billing.manage");
  const billingOn = integrationStatus().billing;
  const [{ data: sub }, { data: plans }, { count: activeProjects }, { count: members }, { data: charges }] = await Promise.all([
    supabase.from("subscriptions").select("plan_code, status, current_period_end, cancel_at_period_end, trial_used, trial_ends_at").eq("workspace_id", ctx.workspaceId).maybeSingle(),
    supabase.from("plans").select("code, name, price_cents, billing_interval, limits, is_public, trial_days, duration_months").eq("is_public", true).order("sort_order"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("workspace_id", ctx.workspaceId).not("status", "in", "(completed,archived,cancelled)"),
    supabase.from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", ctx.workspaceId).eq("status", "active"),
    supabase.from("billing_charges").select("id, plan_code, amount_cents, discount_cents, status, billing_type, due_date, paid_at, invoice_url, created_at").eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false }).limit(24),
  ]);
  const paidPlan = sub && sub.plan_code !== "free" && ["active", "past_due", "trialing"].includes(sub.status);
  const planName = new Map((plans ?? []).map((p) => [p.code, p.name]));
  const current = plans?.find((p) => p.code === sub?.plan_code);
  const limits = current?.limits as unknown as Limits | undefined;
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Plano e limites" back={{ href: "/mais", label: "Mais" }} />
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Plano {current?.name ?? sub?.plan_code}</CardTitle>
            <CardDescription>
              Assinatura: {STATUS[sub?.status ?? "active"]}
              {sub?.status === "trialing" && sub.trial_ends_at ? ` até ${formatDate(sub.trial_ends_at)}` : ""}
              {paidPlan && sub?.current_period_end && sub.status !== "trialing" ? ` · ${sub.cancel_at_period_end ? "termina" : "renova"} em ${formatDate(sub.current_period_end)}` : ""}
            </CardDescription>
          </div>
          <Badge>{current && current.price_cents > 0 ? `${formatBRL(current.price_cents)}/${current.billing_interval === "month" ? "mês" : "único"}` : "Grátis"}</Badge>
        </CardHeader>
        {limits && (
          <CardContent className="space-y-4">
            <Usage label="Obras ativas" used={activeProjects ?? 0} max={limits.max_active_projects} />
            <Usage label="Pessoas no workspace" used={members ?? 0} max={limits.max_members} />
            <p className="text-xs text-muted-foreground">Os limites são verificados no servidor e no banco de dados. Se a assinatura ficar inadimplente, for cancelada ou expirar, seus dados continuam guardados (e você pode exportá-los em Privacidade); passam a valer os limites do plano Free.</p>
            {owner && paidPlan && sub?.status !== "trialing" && !sub?.cancel_at_period_end && (
              <ActionButton variant="outline" size="sm" action={cancelSubscriptionAction} confirm="Cancelar a assinatura? Você mantém o plano até o fim do período pago.">Cancelar assinatura</ActionButton>
            )}
          </CardContent>
        )}
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Planos disponíveis</CardTitle>
          <CardDescription>
            {billingOn ? "Pague com Pix, boleto ou cartão na página segura do Asaas. O plano é ativado quando o pagamento é confirmado." : "Contratação online: em breve. Valores provisórios."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2">
            {plans?.map((p) => {
              const l = p.limits as unknown as Limits;
              return (
                <li key={p.code} className={`rounded-lg border p-4 ${p.code === sub?.plan_code ? "border-primary bg-primary-soft/40" : ""}`}>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{p.price_cents ? `${formatBRL(p.price_cents)}${p.billing_interval === "month" ? "/mês" : " (pagamento único)"}` : "R$ 0"}</p>
                  <p className="mt-2 text-sm">{l.max_active_projects} obra(s) ativa(s) · até {l.max_members} pessoas · {l.ai_monthly_credits} créditos de IA/mês</p>
                  {owner && p.trial_days > 0 && !sub?.trial_used && p.code !== sub?.plan_code && (
                    <ActionButton className="mt-3" size="sm" variant="outline" action={startTrialAction.bind(null, p.code)}>Testar grátis por {p.trial_days} dias</ActionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {owner && billingOn && (
        <Card>
          <CardHeader><CardTitle>Contratar ou mudar de plano</CardTitle><CardDescription>O CPF/CNPJ é enviado só ao Asaas para emitir a cobrança; o Obraí não guarda esse dado.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={startCheckoutAction} submitLabel="Ir para o pagamento" className="grid gap-3 sm:grid-cols-2">
              <Field label="Plano" htmlFor="plan">
                <NativeSelect id="plan" name="plan" required defaultValue="">
                  <option value="" disabled>Escolha</option>
                  {plans?.filter((p) => p.price_cents > 0).map((p) => <option key={p.code} value={p.code}>{p.name} · {formatBRL(p.price_cents)}{p.billing_interval === "month" ? "/mês" : " único"}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Forma de pagamento" htmlFor="billing_type">
                <NativeSelect id="billing_type" name="billing_type" defaultValue="PIX">
                  <option value="PIX">Pix</option><option value="BOLETO">Boleto</option><option value="CREDIT_CARD">Cartão de crédito</option>
                </NativeSelect>
              </Field>
              <Field label="CPF ou CNPJ do pagador" htmlFor="cpf_cnpj"><Input id="cpf_cnpj" name="cpf_cnpj" required inputMode="numeric" autoComplete="off" /></Field>
              <Field label="Cupom (opcional)" htmlFor="coupon"><Input id="coupon" name="coupon" maxLength={30} autoCapitalize="characters" /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )}

      {owner && !!charges?.length && (
        <Card>
          <CardHeader><CardTitle>Histórico de cobranças</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {charges.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{planName.get(c.plan_code) ?? c.plan_code} · {formatDate(c.paid_at ?? c.created_at)}</span>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums">{formatBRL(Number(c.amount_cents))}</span>
                    <Badge variant={c.status === "confirmed" ? "default" : "outline"}>{CHARGE_STATUS[c.status] ?? c.status}</Badge>
                    {c.invoice_url && c.status !== "cancelled" && <a href={c.invoice_url} target="_blank" rel="noopener noreferrer" className="text-primary underline">Fatura</a>}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const CHARGE_STATUS: Record<string, string> = { pending: "Aguardando pagamento", confirmed: "Pago", overdue: "Vencida", refunded: "Estornada", cancelled: "Cancelada", failed: "Falhou" };

function Usage({ label, used, max }: { label: string; used: number; max: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{used} de {max}</span></div>
      <Progress value={(used / Math.max(max, 1)) * 100} tone={used >= max ? "accent" : "primary"} label={label} />
    </div>
  );
}
