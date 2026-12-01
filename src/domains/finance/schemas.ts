import { z } from "zod";
import { parseBRL } from "@/domains/money/money";
import { PAYMENT_METHODS } from "./constants";

const uuidOrEmpty = z.uuid().optional().or(z.literal(""));
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const money = z
  .string()
  .trim()
  .min(1, "Informe o valor.")
  .refine((v) => (parseBRL(v) ?? 0) > 0, "Valor inválido. Ex.: 150,00");
const method = z.enum(Object.keys(PAYMENT_METHODS) as [keyof typeof PAYMENT_METHODS, ...(keyof typeof PAYMENT_METHODS)[]]);

export const entryFormSchema = z
  .object({
    kind: z.enum(["expense", "contribution", "income", "refund"]),
    description: z.string().trim().min(2, "Descreva o lançamento. Ex.: 20 sacos de cimento").max(200),
    amount: money,
    project_id: uuidOrEmpty,
    category_id: uuidOrEmpty,
    stage_id: uuidOrEmpty,
    supplier_name: z.string().trim().max(120).optional().or(z.literal("")),
    account_id: uuidOrEmpty,
    competence_date: dateStr,
    due_date: dateStr.optional().or(z.literal("")),
    paid: z.enum(["yes", "no"]),
    paid_on: dateStr.optional().or(z.literal("")),
    payment_method: method.optional().or(z.literal("")),
    installments: z.coerce.number().int().min(1).max(360).default(1),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    idempotency_key: z.string().max(100).optional(),
  })
  .refine((d) => d.kind !== "expense" || !!d.project_id, { message: "Escolha a obra.", path: ["project_id"] })
  .refine((d) => d.paid === "yes" || d.kind !== "expense" || !!d.due_date, { message: "Informe o vencimento.", path: ["due_date"] });

export type EntryFormInput = z.input<typeof entryFormSchema>;

export const paymentFormSchema = z.object({
  entry_id: z.uuid(),
  amount: money,
  paid_on: dateStr,
  account_id: uuidOrEmpty,
  method: method.optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const reverseSchema = z.object({
  entry_id: z.uuid(),
  mode: z.enum(["cancel", "reverse"]),
  reason: z.string().trim().min(3, "Explique o motivo.").max(300),
});
