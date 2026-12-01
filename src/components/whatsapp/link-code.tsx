"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createWhatsAppCodeAction } from "@/domains/whatsapp/actions";

/** Gera o código de 6 dígitos e mostra como enviá-lo. O código não fica salvo em lugar nenhum além desta tela. */
export function WhatsAppLinkCode({ displayNumber }: { displayNumber: string | null }) {
  const [code, setCode] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      {code ? (
        <div className="rounded-lg border bg-muted/40 p-4 text-center" aria-live="polite">
          <p className="text-sm text-muted-foreground">Envie esta mensagem pelo WhatsApp{displayNumber ? ` para ${displayNumber}` : ""}:</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-widest" data-testid="whatsapp-code">conectar {code}</p>
          <p className="mt-2 text-xs text-muted-foreground">O código vale por 10 minutos e só pode ser usado uma vez.</p>
        </div>
      ) : null}
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createWhatsAppCodeAction();
            if (r.ok) {
              setCode(r.data.code);
              if (r.message) toast.success(r.message);
            } else toast.error(r.error);
          })
        }
      >
        <KeyRound /> {pending ? "Gerando…" : code ? "Gerar outro código" : "Gerar código"}
      </Button>
    </div>
  );
}
