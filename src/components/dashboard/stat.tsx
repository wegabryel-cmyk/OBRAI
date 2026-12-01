import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/** Indicador com a fórmula acessível no "i" (title + texto para leitores de tela). */
export function Stat({ label, value, hint, formula, tone, className }: {
  label: string; value: string; hint?: string; formula: string; tone?: "danger" | "accent"; className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("rounded-lg border bg-surface p-4 shadow-card", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span title={formula} className="text-muted-foreground/70"><Info className="size-3.5" aria-hidden /><span className="sr-only">Como calculamos: {formula}</span></span>
      </div>
      <p className={cn("mt-1 text-lg font-semibold tabular-nums tracking-tight sm:text-xl", tone === "danger" && "text-danger", tone === "accent" && "text-accent-foreground")}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
