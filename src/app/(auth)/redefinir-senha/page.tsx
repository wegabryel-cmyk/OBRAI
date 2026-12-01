"use client";
import { useActionState } from "react";
import { updatePasswordAction } from "@/domains/auth/actions";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export default function ResetPasswordPage() {
  const [state, action] = useActionState(updatePasswordAction, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Criar nova senha</h1>
        <p className="text-muted-foreground">Escolha uma senha que você não usa em outros sites.</p>
      </div>
      <form action={action} className="space-y-4" noValidate>
        {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
        <Field label="Nova senha" htmlFor="password" hint="Mínimo de 8 caracteres, com letras e números." error={fe?.password?.[0]}>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        <Field label="Repita a nova senha" htmlFor="confirm" error={fe?.confirm?.[0]}>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </Field>
        <SubmitButton className="w-full" size="lg" pendingText="Salvando…">Salvar nova senha</SubmitButton>
      </form>
    </div>
  );
}
