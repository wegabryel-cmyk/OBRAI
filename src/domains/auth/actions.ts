"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { newPasswordSchema, resetRequestSchema, safeNext, signInSchema, signUpSchema, TERMS_VERSION } from "./schemas";

async function siteUrl() {
  const h = await headers();
  const origin = h.get("origin");
  return origin && origin.startsWith("http") ? origin : publicEnv.NEXT_PUBLIC_APP_URL;
}

export async function signUpAction(_: ActionResult<{ email: string }> | null, form: FormData): Promise<ActionResult<{ email: string }>> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/onboarding`,
      data: { full_name: parsed.data.full_name, terms_version: TERMS_VERSION },
    },
  });
  if (error) {
    logger.warn("auth.signup_failed", { code: error.code });
    if (error.code === "user_already_exists") return fail("Já existe uma conta com este e-mail. Tente entrar.");
    if (error.code === "weak_password") return fail("Senha fraca. Use letras e números, com 8 ou mais caracteres.");
    if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos.");
    return fail("Não foi possível criar a conta agora. Tente novamente.");
  }
  // Por segurança, a resposta é a mesma quando o e-mail já existe e não confirmado.
  return ok({ email: parsed.data.email });
}

export async function signInAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    logger.info("auth.signin_failed", { code: error.code });
    if (error.code === "email_not_confirmed") return fail("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
    if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos.");
    return fail("E-mail ou senha incorretos.");
  }
  redirect(safeNext(parsed.data.next));
}

export async function requestPasswordResetAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = resetRequestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Informe um e-mail válido.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/redefinir-senha`,
  });
  if (error && error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos.");
  // Resposta idêntica exista ou não a conta (evita enumeração de usuários)
  return ok(undefined, "Se existir uma conta com este e-mail, você receberá um link para criar uma nova senha.");
}

export async function updatePasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return fail("A nova senha precisa ser diferente da atual.");
    return fail("Não foi possível alterar a senha. Solicite um novo link.");
  }
  redirect("/inicio");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}

export async function signOutEverywhereAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/entrar");
}
