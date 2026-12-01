"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { allowRequest, RATE_LIMITS } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { findOrCreateSupplier } from "./service";
import { IMPORT_MAX_ROWS, importFingerprint, normalize, parseDateBR } from "./import";

const rowSchema = z.object({
  line: z.number().int(),
  date: z.string(),
  description: z.string().trim().min(2).max(200),
  amount_cents: z.number().int().positive().max(99_999_999_999_99),
  category: z.string().max(60).default(""),
  supplier: z.string().max(120).default(""),
  paid: z.boolean(),
  due_date: z.string().nullable(),
});

const inputSchema = z.object({
  project_id: z.uuid(),
  rows: z.array(rowSchema).min(1).max(IMPORT_MAX_ROWS),
  dryRun: z.boolean(),
  includePossibleDuplicates: z.boolean().default(false),
});

export type ImportLineResult = { line: number; status: "new" | "duplicate" | "possible_duplicate" | "imported" | "error"; message?: string };

function key(projectId: string, r: z.infer<typeof rowSchema>) {
  return "import:" + createHash("sha256").update(importFingerprint(projectId, r)).digest("hex").slice(0, 40);
}

/**
 * Importa despesas de uma planilha para uma obra.
 * dryRun=true devolve a prévia (novas, duplicadas, possíveis duplicadas) sem gravar nada.
 * Reimportar o mesmo arquivo não duplica lançamentos (chave de idempotência por linha).
 */
export async function importEntriesAction(input: unknown): Promise<ActionResult<{ results: ImportLineResult[]; imported: number }>> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Seu perfil não permite importar lançamentos.");
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return fail("A planilha tem linhas inválidas. Corrija ou remova as linhas com erro e tente de novo.");
  const { project_id, rows, dryRun, includePossibleDuplicates } = parsed.data;
  const supabase = await createClient();
  if (!dryRun && !(await allowRequest(supabase, "import", RATE_LIMITS.import.max, RATE_LIMITS.import.window))) {
    return fail("Muitas importações em pouco tempo. Aguarde alguns minutos.");
  }

  const { data: project } = await supabase.from("projects").select("id").eq("id", project_id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!project) return fail("Obra não encontrada.");

  // revalida datas no servidor
  for (const r of rows) {
    if (parseDateBR(r.date) !== r.date) return fail(`Linha ${r.line}: data inválida.`);
    if (r.due_date && parseDateBR(r.due_date) !== r.due_date) return fail(`Linha ${r.line}: vencimento inválido.`);
  }

  const keys = rows.map((r) => key(project_id, r));
  const { data: existing } = await supabase.from("financial_entries").select("idempotency_key").eq("workspace_id", ctx.workspaceId).in("idempotency_key", keys);
  const existingKeys = new Set((existing ?? []).map((e) => e.idempotency_key));

  const dates = rows.map((r) => r.date).sort();
  const { data: sameDay } = await supabase
    .from("financial_entries")
    .select("competence_date, amount_cents")
    .eq("workspace_id", ctx.workspaceId)
    .eq("project_id", project_id)
    .is("cancelled_at", null)
    .is("reversed_at", null)
    .gte("competence_date", dates[0]!)
    .lte("competence_date", dates[dates.length - 1]!);
  const sameDaySet = new Set((sameDay ?? []).map((e) => `${e.competence_date}|${e.amount_cents}`));

  const { data: cats } = await supabase.from("finance_categories").select("id, name, slug").eq("workspace_id", ctx.workspaceId).is("archived_at", null);
  const catByName = new Map((cats ?? []).map((c) => [normalize(c.name), c.id]));
  const fallbackCat = (cats ?? []).find((c) => c.slug === "outros")?.id ?? null;

  const seen = new Set<string>();
  const results: ImportLineResult[] = [];
  let imported = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const k = keys[i]!;
    if (existingKeys.has(k) || seen.has(k)) {
      results.push({ line: r.line, status: "duplicate", message: "Já importada antes" });
      continue;
    }
    seen.add(k);
    const possible = sameDaySet.has(`${r.date}|${r.amount_cents}`);
    if (dryRun) {
      results.push({ line: r.line, status: possible ? "possible_duplicate" : "new", message: possible ? "Já existe lançamento com mesmo valor e data" : undefined });
      continue;
    }
    if (possible && !includePossibleDuplicates) {
      results.push({ line: r.line, status: "possible_duplicate", message: "Não importada (possível duplicidade)" });
      continue;
    }
    try {
      const supplierId = r.supplier ? await findOrCreateSupplier(supabase, ctx.workspaceId, r.supplier) : null;
      const { error } = await supabase.rpc("record_entry", {
        p: {
          workspace_id: ctx.workspaceId,
          project_id,
          kind: "expense",
          description: r.description,
          amount_cents: r.amount_cents,
          category_id: (r.category && catByName.get(normalize(r.category))) || fallbackCat,
          supplier_id: supplierId,
          competence_date: r.date,
          due_date: r.paid ? r.date : (r.due_date ?? r.date),
          paid: r.paid,
          paid_on: r.date,
          source: "import",
          idempotency_key: k,
        },
      });
      if (error) {
        results.push({ line: r.line, status: error.message.includes("duplicate key") ? "duplicate" : "error", message: error.message.includes("duplicate key") ? "Já importada antes" : "Não foi possível importar" });
      } else {
        imported++;
        results.push({ line: r.line, status: "imported" });
      }
    } catch (e) {
      logger.warn("finance.import_row_failed", { workspaceId: ctx.workspaceId, message: (e as Error).message });
      results.push({ line: r.line, status: "error", message: "Não foi possível importar" });
    }
  }
  if (!dryRun) {
    logger.info("finance.import", { workspaceId: ctx.workspaceId, rows: rows.length, imported });
    revalidatePath("/financeiro");
    revalidatePath("/inicio");
    revalidatePath(`/obras/${project_id}`);
  }
  return ok({ results, imported }, dryRun ? undefined : `${imported} lançamento(s) importado(s).`);
}
