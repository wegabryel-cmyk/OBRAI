"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ALLOWED_MIME, buildPath, MAX_FILE_BYTES, type FileKind } from "@/domains/files/paths";
import type { ActionResult } from "@/lib/action-result";
import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * Envia o arquivo direto para o bucket privado (o RLS do Storage exige permissão de escrita no workspace)
 * e depois chama a Server Action que vincula o caminho ao registro.
 */
export function FileUpload({ workspaceId, projectId, kind, label, accept = "image/*,application/pdf", onUploaded, variant = "outline" }: {
  workspaceId: string; projectId: string | null; kind: FileKind; label: string; accept?: string;
  onUploaded: (path: string) => Promise<ActionResult>; variant?: ButtonProps["variant"];
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function handle(file: File) {
    if (!(ALLOWED_MIME as readonly string[]).includes(file.type)) return toast.error("Formato não aceito. Use foto (JPG, PNG, WEBP, HEIC) ou PDF.");
    if (file.size > MAX_FILE_BYTES) return toast.error("Arquivo muito grande (máximo 20 MB).");
    setBusy(true);
    try {
      const path = buildPath(workspaceId, projectId, kind, file.name, crypto.randomUUID());
      const { error } = await createClient().storage.from("workspace-files").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error("Não foi possível enviar o arquivo.");
      const r = await onUploaded(path);
      if (!r.ok) throw new Error(r.error);
      toast.success(r.message ?? "Arquivo enviado.");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível enviar o arquivo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <input ref={input} type="file" accept={accept} className="sr-only" aria-label={label} tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f); }} />
      <Button type="button" variant={variant} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Paperclip aria-hidden />} {busy ? "Enviando…" : label}
      </Button>
    </>
  );
}
