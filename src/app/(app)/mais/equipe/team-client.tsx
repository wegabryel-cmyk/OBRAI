"use client";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, UserMinus } from "lucide-react";
import { changeMemberRoleAction, createInviteAction, revokeInviteAction, revokeMemberAction } from "@/domains/workspaces/actions";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function InviteForm({ roles }: { roles: { value: string; label: string; description: string }[] }) {
  const [state, action] = useActionState(createInviteAction, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <div className="space-y-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <Field label="E-mail da pessoa" htmlFor="invite-email" error={fe?.email?.[0]}><Input id="invite-email" name="email" type="email" required /></Field>
        <Field label="Perfil" htmlFor="invite-role">
          <NativeSelect id="invite-role" name="role" defaultValue={roles.find((r) => r.value === "partner")?.value ?? roles[0]?.value}>
            {roles.map((r) => <option key={r.value} value={r.value} title={r.description}>{r.label}</option>)}
          </NativeSelect>
        </Field>
        <SubmitButton pendingText="Criando…">Criar convite</SubmitButton>
      </form>
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      {state?.ok && (
        <div className="space-y-2 rounded-lg bg-primary-soft p-4 text-sm text-primary-soft-foreground">
          <p className="font-medium">Convite criado! Envie este link para a pessoa (vale por 7 dias):</p>
          <div className="flex gap-2">
            <Input readOnly value={state.data.link} aria-label="Link do convite" className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button type="button" variant="outline" onClick={() => { void navigator.clipboard.writeText(state.data.link); toast.success("Link copiado."); }}><Copy /> Copiar</Button>
          </div>
          <p className="text-xs">A pessoa precisa entrar com o mesmo e-mail convidado.</p>
        </div>
      )}
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">O que cada perfil pode fazer?</summary>
        <ul className="mt-2 space-y-1">{roles.map((r) => <li key={r.value}><strong className="text-foreground">{r.label}:</strong> {r.description}</li>)}</ul>
      </details>
    </div>
  );
}

export function MemberControls({ userId, role, name, roles }: { userId: string; role: string; name: string; roles: { value: string; label: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <NativeSelect aria-label={`Perfil de ${name}`} className="h-9 w-48" defaultValue={role} disabled={pending}
        onChange={(e) => start(async () => { const r = await changeMemberRoleAction(userId, e.target.value); if (r.ok) toast.success(r.message ?? "Atualizado."); else toast.error(r.error); })}>
        {!roles.some((r) => r.value === role) && <option value={role} disabled>{role}</option>}
        {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
      </NativeSelect>
      <Button variant="ghost" size="icon" aria-label={`Revogar acesso de ${name}`} disabled={pending}
        onClick={() => start(async () => {
          if (!window.confirm(`Revogar o acesso de ${name}? A pessoa perde o acesso imediatamente; o histórico é mantido.`)) return;
          const r = await revokeMemberAction(userId); if (r.ok) toast.success(r.message ?? "Revogado."); else toast.error(r.error);
        })}>
        <UserMinus className="text-danger" />
      </Button>
    </div>
  );
}

export function InviteRow({ id, email, role, expires }: { id: string; email: string; role: string; expires: string }) {
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center justify-between gap-3 py-3 text-sm">
      <span><span className="font-medium">{email}</span> · {role} · expira {expires}</span>
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await revokeInviteAction(id); if (r.ok) toast.success(r.message ?? "Cancelado."); else toast.error(r.error); })}>Cancelar</Button>
    </li>
  );
}
