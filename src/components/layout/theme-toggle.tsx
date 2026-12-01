"use client";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  return (
    <div role="radiogroup" aria-label="Tema" className="flex rounded-md border p-0.5">
      {OPTIONS.map((o) => (
        <button key={o.value} role="radio" aria-checked={mounted && theme === o.value} aria-label={o.label} title={o.label}
          onClick={() => setTheme(o.value)}
          className={cn("rounded p-1.5", mounted && theme === o.value ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-surface-muted")}>
          <o.icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
