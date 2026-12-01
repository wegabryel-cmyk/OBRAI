"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptInviteAction } from "@/domains/workspaces/actions";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/forms/form-message";

export function AcceptInvite({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <p className="text-sm text-muted-foreground">Você está conectado(a) como <strong className="text-foreground">{email}</strong>.</p>
      <Button className="w-full" size="lg" disabled={pending} onClick={() => start(async () => {
        const r = await acceptInviteAction(token);
        if (!r.ok) return setError(r.error);
        toast.success("Convite aceito!");
        router.replace("/inicio");
        router.refresh();
      })}>{pending ? "Entrando…" : "Aceitar convite"}</Button>
    </div>
  );
}
