import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import { parseBRL } from "@/domains/money/money";
import type { z } from "zod";
import type { entryFormSchema, paymentFormSchema } from "./schemas";

/**
 * Camada de serviço financeira — compartilhada entre web, assistente de IA e WhatsApp.
 * Recebe SEMPRE um cliente com a sessão do usuário (RLS aplicado). Nunca use o cliente admin aqui.
 */

export type EntryRow = {
  id: string;
  workspace_id: string;
  project_id: string | null;
  kind: string;
  description: string;
  amount_cents: number;
  paid_cents: number;
  open_cents: number;
  status: string;
  competence_date: string;
  due_date: string | null;
  installment_number: number | null;
  installment_total: number | null;
  category_id: string | null;
  stage_id: string | null;
  supplier_id: string | null;
  source: string;
  created_at: string;
};

export async function findOrCreateSupplier(supabase: ServerSupabase, workspaceId: string, name: string): Promise<string | null> {
  const clean = name.trim();
  if (!clean) return null;
  const { data: existing } = await supabase.from("suppliers").select("id").eq("workspace_id", workspaceId).ilike("name", clean).limit(1);
  if (existing?.[0]) return existing[0].id;
  const { data, error } = await supabase.from("suppliers").insert({ workspace_id: workspaceId, name: clean }).select("id").single();
  if (error) throw error;
  return data.id;
}

export async function recordEntry(
  supabase: ServerSupabase,
  workspaceId: string,
  input: z.output<typeof entryFormSchema>,
  source: "app" | "whatsapp" | "web_assistant" | "import" | "automation" = "app",
) {
  const supplierId = input.supplier_name ? await findOrCreateSupplier(supabase, workspaceId, input.supplier_name) : null;
  const payload = {
    workspace_id: workspaceId,
    project_id: input.project_id || null,
    kind: input.kind,
    description: input.description,
    amount_cents: parseBRL(input.amount),
    category_id: input.category_id || null,
    stage_id: input.stage_id || null,
    supplier_id: supplierId,
    account_id: input.account_id || null,
    competence_date: input.competence_date,
    due_date: input.paid === "yes" ? input.due_date || input.competence_date : input.due_date || null,
    payment_method: input.payment_method || null,
    installments: input.installments,
    paid: input.paid === "yes",
    paid_on: input.paid_on || input.competence_date,
    notes: input.notes || null,
    source,
    idempotency_key: input.idempotency_key || null,
  };
  const { data, error } = await supabase.rpc("record_entry", { p: payload });
  if (error) throw error;
  return data as string[];
}

export async function findPossibleDuplicates(supabase: ServerSupabase, workspaceId: string, projectId: string | null, amountCents: number, date: string) {
  const { data } = await supabase.rpc("find_possible_duplicates", {
    p_workspace: workspaceId,
    p_project: projectId as string,
    p_amount_cents: amountCents,
    p_date: date,
  });
  return data ?? [];
}

export async function registerPayment(supabase: ServerSupabase, workspaceId: string, userId: string, input: z.output<typeof paymentFormSchema>) {
  const { error } = await supabase.from("entry_payments").insert({
    workspace_id: workspaceId,
    entry_id: input.entry_id,
    amount_cents: parseBRL(input.amount)!,
    paid_on: input.paid_on,
    account_id: input.account_id || null,
    method: input.method || null,
    notes: input.notes || null,
    created_by: userId,
  });
  if (error) throw error;
}

export async function closeEntry(supabase: ServerSupabase, workspaceId: string, entryId: string, mode: "cancel" | "reverse", reason: string) {
  const now = new Date().toISOString();
  const patch = mode === "cancel" ? { cancelled_at: now, cancel_reason: reason } : { reversed_at: now, reversal_reason: reason };
  const { data, error } = await supabase.from("financial_entries").update(patch).eq("id", entryId).eq("workspace_id", workspaceId).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("forbidden");
}
