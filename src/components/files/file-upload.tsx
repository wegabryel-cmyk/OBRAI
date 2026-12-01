"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { buildPath, DOCUMENT_MIME, MAX_FILE_BYTES, type FileKind } from "@/domains/files/paths";
import type { ActionResult } from "@/lib/action-result";
import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * Envia o arquivo direto para o bucket privado. O Storage aplica RLS (permissão de escrita
 * no workspace e limite de armazenamento do plano). Retorna o caminho salvo.
 */
export async function uploadToStorage(workspaceId: string, projectId: string | null, kind: FileKind, file: File, allowed: readonly string[] = DOCUMENT_MIME) {
  if (!allowed.includes(file.type)) throw new Error("Formato não aceito. Use foto (JPG, PNG, WEBP, HEIC) ou PDF.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Arquivo muito grande (máximo 20 MB).");
  const path = buildPath(workspaceId, projectId, kind, file.type, crypto.randomUUID());
  const { error } = await createClient().storage.from("workspace-files").upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    if (/row-level security|unauthorized|403/i.test(error.message)) {
      throw new Error("Não foi possível enviar: o espaço do seu plano acabou ou seu perfil não permite enviar arquivos.");
    }
    throw new Error("Não foi possível enviar o arquivo. Verifique sua conexão.");
  }
  return path;
}

export function FileUpload({ workspaceId, projectId, kind, label, accept = "image/*,application/pdf", allowed, onUploaded, variant = "outline" }: {
  workspaceId: string; projectId: string | null; kind: FileKind; label: string; accept?: string; allowed?: readonly string[];
  onUploaded: (path: string) => Promise<ActionResult>; variant?: ButtonProps["variant"];
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function handle(file: File) {
    setBusy(true);
    try {
      const path = await uploadToStorage(workspaceId, projectId, kind, file, allowed);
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
