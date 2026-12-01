import { z } from "zod";

export const TERMS_VERSION = "2026-12-01";

const password = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "Senha muito longa.")
  .regex(/[A-Za-z]/, "Use pelo menos uma letra.")
  .regex(/\d/, "Use pelo menos um número.");

export const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Informe seu nome.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.")),
  password,
  accept_terms: z.literal("on", { error: "É preciso aceitar os Termos de Uso e a Política de Privacidade." }),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.")),
  password: z.string().min(1, "Informe sua senha."),
  next: z.string().optional(),
});

export const resetRequestSchema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.")) });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] });

/** Evita open redirect: só aceita caminhos internos. */
export function safeNext(next: string | null | undefined, fallback = "/inicio"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
