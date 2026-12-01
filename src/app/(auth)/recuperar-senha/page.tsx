"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction } from "@/domains/auth/actions";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState(requestPasswordResetAction, null);
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Recuperar senha</h1>
        <p className="text-muted-foreground">Informe seu e-mail e enviaremos um link para criar uma nova senha.</p>
      </div>
      <form action={action} className="space-y-4" noValidate>
        {state?.ok && <FormMessage tone="success">{state.message}</FormMessage>}
        {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
        <Field label="E-mail" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <SubmitButton className="w-full" size="lg" pendingText="Enviando…">Enviar link</SubmitButton>
        <p className="text-center text-sm"><Link href="/entrar" className="font-medium text-primary hover:underline">Voltar para o login</Link></p>
      </form>
    </div>
  );
}
