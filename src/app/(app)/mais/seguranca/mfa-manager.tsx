"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type Factor = { id: string; status: string; friendly_name?: string };

export function MfaManager() {
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  const load = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as Factor[]);
  }, [supabase]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carregamento inicial dos fatores
  useEffect(() => { void load(); }, [load]);

  async function start() {
    setBusy(true);
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Obraí ${new Date().toLocaleDateString("pt-BR")}` });
    setBusy(false);
    if (error || !data) return toast.error("Não foi possível iniciar. Tente novamente.");
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify() {
    if (!enroll) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.trim() });
    setBusy(false);
    if (error) return toast.error("Código inválido. Confira o aplicativo e tente de novo.");
    toast.success("Verificação em duas etapas ativada.");
    setEnroll(null);
    setCode("");
    void load();
  }

  async function remove(id: string) {
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
    setBusy(false);
    if (error) return toast.error("Para remover, entre novamente com o código do autenticador.");
    toast.success("Verificação em duas etapas removida.");
    void load();
  }

  if (factors === null) return <Skeleton className="h-10 w-48" />;
  const verified = factors.filter((f) => f.status === "verified");
  if (verified.length && !enroll) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-primary"><ShieldCheck className="size-5" aria-hidden /> Ativada</p>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => remove(verified[0]!.id)}>Desativar</Button>
      </div>
    );
  }
  if (!enroll) return <Button onClick={start} disabled={busy}>Ativar verificação em duas etapas</Button>;
  return (
    <div className="space-y-3">
      <p className="text-sm">1. Escaneie o QR code no aplicativo autenticador:</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- QR em data URL gerado pelo Supabase */}
      <img src={enroll.qr} alt="QR code para o aplicativo autenticador" className="size-44 rounded-md border bg-white p-2" />
      <p className="text-xs text-muted-foreground">Ou digite a chave: <code className="break-all">{enroll.secret}</code></p>
      <p className="text-sm">2. Digite o código de 6 dígitos:</p>
      <div className="flex gap-2">
        <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className="w-32" aria-label="Código do autenticador" />
        <Button onClick={verify} disabled={busy || code.trim().length !== 6}>Confirmar</Button>
      </div>
    </div>
  );
}
