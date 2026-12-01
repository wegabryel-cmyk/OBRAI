"use client";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { updateProfileAction } from "@/domains/account/actions";
import { UF } from "@/domains/projects/constants";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function ProfileForm({ defaults }: { defaults: { full_name: string; phone: string; city: string; state: string } }) {
  const [state, action] = useActionState(updateProfileAction, null);
  useEffect(() => { if (state?.ok) toast.success(state.message ?? "Salvo."); }, [state]);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Nome" htmlFor="full_name" error={fe?.full_name?.[0]}><Input id="full_name" name="full_name" defaultValue={defaults.full_name} /></Field>
      <Field label="Telefone" htmlFor="phone" optional error={fe?.phone?.[0]}><Input id="phone" name="phone" type="tel" defaultValue={defaults.phone} /></Field>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="Cidade" htmlFor="city" optional><Input id="city" name="city" defaultValue={defaults.city} /></Field>
        <Field label="UF" htmlFor="state" optional>
          <NativeSelect id="state" name="state" defaultValue={defaults.state}>
            <option value="">—</option>
            {UF.map((u) => <option key={u} value={u}>{u}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <SubmitButton pendingText="Salvando…">Salvar</SubmitButton>
    </form>
  );
}
