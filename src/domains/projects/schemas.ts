import { z } from "zod";
import { parseBRL } from "@/domains/money/money";
import { PROJECT_STATUSES, PROJECT_TYPES, UF } from "./constants";

const opt = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""));

export const projectFormSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome da obra.").max(120),
    type: z.enum(Object.keys(PROJECT_TYPES) as [keyof typeof PROJECT_TYPES, ...(keyof typeof PROJECT_TYPES)[]]),
    status: z.enum(Object.keys(PROJECT_STATUSES) as [keyof typeof PROJECT_STATUSES, ...(keyof typeof PROJECT_STATUSES)[]]).default("planning"),
    description: opt(4000),
    notes: opt(4000),
    address_line: opt(200),
    city: opt(80),
    state: z.enum(UF).optional().or(z.literal("")),
    area_m2: z.string().trim().optional().or(z.literal("")).refine((v) => !v || /^\d{1,7}([.,]\d{1,2})?$/.test(v), "Área inválida."),
    start_date: optDate,
    expected_end_date: optDate,
    physical_progress_override: z
      .string()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || (/^\d{1,3}$/.test(v) && Number(v) <= 100), "Use um número de 0 a 100."),
  })
  .refine((d) => !d.start_date || !d.expected_end_date || d.expected_end_date >= d.start_date, {
    message: "A previsão de conclusão deve ser depois do início.",
    path: ["expected_end_date"],
  });

export function toProjectRow(d: z.output<typeof projectFormSchema>) {
  return {
    name: d.name,
    type: d.type,
    status: d.status,
    description: d.description || null,
    notes: d.notes || null,
    address_line: d.address_line || null,
    city: d.city || null,
    state: d.state || null,
    area_m2: d.area_m2 ? Number(d.area_m2.replace(",", ".")) : null,
    start_date: d.start_date || null,
    expected_end_date: d.expected_end_date || null,
    physical_progress_override: d.physical_progress_override ? Number(d.physical_progress_override) : null,
  };
}

export const budgetRevisionSchema = z.object({
  project_id: z.uuid(),
  budget: z.string().trim().refine((v) => (parseBRL(v) ?? -1) >= 0, "Valor inválido."),
  contingency: z.string().trim().optional().or(z.literal("")).refine((v) => !v || (parseBRL(v) ?? -1) >= 0, "Valor inválido."),
  reason: z.string().trim().min(3, "Explique o motivo da alteração.").max(500),
  stages: z.array(z.object({ stage_id: z.uuid(), planned: z.string().trim() })).max(100),
});

export const stageProgressSchema = z.object({ stage_id: z.uuid(), progress: z.coerce.number().int().min(0).max(100) });
export const newStageSchema = z.object({ project_id: z.uuid(), name: z.string().trim().min(2).max(80) });
