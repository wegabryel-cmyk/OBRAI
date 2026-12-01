import { z } from "zod";
import { parseBRL } from "@/domains/money/money";
import { PROJECT_SITUATIONS, PROJECT_TYPES, UF } from "@/domains/projects/constants";

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida").optional().or(z.literal(""));

export const onboardingSchema = z
  .object({
    // Etapa 1 — Perfil
    full_name: z.string().trim().min(2, "Informe seu nome.").max(120),
    phone: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^\+?[\d\s()-]{10,20}$/.test(v), "Telefone inválido. Ex.: (92) 99999-0000"),
    city: optionalText(80),
    state: z.enum(UF).optional().or(z.literal("")),
    // Etapa 2 — Tipo de obra
    project_type: z.enum(Object.keys(PROJECT_TYPES) as [keyof typeof PROJECT_TYPES, ...(keyof typeof PROJECT_TYPES)[]]),
    // Etapa 3 — Situação atual
    situation: z.enum(Object.keys(PROJECT_SITUATIONS) as [keyof typeof PROJECT_SITUATIONS, ...(keyof typeof PROJECT_SITUATIONS)[]]),
    // Etapa 4 — Dados básicos
    project_name: z.string().trim().min(2, "Dê um nome para a obra. Ex.: Casa da praia").max(120),
    address_line: optionalText(200),
    area_m2: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^\d{1,7}([.,]\d{1,2})?$/.test(v), "Área inválida. Ex.: 120 ou 85,5"),
    budget: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || (parseBRL(v) ?? -1) >= 0, "Valor inválido. Ex.: 250.000,00"),
    start_date: optionalDate,
    expected_end_date: optionalDate,
    // Etapa 5 — Configuração
    stage_mode: z.enum(["default", "custom", "none"]),
    custom_stages: z.array(z.string().trim().max(80)).max(40).optional(),
    accept_whatsapp: z.boolean().optional(),
    next_step: z.enum(["dashboard", "first_expense", "invite"]).optional(),
  })
  .refine((d) => !d.start_date || !d.expected_end_date || d.expected_end_date >= d.start_date, {
    message: "A previsão de conclusão deve ser depois do início.",
    path: ["expected_end_date"],
  });

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Converte o formulário validado no payload do RPC complete_onboarding. */
export function toOnboardingPayload(d: OnboardingInput) {
  return {
    full_name: d.full_name,
    phone: d.phone || null,
    city: d.city || null,
    state: d.state || null,
    project_type: d.project_type,
    situation: d.situation,
    project_name: d.project_name,
    address_line: d.address_line || null,
    area_m2: d.area_m2 ? d.area_m2.replace(",", ".") : null,
    budget_cents: d.budget ? parseBRL(d.budget) : 0,
    start_date: d.start_date || null,
    expected_end_date: d.expected_end_date || null,
    stage_mode: d.stage_mode,
    custom_stages: (d.custom_stages ?? []).filter(Boolean),
    accept_whatsapp: !!d.accept_whatsapp,
  };
}
