import type { Database } from "@/lib/supabase/database.types";

export type NotificationType = Database["public"]["Enums"]["notification_type"];
export type ReminderRepeat = Database["public"]["Enums"]["reminder_repeat"];

export const NOTIFICATION_TYPES: { value: NotificationType; label: string; finance?: boolean }[] = [
  { value: "payment_due_soon", label: "Pagamento perto do vencimento", finance: true },
  { value: "payment_overdue", label: "Pagamento vencido", finance: true },
  { value: "delivery_due_soon", label: "Entrega de material prevista" },
  { value: "delivery_late", label: "Entrega atrasada" },
  { value: "stock_low", label: "Estoque abaixo do mínimo" },
  { value: "task_overdue", label: "Tarefa atrasada" },
  { value: "budget_near_limit", label: "Orçamento perto do limite (90%)", finance: true },
  { value: "budget_exceeded", label: "Orçamento ultrapassado", finance: true },
  { value: "reminder", label: "Meus lembretes" },
  { value: "weekly_summary", label: "Resumo semanal (segunda-feira)", finance: true },
  { value: "monthly_summary", label: "Resumo mensal (dia 1º)", finance: true },
];

export const REPEAT_OPTIONS: { value: ReminderRepeat; label: string }[] = [
  { value: "none", label: "Não repetir" },
  { value: "daily", label: "Todo dia" },
  { value: "weekly", label: "Toda semana" },
  { value: "monthly", label: "Todo mês" },
];

export const BRAZIL_TIMEZONES: { value: string; label: string }[] = [
  { value: "America/Manaus", label: "Manaus (AM)" },
  { value: "America/Sao_Paulo", label: "Brasília / São Paulo (SP, RJ, MG, Sul, GO, DF)" },
  { value: "America/Bahia", label: "Salvador (BA)" },
  { value: "America/Fortaleza", label: "Fortaleza (CE, MA, PI, RN, PB)" },
  { value: "America/Recife", label: "Recife (PE)" },
  { value: "America/Maceio", label: "Maceió (AL, SE)" },
  { value: "America/Belem", label: "Belém (PA, AP)" },
  { value: "America/Santarem", label: "Santarém (oeste do PA)" },
  { value: "America/Araguaina", label: "Palmas (TO)" },
  { value: "America/Cuiaba", label: "Cuiabá (MT)" },
  { value: "America/Campo_Grande", label: "Campo Grande (MS)" },
  { value: "America/Porto_Velho", label: "Porto Velho (RO)" },
  { value: "America/Boa_Vista", label: "Boa Vista (RR)" },
  { value: "America/Rio_Branco", label: "Rio Branco (AC)" },
  { value: "America/Eirunepe", label: "Eirunepé (oeste do AM)" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
];

export const DEFAULT_PREFERENCES = {
  timezone: "America/Manaus",
  digest_hour: 8,
  due_soon_days: 3,
  enabled_types: NOTIFICATION_TYPES.map((t) => t.value),
  in_app: true,
  muted_until: null as string | null,
};
