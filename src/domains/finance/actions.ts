"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { entryFormSchema, paymentFormSchema, reverseSchema } from "./schemas";
import { closeEntry, findPossibleDuplicates, recordEntry, registerPayment } from "./service";

type Dup = { id: string; description: string; amount_cents: number; competence_date: string };

export async function createEntryAction(
  input: unknown,
  opts: { confirmDuplicate?: boolean } = {},
): Promise<ActionResult<{ ids: string[] } | { duplicates: Dup[] }>> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Seu perfil não permite registrar lançamentos.");
  const parsed = entryFormSchema.safeParse(input);
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();

  if (!opts.confirmDuplicate && parsed.data.installments === 1) {
    const dups = await findPossibleDuplicates(supabase, ctx.workspaceId, parsed.data.project_id || null, parseBRL(parsed.data.amount)!, parsed.data.competence_date);
    if (dups.length) return ok({ duplicates: dups as Dup[] });
  }
  try {
    const ids = await recordEntry(supabase, ctx.workspaceId, parsed.data, "app");
    revalidatePath("/financeiro");
    revalidatePath("/inicio");
    if (parsed.data.project_id) revalidatePath(`/obras/${parsed.data.project_id}`);
    return ok({ ids }, ids.length > 1 ? `${ids.length} parcelas registradas.` : "Lançamento registrado.");
  } catch (e) {
    logger.warn("finance.create_failed", { workspaceId: ctx.workspaceId, message: (e as Error).message });
    return fail(friendlyDbError(e as { message?: string }));
  }
}

export async function registerPaymentAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Seu perfil não permite registrar pagamentos.");
  const parsed = paymentFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  try {
    const supabase = await createClient();
    await registerPayment(supabase, ctx.workspaceId, ctx.user.id, parsed.data);
  } catch (e) {
    return fail(friendlyDbError(e as { message?: string }));
  }
  revalidatePath(`/financeiro/${parsed.data.entry_id}`);
  revalidatePath("/financeiro");
  revalidatePath("/inicio");
  return ok(undefined, "Pagamento registrado.");
}

export async function closeEntryAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Sem permissão.");
  const parsed = reverseSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  if (parsed.data.mode === "reverse" && !can(ctx.role, "budget.revise")) return fail("Somente proprietário, administrador ou sócio podem estornar.");
  try {
    const supabase = await createClient();
    await closeEntry(supabase, ctx.workspaceId, parsed.data.entry_id, parsed.data.mode, parsed.data.reason);
  } catch (e) {
    return fail(friendlyDbError(e as { message?: string }));
  }
  revalidatePath(`/financeiro/${parsed.data.entry_id}`);
  revalidatePath("/financeiro");
  revalidatePath("/inicio");
  return ok(undefined, parsed.data.mode === "cancel" ? "Lançamento cancelado." : "Lançamento estornado. O histórico foi preservado.");
}
