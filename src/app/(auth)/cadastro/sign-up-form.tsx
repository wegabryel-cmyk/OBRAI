"use client";
import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { signUpAction } from "@/domains/auth/actions";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function SignUpForm() {
  const [state, action] = useActionState(signUpAction, null);
  if (state?.ok) {
    return (
      <div className="space-y-4 rounded-lg border bg-surface p-6 text-center shadow-card">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <MailCheck className="size-6" aria-hidden />
        </div>
        <h2 className="text-lg font-semibold">Confirme seu e-mail</h2>
        <p className="text-sm text-muted-foreground">
          Enviamos um link para <strong className="text-foreground">{state.data.email}</strong>. Abra o e-mail e toque em
          “Confirmar meu e-mail” para continuar.
        </p>
        <p className="text-xs text-muted-foreground">Não chegou? Veja a caixa de spam ou aguarde alguns minutos.</p>
      </div>
    );
  }
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Seu nome" htmlFor="full_name" error={fe?.full_name?.[0]}>
        <Input id="full_name" name="full_name" autoComplete="name" required aria-invalid={!!fe?.full_name} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={fe?.email?.[0]}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required aria-invalid={!!fe?.email} />
      </Field>
      <Field label="Senha" htmlFor="password" hint="Mínimo de 8 caracteres, com letras e números." error={fe?.password?.[0]}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fe?.password} />
      </Field>
      <div className="space-y-1">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="accept_terms" className="mt-0.5 size-5 accent-[var(--primary)]" required />
          <span>
            Li e aceito os <Link href="/termos" className="font-medium text-primary underline" target="_blank">Termos de Uso</Link> e a{" "}
            <Link href="/privacidade" className="font-medium text-primary underline" target="_blank">Política de Privacidade</Link>.
          </span>
        </label>
        {fe?.accept_terms && <p className="text-xs font-medium text-danger" role="alert">{fe.accept_terms[0]}</p>}
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Criando conta…">Criar conta grátis</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Já tem conta? <Link href="/entrar" className="font-medium text-primary hover:underline">Entrar</Link>
      </p>
    </form>
  );
}
