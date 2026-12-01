"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { registerDocumentAction } from "@/domains/documents/actions";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "@/domains/documents/constants";
import { ALLOWED_MIME, DOCUMENT_MIME } from "@/domains/files/paths";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { uploadToStorage } from "./file-upload";

/** Envio de um ou mais arquivos para a central de documentos (ou para um registro do diário). */
export function DocumentUpload({ workspaceId, projectId, diaryEntryId, defaultCategory = "other", media = false, label = "Enviar arquivos" }: {
  workspaceId: string; projectId: string; diaryEntryId?: string; defaultCategory?: DocumentCategory; media?: boolean; label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<DocumentCategory>(defaultCategory);
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const allowed = media ? ALLOWED_MIME : DOCUMENT_MIME;

  async function handle(files: FileList) {
    let okCount = 0;
    for (const [i, file] of [...files].entries()) {
      setBusy(`Enviando ${i + 1} de ${files.length}…`);
      try {
        const cat: DocumentCategory = diaryEntryId ? (file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "photo") : category;
        const path = await uploadToStorage(workspaceId, projectId, diaryEntryId ? "diary" : "documents", file, allowed);
        const r = await registerDocumentAction({ project_id: projectId, category: cat, name: file.name.slice(0, 160), path, kind: diaryEntryId ? "diary" : "documents", diary_entry_id: diaryEntryId });
        if (!r.ok) throw new Error(r.error);
        okCount++;
      } catch (e) {
        toast.error(`${file.name}: ${(e as Error).message}`);
      }
    }
    setBusy(null);
    if (input.current) input.current.value = "";
    if (okCount) {
      toast.success(okCount === 1 ? "Arquivo enviado." : `${okCount} arquivos enviados.`);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!diaryEntryId && (
        <NativeSelect aria-label="Categoria do documento" className="h-10 w-56" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
          {Object.entries(DOCUMENT_CATEGORIES).filter(([k]) => k !== "video" && k !== "audio").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
      )}
      <input ref={input} type="file" multiple accept={allowed.join(",")} className="sr-only" aria-label={label} tabIndex={-1}
        onChange={(e) => { if (e.target.files?.length) void handle(e.target.files); }} />
      <Button type="button" variant="outline" disabled={!!busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />} {busy ?? label}
      </Button>
    </div>
  );
}
