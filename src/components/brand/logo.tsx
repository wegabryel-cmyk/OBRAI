import { cn } from "@/lib/utils";

/** Marca provisória: telhado estilizado + nome. */
export function Logo({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#146B50" />
        <path d="M8 17.5 16 10l8 7.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M11.5 16.5V23h9v-6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="23.5" cy="9" r="2.6" fill="#E9A23B" />
      </svg>
      {showName && <span className="text-lg">Obraí</span>}
    </span>
  );
}
