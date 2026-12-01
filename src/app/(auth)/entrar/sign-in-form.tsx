"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/domains/auth/actions";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function SignInForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action] = useActionState(signInAction, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && <FormMessage tone="error">O link expirou ou já foi usado. Entre ou peça um novo link.</FormMessage>}
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" htmlFor="email" error={fe?.email?.[0]}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required aria-invalid={!!fe?.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={fe?.password?.[0]}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!fe?.password} />
      </Field>
      <div className="flex justify-end">
        <Link href="/recuperar-senha" className="text-sm font-medium text-primary hover:underline">Esqueci minha senha</Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Entrando…">Entrar</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href={next ? `/cadastro?next=${encodeURIComponent(next)}` : "/cadastro"} className="font-medium text-primary hover:underline">Criar conta grátis</Link>
      </p>
    </form>
  );
}
