"use client";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(JSON.stringify({ level: "error", msg: "ui.error_boundary", digest: error.digest })); }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <AlertTriangle className="size-10 text-accent" aria-hidden />
      <h1 className="text-xl font-semibold">Algo deu errado</h1>
      <p className="text-muted-foreground">Não conseguimos carregar esta página. Seus dados estão seguros. Tente novamente.</p>
      {error.digest && <p className="text-xs text-muted-foreground">Código: {error.digest}</p>}
      <Button onClick={reset}>Tentar novamente</Button>
    </div>
  );
}
