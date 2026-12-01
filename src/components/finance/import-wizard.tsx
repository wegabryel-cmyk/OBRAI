"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { mapRows, parseCSV, type ImportRow } from "@/domains/finance/import";
import { importEntriesAction, type ImportLineResult } from "@/domains/finance/import-actions";
import { formatBRL } from "@/domains/money/money";
import { formatDate } from "@/lib/format";
import { Field } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormMessage } from "@/components/forms/form-message";

const STATUS: Record<ImportLineResult["status"], { label: string; variant: "default" | "neutral" | "accent" | "danger" | "outline" }> = {
  new: { label: "Nova", variant: "default" },
  imported: { label: "Importada", variant: "default" },
  duplicate: { label: "Já importada", variant: "neutral" },
  possible_duplicate: { label: "Possível duplicidade", variant: "accent" },
  error: { label: "Erro", variant: "danger" },
};

export function ImportWizard({ projects, defaultProject }: { projects: { id: string; name: string }[]; defaultProject: string }) {
  const router = useRouter();
  const [project, setProject] = useState(defaultProject);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Map<number, ImportLineResult> | null>(null);
  const [includePossible, setIncludePossible] = useState(false);
  const [pending, start] = useTransition();

  const valid = rows?.filter((r) => r.errors.length === 0) ?? [];
  const payload = (dryRun: boolean) => ({
    project_id: project,
    dryRun,
    includePossibleDuplicates: includePossible,
    rows: valid.map((r) => ({ line: r.line, date: r.date!, description: r.description, amount_cents: r.amount_cents!, category: r.category, supplier: r.supplier, paid: r.paid, due_date: r.due_date })),
  });

  async function onFile(file: File | undefined) {
    setRows(null);
    setPreview(null);
    setFileError(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setFileError("Arquivo muito grande (máximo 2 MB).");
    if (!/\.(csv|txt)$/i.test(file.name)) return setFileError("Envie um arquivo .csv. No Excel ou Google Planilhas use Arquivo › Salvar como / Fazer download › CSV.");
    const { rows: parsed, missing } = mapRows(parseCSV(await file.text()));
    if (missing.length) return setFileError(`Não encontramos as colunas: ${missing.join(", ")}. A primeira linha da planilha precisa ter os nomes das colunas.`);
    if (!parsed.length) return setFileError("A planilha está vazia.");
    setRows(parsed);
  }

  function runPreview() {
    start(async () => {
      const r = await importEntriesAction(payload(true));
      if (!r.ok) return void toast.error(r.error);
      setPreview(new Map(r.data.results.map((x) => [x.line, x])));
    });
  }

  function runImport() {
    start(async () => {
      const r = await importEntriesAction(payload(false));
      if (!r.ok) return void toast.error(r.error);
      setPreview(new Map(r.data.results.map((x) => [x.line, x])));
      toast.success(r.message ?? "Importação concluída.");
      if (r.data.imported > 0) router.refresh();
    });
  }

  const counts = preview ? [...preview.values()].reduce<Record<string, number>>((a, x) => ((a[x.status] = (a[x.status] ?? 0) + 1), a), {}) : {};
  const total = valid.reduce((s, r) => s + (r.amount_cents ?? 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Obra" htmlFor="imp-project">
          <NativeSelect id="imp-project" value={project} onChange={(e) => { setProject(e.target.value); setPreview(null); }}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Planilha (.csv)" htmlFor="imp-file" hint="Colunas: Data, Descrição, Valor. Opcionais: Categoria, Fornecedor, Pago, Vencimento.">
          <label htmlFor="imp-file" className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 text-sm hover:bg-surface-muted">
            <Upload className="size-4" aria-hidden /> Escolher arquivo
          </label>
          <input id="imp-file" type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        </Field>
      </div>
      {fileError && <FormMessage tone="error">{fileError}</FormMessage>}

      {rows && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FileSpreadsheet className="size-4 text-primary" aria-hidden />
            <span><strong>{rows.length}</strong> linha(s) lidas · <strong>{valid.length}</strong> válidas · total {formatBRL(total)}</span>
            {rows.length - valid.length > 0 && <Badge variant="danger">{rows.length - valid.length} com erro (serão ignoradas)</Badge>}
            {preview && Object.entries(counts).map(([k, n]) => <Badge key={k} variant={STATUS[k as ImportLineResult["status"]].variant}>{n} {STATUS[k as ImportLineResult["status"]].label.toLowerCase()}</Badge>)}
          </div>
          <div className="max-h-[28rem] overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface-muted text-left text-xs text-muted-foreground">
                <tr><th className="p-2">Linha</th><th className="p-2">Data</th><th className="p-2">Descrição</th><th className="p-2 text-right">Valor</th><th className="p-2">Categoria</th><th className="p-2">Pago</th><th className="p-2">Situação</th></tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => {
                  const st = preview?.get(r.line);
                  return (
                    <tr key={r.line} className={r.errors.length ? "bg-danger-soft/40" : undefined}>
                      <td className="p-2 text-muted-foreground">{r.line}</td>
                      <td className="p-2 whitespace-nowrap">{r.date ? formatDate(r.date) : "—"}</td>
                      <td className="p-2">{r.description || "—"}{r.supplier && <span className="block text-xs text-muted-foreground">{r.supplier}</span>}</td>
                      <td className="p-2 text-right tabular-nums">{r.amount_cents ? formatBRL(r.amount_cents) : "—"}</td>
                      <td className="p-2">{r.category || "Outros"}</td>
                      <td className="p-2">{r.paid ? "Sim" : "Não"}</td>
                      <td className="p-2">
                        {r.errors.length ? <span className="text-danger">{r.errors.join(", ")}</span> : st ? <Badge variant={STATUS[st.status].variant} title={st.message}>{STATUS[st.status].label}</Badge> : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button variant="outline" onClick={runPreview} disabled={pending || !valid.length}>
              {pending && <Loader2 className="animate-spin" aria-hidden />} Verificar duplicidades
            </Button>
            {preview && (
              <>
                {counts.possible_duplicate ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" checked={includePossible} onChange={(e) => setIncludePossible(e.target.checked)} />
                    Importar também as possíveis duplicidades
                  </label>
                ) : null}
                <Button onClick={runImport} disabled={pending || !(counts.new || (includePossible && counts.possible_duplicate))}>
                  {pending && <Loader2 className="animate-spin" aria-hidden />} Importar lançamentos
                </Button>
              </>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Reimportar o mesmo arquivo não duplica lançamentos. Todos entram como despesas da obra escolhida, com origem “Importação”.</p>
        </>
      )}
    </div>
  );
}
