"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { requireUser, WORKSPACE_COOKIE } from "@/lib/auth/dal";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { onboardingSchema, toOnboardingPayload } from "./schema";

export async function completeOnboardingAction(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  const user = await requireUser();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_onboarding", { p: toOnboardingPayload(parsed.data) });
  if (error || !data) {
    logger.error("onboarding.failed", { userId: user.id, code: error?.code, message: error?.message });
    return fail(friendlyDbError(error));
  }
  const result = data as { workspace_id: string; project_id: string };
  (await cookies()).set(WORKSPACE_COOKIE, result.workspace_id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });

  const next = parsed.data.next_step ?? "dashboard";
  const redirectTo =
    next === "first_expense"
      ? `/financeiro/novo?obra=${result.project_id}`
      : next === "invite"
        ? "/mais/equipe"
        : "/inicio";
  logger.info("onboarding.completed", { userId: user.id, workspaceId: result.workspace_id });
  return ok({ redirectTo });
}
