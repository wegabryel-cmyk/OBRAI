/** Resultado padronizado de Server Actions (sem lançar erros para o cliente). */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

/** Traduz erros conhecidos do banco (RAISE EXCEPTION / constraints) para mensagens amigáveis. */
export function friendlyDbError(err: { message?: string; code?: string } | null | undefined): string {
  const m = err?.message ?? "";
  const map: Record<string, string> = {
    plan_limit_active_projects: "Seu plano atual não permite mais obras ativas. Conclua/arquive uma obra ou faça upgrade do plano.",
    plan_limit_members: "Seu plano atual atingiu o limite de pessoas no workspace.",
    forbidden: "Você não tem permissão para esta ação.",
    forbidden_budget_change: "Somente proprietário, administrador ou sócio podem alterar valores planejados.",
    payment_exceeds_entry: "O pagamento é maior do que o valor em aberto.",
    entry_not_payable: "Este lançamento está cancelado ou estornado.",
    entry_closed: "Este lançamento já foi encerrado e não pode ser alterado.",
    cancel_requires_no_payments: "Este lançamento já tem pagamentos. Use o estorno para preservar o histórico.",
    amount_below_paid: "O valor não pode ficar menor do que o que já foi pago.",
    invite_invalid: "Este convite é inválido, expirou ou já foi usado.",
    invite_email_mismatch: "Este convite foi enviado para outro e-mail. Entre com a conta convidada.",
    cannot_revoke_owner: "O proprietário não pode ter o acesso revogado.",
    insufficient_stage_budget: "A etapa de origem não tem saldo planejado suficiente.",
    reason_required: "Informe o motivo da alteração.",
    missing_required_fields: "Preencha os campos obrigatórios.",
    "row-level security": "Você não tem permissão para esta ação.",
    "duplicate key": "Este registro já existe (possível duplicidade).",
  };
  for (const [k, v] of Object.entries(map)) if (m.includes(k)) return v;
  return "Não foi possível concluir. Tente novamente.";
}
