"use client";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { registerPaymentAction, closeEntryAction } from "@/domains/finance/actions";
import { centsToInput } from "@/domains/money/money";
import { PAYMENT_METHODS } from "@/domains/finance/constants";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function PaymentForm({ entryId, openCents, today, accounts }: { entryId: string; openCents: number; today: string; accounts: { id: string; name: string }[] }) {
  const [state, action] = useActionState(registerPaymentAction, null);
  useEffect(() => { if (state?.ok) toast.success(state.message ?? "Pagamento registrado."); }, [state]);
  return (
    <form action={action} className="space-y-3 rounded-lg border bg-surface-muted/50 p-4" key={openCents}>
      <p className="text-sm font-medium">Registrar pagamento</p>
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <input type="hidden" name="entry_id" value={entryId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Valor" htmlFor="amount" hint="Pode ser parcial."><Input id="amount" name="amount" inputMode="decimal" defaultValue={centsToInput(openCents)} /></Field>
        <Field label="Data" htmlFor="paid_on"><Input id="paid_on" name="paid_on" type="date" defaultValue={today} /></Field>
        <Field label="Forma" htmlFor="method">
          <NativeSelect id="method" name="method" defaultValue="pix">
            {Object.entries(PAYMENT_METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Conta" htmlFor="account_id">
          <NativeSelect id="account_id" name="account_id" defaultValue={accounts[0]?.id ?? ""}>
            <option value="">—</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <SubmitButton pendingText="Registrando…">Confirmar pagamento</SubmitButton>
    </form>
  );
}

export function CloseEntryForm({ entryId, mode, allowed }: { entryId: string; mode: "cancel" | "reverse"; allowed: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(closeEntryAction, null);
  useEffect(() => { if (state?.ok) toast.success(state.message ?? "Feito."); }, [state]);
  if (!allowed) return <p className="text-xs text-muted-foreground">Estornos só podem ser feitos por proprietário, administrador ou sócio.</p>;
  if (!open) {
    return (
      <Button variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        {mode === "cancel" ? "Cancelar lançamento" : "Estornar lançamento"}
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-lg border border-danger/40 bg-danger-soft/40 p-4">
      <p className="text-sm">
        {mode === "cancel"
          ? "O lançamento será cancelado e deixará de contar no financeiro. Ele continua no histórico."
          : "O lançamento e seus pagamentos serão estornados. Tudo continua registrado no histórico, mas deixa de contar nos totais."}
      </p>
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <input type="hidden" name="entry_id" value={entryId} />
      <input type="hidden" name="mode" value={mode} />
      <Field label="Motivo" htmlFor="reason"><Input id="reason" name="reason" required minLength={3} /></Field>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Voltar</Button>
        <SubmitButton variant="danger">{mode === "cancel" ? "Confirmar cancelamento" : "Confirmar estorno"}</SubmitButton>
      </div>
    </form>
  );
}
