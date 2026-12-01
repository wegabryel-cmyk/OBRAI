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
    invalid_plan: "Plano indisponível.",
    invalid_coupon: "Cupom inválido, vencido ou não aceito para este plano.",
    trial_unavailable: "O período de teste não está disponível para este workspace.",
    nothing_to_cancel: "Não há assinatura paga para cancelar.",
    justification_required: "Informe uma justificativa (mínimo de 5 caracteres).",
    invalid_limits: "Limites incompletos: informe obras, pessoas, armazenamento e créditos de IA.",
    reminder_in_past: "Escolha uma data e hora no futuro.",
    too_many_reminders: "Você já tem muitos lembretes ativos. Cancele alguns antes de criar outros.",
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
    purchase_order_already_billed: "Este pedido já tem conta a pagar registrada. Não é possível lançar de novo.",
    quotation_not_open: "Esta cotação já foi usada ou descartada.",
    quotation_empty: "A cotação não tem itens.",
    receipt_exceeds_order: "A quantidade recebida é maior do que a pedida.",
    receipt_empty: "Informe a quantidade recebida de pelo menos um item.",
    item_not_in_order: "Item não pertence a este pedido.",
    po_closed: "Este pedido já foi totalmente entregue ou cancelado.",
    insufficient_stock: "Não há estoque suficiente deste material na obra.",
    attendance_already_paid: "Uma ou mais diárias já foram pagas.",
    no_attendance: "Selecione pelo menos uma diária.",
    invalid_amount: "Valor inválido.",
    invalid_quantity: "Quantidade inválida.",
    dependency_cycle: "Essa dependência criaria um ciclo entre tarefas.",
    diary_already_published: "Este registro já foi publicado.",
    file_not_found: "O arquivo não foi encontrado. Envie novamente.",
    document_deleted: "Este documento já foi excluído.",
    pending_action_changed: "O conteúdo desta ação mudou. Revise o novo resumo antes de confirmar.",
    pending_action_closed: "Esta ação já foi confirmada, cancelada ou substituída.",
    pending_action_immutable: "Esta ação não pode ser alterada.",
    "row-level security": "Você não tem permissão para esta ação.",
    "duplicate key": "Este registro já existe (possível duplicidade).",
  };
  for (const [k, v] of Object.entries(map)) if (m.includes(k)) return v;
  return "Não foi possível concluir. Tente novamente.";
}
