import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).optional();

export const diarySchema = z
  .object({
    project_id: z.uuid(),
    entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
    weather: text(60),
    activities: text(5000),
    services: text(5000),
    materials_received: text(2000),
    materials_used: text(2000),
    occurrences: text(3000),
    unforeseen: text(3000),
    notes: text(3000),
    workers_present: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().int().min(0).max(999).optional()),
    status: z.enum(["draft", "published"]).default("published"),
  })
  .refine((d) => [d.activities, d.services, d.occurrences, d.unforeseen, d.notes, d.materials_received, d.materials_used].some((v) => v && v.length > 0), {
    message: "Escreva pelo menos o que foi feito no dia.",
    path: ["activities"],
  });

