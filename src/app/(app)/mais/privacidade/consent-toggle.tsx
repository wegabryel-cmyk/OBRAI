"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { setConsentAction } from "@/domains/account/actions";

export function ConsentToggle({ purpose, granted, label }: { purpose: string; granted: boolean; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button role="switch" aria-checked={granted} aria-label={label} disabled={pending}
      onClick={() => start(async () => { const r = await setConsentAction(purpose, !granted); if (r.ok) toast.success(r.message ?? "Atualizado."); else toast.error(r.error); })}
      className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors ${granted ? "bg-primary" : "bg-input"} disabled:opacity-50`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform ${granted ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}
