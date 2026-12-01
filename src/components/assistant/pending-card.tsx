"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { cancelPendingActionAction, confirmPendingActionAction } from "@/domains/assistant/actions";
import { Button } from "@/components/ui/button";

export function PendingActionButtons({ id, hash }: { id: string; hash: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await confirmPendingActionAction(id, hash); if (r.ok) toast.success(r.message ?? "Confirmado."); else toast.error(r.error); })}>
        <Check aria-hidden /> Confirmar
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const r = await cancelPendingActionAction(id); if (r.ok) toast.success(r.message ?? "Cancelado."); else toast.error(r.error); })}>
        <X aria-hidden /> Cancelar
      </Button>
    </div>
  );
}
