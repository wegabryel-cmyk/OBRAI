"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/dal";
import { UF } from "@/domains/projects/constants";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Informe seu nome.").max(120),
  phone: z.string().trim().optional().or(z.literal("")).refine((v) => !v || /^\+?[\d\s()-]{10,20}$/.test(v), "Telefone inválido."),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.enum(UF).optional().or(z.literal("")),
});

export async function updateProfileAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({
    full_name: parsed.data.full_name, phone: parsed.data.phone || null, city: parsed.data.city || null, state: parsed.data.state || null,
  }).eq("id", user.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/", "layout");
  return ok(undefined, "Dados atualizados.");
}

const CONSENT_PURPOSES = ["whatsapp_messages", "marketing", "ai_processing"] as const;

export async function setConsentAction(purpose: string, granted: boolean): Promise<ActionResult> {
  const user = await requireUser();
  if (!CONSENT_PURPOSES.includes(purpose as (typeof CONSENT_PURPOSES)[number])) return fail("Finalidade inválida.");
  const supabase = await createClient();
  if (granted) {
    const { error } = await supabase.from("user_consents").insert({ user_id: user.id, purpose, document_version: "v1" });
    if (error) return fail(friendlyDbError(error));
  } else {
    const { error } = await supabase.from("user_consents").update({ revoked_at: new Date().toISOString() })
      .eq("user_id", user.id).eq("purpose", purpose).is("revoked_at", null);
    if (error) return fail(friendlyDbError(error));
  }
  revalidatePath("/mais/privacidade");
  return ok(undefined, granted ? "Autorização registrada." : "Autorização revogada.");
}
