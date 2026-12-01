export const ENTRY_KINDS = {
  expense: "Despesa",
  contribution: "Aporte",
  income: "Receita",
  refund: "Reembolso recebido",
  transfer: "Transferência entre contas",
} as const;
export type EntryKind = keyof typeof ENTRY_KINDS;

export const ENTRY_STATUS = {
  pending: "A pagar",
  overdue: "Atrasada",
  partially_paid: "Paga em parte",
  paid: "Paga",
  settled: "Concluída",
  cancelled: "Cancelada",
  reversed: "Estornada",
} as const;
export type EntryStatus = keyof typeof ENTRY_STATUS;

export const PAYMENT_METHODS = {
  pix: "Pix",
  cash: "Dinheiro",
  debit_card: "Cartão de débito",
  credit_card: "Cartão de crédito",
  bank_slip: "Boleto",
  bank_transfer: "Transferência/TED",
  check: "Cheque",
  other: "Outro",
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

export const ENTRY_SOURCES = {
  app: "Aplicativo",
  whatsapp: "WhatsApp",
  web_assistant: "Assistente web",
  import: "Importação",
  automation: "Automação",
} as const;

export const ACCOUNT_KINDS = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Dinheiro em espécie",
  credit_card: "Cartão de crédito",
  other: "Outra",
} as const;
