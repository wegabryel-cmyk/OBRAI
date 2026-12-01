import Link from "next/link";
import { Check } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { formatBRL } from "@/domains/money/money";
import { Button } from "@/components/ui/button";
import type { Database } from "@/lib/supabase/database.types";

type Limits = { max_active_projects: number; max_members: number; storage_mb: number; ai_monthly_credits: number };

const FEATURE_LABEL: Record<string, string> = {
  finance_basic: "Financeiro básico",
  finance_full: "Financeiro completo",
  shopping_list: "Lista de compras",
  schedule_basic: "Cronograma básico",
  purchases: "Compras e cotações",
  labor: "Mão de obra e diárias",
  reports: "Relatórios",
  reports_advanced: "Relatórios avançados",
  whatsapp_assistant: "Assistente (app e WhatsApp)",
  audio: "Áudios (em breve)",
  documents_ai: "Leitura de documentos (em breve)",
  shared_management: "Gestão compartilhada",
  auto_alerts: "Alertas automáticos",
  profitability: "Controle de rentabilidade (em breve)",
  consolidated_reports: "Relatórios consolidados",
};

/** Planos lidos do banco (preços e limites são dados, não código). */
export async function PlansGrid() {
  const supabase = createClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data: plans } = await supabase.from("plans").select("code, name, price_cents, billing_interval, duration_months, limits, features, trial_days").eq("is_public", true).order("sort_order");
  if (!plans?.length) return <p className="text-muted-foreground">Não foi possível carregar os planos agora.</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {plans.map((p) => {
        const l = p.limits as unknown as Limits;
        const highlight = p.code === "smart";
        return (
          <li key={p.code} className={`flex flex-col rounded-xl border bg-surface p-5 ${highlight ? "border-primary shadow-md" : ""}`}>
            {highlight && <span className="mb-2 w-fit rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary-soft-foreground">Mais completo para uma família</span>}
            <h3 className="text-lg font-semibold">{p.name}</h3>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {p.price_cents ? formatBRL(p.price_cents) : "R$ 0"}
              <span className="text-sm font-normal text-muted-foreground">{p.price_cents ? (p.billing_interval === "month" ? "/mês" : ` por ${p.duration_months ?? 12} meses`) : ""}</span>
            </p>
            {p.trial_days > 0 && <p className="text-sm text-primary">{p.trial_days} dias para testar</p>}
            <ul className="mt-4 flex-1 space-y-1.5 text-sm">
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden />{l.max_active_projects === 1 ? "1 obra ativa" : `Até ${l.max_active_projects} obras ativas`}</li>
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden />Até {l.max_members} pessoas</li>
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden />{l.storage_mb >= 1024 ? `${Math.round(l.storage_mb / 1024)} GB` : `${l.storage_mb} MB`} para fotos e documentos</li>
              {l.ai_monthly_credits > 0 && <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden />{l.ai_monthly_credits} mensagens com o assistente por mês</li>}
              {(p.features ?? []).map((f) => FEATURE_LABEL[f] && <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden />{FEATURE_LABEL[f]}</li>)}
            </ul>
            <Button asChild className="mt-5" variant={highlight ? "default" : "outline"}><Link href="/cadastro">{p.price_cents ? "Começar grátis e assinar depois" : "Começar grátis"}</Link></Button>
          </li>
        );
      })}
    </ul>
  );
}
