"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { requirePlatformAdmin } from "./guard";

type Prev = ActionResult<unknown> | null;
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const justification = z.string().trim().min(5, "Explique o motivo (mínimo 5 caracteres).").max(500);

const planSchema = z.object({
  code: z.string().min(2).max(40),
  price: z.string().min(1),
  max_active_projects: int(1, 1000),
  max_members: int(1, 1000),
  storage_mb: int(50, 1_000_000),
  ai_monthly_credits: int(0, 1_000_000),
  trial_days: int(0, 60),
  is_active: z.enum(["true", "false"]),
  justification,
});

export async function updatePlanAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { supabase } = await requirePlatformAdmin();
  const parsed = planSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const price = parseBRL(d.price);
  if (price === null || price < 0) return fail("Preço inválido.", { price: ["Use o formato 29,90."] });
  const { error } = await supabase.rpc("admin_update_plan", {
    p_code: d.code,
    p_price_cents: price,
    p_limits: { max_active_projects: d.max_active_projects, max_members: d.max_members, storage_mb: d.storage_mb, ai_monthly_credits: d.ai_monthly_credits },
    p_trial_days: d.trial_days,
    p_is_active: d.is_active === "true",
    p_justification: d.justification,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/admin/planos");
  return ok(undefined, "Plano atualizado e registrado na auditoria.");
}

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Use letras, números, - ou _ (3 a 30)."),
  description: z.string().trim().max(200).optional(),
  kind: z.enum(["percent", "amount"]),
  value: z.string().min(1),
  plans: z.string().optional(),
  max: z.preprocess((v) => (v === "" ? undefined : v), int(1, 1_000_000).optional()),
  valid_until: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  active: z.enum(["true", "false"]),
  justification,
});

export async function upsertCouponAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { supabase } = await requirePlatformAdmin();
  const parsed = couponSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  let percent: number | null = null;
  let amount: number | null = null;
  if (d.kind === "percent") {
    percent = Number.parseInt(d.value, 10);
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) return fail("Percentual entre 1 e 100.", { value: ["Percentual entre 1 e 100."] });
  } else {
    amount = parseBRL(d.value);
    if (!amount || amount <= 0) return fail("Valor inválido.", { value: ["Use o formato 10,00."] });
  }
  const plans = (form.getAll("plans").map(String).filter(Boolean));
  const { error } = await supabase.rpc("admin_upsert_coupon", {
    p_code: d.code,
    p_description: d.description ?? "",
    p_percent: percent as number,
    p_amount_cents: amount as number,
    p_plans: (plans.length ? plans : null) as string[],
    p_max: (d.max ?? null) as number,
    p_valid_until: (d.valid_until ? `${d.valid_until}T23:59:59-03:00` : null) as string,
    p_active: d.active === "true",
    p_justification: d.justification,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/admin/cupons");
  return ok(undefined, "Cupom salvo.");
}

const grantSchema = z.object({ workspace_id: z.uuid(), credits: int(1, 100_000), justification });

export async function grantCreditsAction(_: Prev, form: FormData): Promise<ActionResult> {
  const { supabase } = await requirePlatformAdmin();
  const parsed = grantSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const { error } = await supabase.rpc("admin_grant_ai_credits", { p_workspace: parsed.data.workspace_id, p_credits: parsed.data.credits, p_justification: parsed.data.justification });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/admin/assinaturas");
  return ok(undefined, "Créditos concedidos para este mês.");
}
