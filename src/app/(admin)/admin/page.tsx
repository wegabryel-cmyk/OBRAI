import { requirePlatformAdmin } from "@/domains/admin/guard";
import { integrationStatus, serverEnv } from "@/lib/env.server";
import { formatBRL } from "@/domains/money/money";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Visão geral" };

type Metrics = Record<string, number> & { by_plan: Record<string, number> };

export default async function AdminHome() {
  const { supabase } = await requirePlatformAdmin();
  const { data } = await supabase.rpc("admin_metrics");
  const m = data as unknown as Metrics;
  const integ = integrationStatus();
  const paying = m.paying_subscriptions || 0;
  const ticket = paying ? Math.round(m.mrr_cents / paying) : 0;
  const conversion = m.trials_total ? Math.round((m.trials_converted / m.trials_total) * 100) : null;
  const churn = paying + m.cancellations_30d ? Math.round((m.cancellations_30d / (paying + m.cancellations_30d)) * 1000) / 10 : null;

  const tiles: [string, string, string?][] = [
    ["Usuários", String(m.users)],
    ["Workspaces", String(m.workspaces)],
    ["Obras (ativas)", `${m.projects} (${m.active_projects})`],
    ["Assinantes pagantes", String(paying), `${m.trialing} em teste`],
    ["Receita recorrente mensal (MRR)", formatBRL(m.mrr_cents), "Soma dos preços atuais dos planos mensais ativos"],
    ["Receita recorrente anualizada (ARR)", formatBRL(m.mrr_cents * 12), "MRR × 12"],
    ["Recebido em 30 dias", formatBRL(m.revenue_30d_cents), `${m.confirmed_charges_30d} cobranças confirmadas`],
    ["Ticket médio", formatBRL(ticket), "MRR ÷ assinantes pagantes"],
    ["Novas assinaturas (30 dias)", String(m.new_subscriptions_30d)],
    ["Cancelamentos (30 dias)", String(m.cancellations_30d), churn === null ? undefined : `Churn aproximado: ${churn}%`],
    ["Conversão de testes", conversion === null ? "—" : `${conversion}%`, `${m.trials_converted} de ${m.trials_total}`],
    ["IA no mês", `${m.ai_credits_month} créditos`, `${m.ai_input_tokens_month} tokens de entrada · ${m.ai_output_tokens_month} de saída`],
    ["WhatsApp (30 dias)", `${m.whatsapp_inbound_30d} recebidas`, `${m.whatsapp_outbound_30d} respostas`],
    ["Filas pendentes", String(m.queue_pending), `${m.queue_dead} com falha definitiva`],
    ["Eventos de pagamento sem correspondência (30 dias)", String(m.billing_events_unmatched_30d)],
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">Visão geral</h1>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(([label, value, hint]) => (
          <li key={label}>
            <Card><CardContent className="space-y-1 pt-5"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{value}</p>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</CardContent></Card>
          </li>
        ))}
      </ul>

      <Card>
        <CardHeader><CardTitle>Assinantes por plano</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {Object.entries(m.by_plan ?? {}).map(([plan, n]) => <Badge key={plan} variant="outline">{plan}: {n}</Badge>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Status das integrações</CardTitle><CardDescription>“Configurada” significa que há credenciais; não significa que foi testada com o serviço real.</CardDescription></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {[
            ["IA (Anthropic)", integ.ai],
            ["WhatsApp (Meta)", integ.whatsapp],
            ["Pagamentos (Asaas)", integ.billing, serverEnv.ASAAS_ENVIRONMENT],
            ["Jobs agendados (CRON_SECRET)", Boolean(serverEnv.CRON_SECRET && serverEnv.CRON_SECRET.length >= 16)],
            ["Monitoramento de erros (Sentry)", Boolean(serverEnv.SENTRY_DSN)],
          ].map(([label, okFlag, extra]) => (
            <p key={String(label)} className="flex items-center justify-between gap-3">
              <span>{label}{extra ? ` (${extra})` : ""}</span>
              <Badge variant={okFlag ? "default" : "outline"}>{okFlag ? "Configurada" : "Não configurada"}</Badge>
            </p>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Em breve</CardTitle><CardDescription>Ainda não disponíveis neste painel.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {["Custo estimado e margem por cliente", "Suspensão de contas com justificativa", "Feature flags", "Logs técnicos", "Chamados", "Comunicados", "Modelos de IA", "Usuários administrativos"].map((f) => (
            <Badge key={f} variant="outline" aria-disabled>{f}</Badge>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
