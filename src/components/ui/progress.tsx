import { cn } from "@/lib/utils";

export function Progress({ value, label, className, tone = "primary" }: { value: number; label: string; className?: string; tone?: "primary" | "accent" | "danger" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-muted", className)}>
      <div className={cn("h-full rounded-full transition-[width] duration-500",
        tone === "primary" && "bg-primary", tone === "accent" && "bg-accent", tone === "danger" && "bg-danger")}
        style={{ width: `${v}%` }} />
    </div>
  );
}
