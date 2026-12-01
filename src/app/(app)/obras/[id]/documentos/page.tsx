import type { Metadata } from "next";
import Link from "next/link";
import { FileAudio, FileImage, FileText, FileVideo, FolderOpen, Trash2 } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { DOCUMENT_CATEGORIES, formatBytes, type DocumentCategory } from "@/domains/documents/constants";
import { deleteDocumentAction } from "@/domains/documents/actions";
import { signedUrls } from "@/domains/files/signed";
import { isAudioPath, isImagePath, isVideoPath } from "@/domains/files/paths";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { ActionButton } from "@/components/forms/action-form";
import { DocumentUpload } from "@/components/files/document-upload";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Documentos" };

export default async function DocumentsPage(props: PageProps<"/obras/[id]/documentos">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const cat = typeof sp.categoria === "string" && sp.categoria in DOCUMENT_CATEGORIES ? (sp.categoria as DocumentCategory) : null;
  const { ctx, supabase, project: p } = await requireProject(id);
  let q = supabase.from("documents").select("id, name, category, path, size_bytes, created_at, diary_entry_id").eq("project_id", id).order("created_at", { ascending: false }).limit(300);
  if (cat) q = q.eq("category", cat);
  const [{ data: docs }, { data: counts }, { data: usage }] = await Promise.all([
    q,
    supabase.from("documents").select("category").eq("project_id", id),
    supabase.rpc("workspace_storage_usage", { p_workspace: ctx.workspaceId }),
  ]);
  const urls = await signedUrls(supabase, (docs ?? []).map((d) => d.path));
  const countBy = new Map<string, number>();
  for (const c of counts ?? []) countBy.set(c.category, (countBy.get(c.category) ?? 0) + 1);
  const u = usage?.[0];
  const pct = u && Number(u.limit_bytes) > 0 ? Math.min(100, Math.floor((Number(u.used_bytes) * 100) / Number(u.limit_bytes))) : 0;
  const canDelete = can(ctx.role, "finance.manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Documentos" description={p.name} back={{ href: `/obras/${id}`, label: p.name }} />
      <ProjectNav projectId={id} active="documents" />

      <Card>
        <CardContent className="space-y-4 pt-5">
          {can(ctx.role, "documents.write") && <DocumentUpload workspaceId={ctx.workspaceId} projectId={id} defaultCategory={cat ?? "other"} />}
          <p className="text-xs text-muted-foreground">PDF ou foto (JPG, PNG, WEBP, HEIC), até 20 MB cada. Os arquivos ficam privados: os links abertos expiram em 5 minutos.</p>
          {u && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground"><span>Espaço usado no workspace</span><span>{formatBytes(Number(u.used_bytes))} de {formatBytes(Number(u.limit_bytes))}</span></div>
              <Progress value={pct} label="Espaço usado" tone={pct >= 90 ? "danger" : "primary"} />
            </div>
          )}
        </CardContent>
      </Card>

      <nav aria-label="Categorias" className="flex flex-wrap gap-2 text-sm">
        <Link href={`/obras/${id}/documentos`} aria-current={!cat ? "page" : undefined} className={cn("rounded-full border px-3 py-1.5", !cat && "border-transparent bg-primary-soft font-medium text-primary-soft-foreground")}>Todos ({counts?.length ?? 0})</Link>
        {Object.entries(DOCUMENT_CATEGORIES).filter(([k]) => countBy.has(k)).map(([k, v]) => (
          <Link key={k} href={`/obras/${id}/documentos?categoria=${k}`} aria-current={cat === k ? "page" : undefined} className={cn("rounded-full border px-3 py-1.5", cat === k && "border-transparent bg-primary-soft font-medium text-primary-soft-foreground")}>{v} ({countBy.get(k)})</Link>
        ))}
      </nav>

      {!docs?.length ? (
        <EmptyState icon={FolderOpen} title="Nenhum documento" description="Guarde aqui projetos, contratos, alvarás, notas fiscais, garantias e manuais da obra." />
      ) : (
        <Card>
          <ul className="divide-y">
            {docs.map((d) => {
              const Icon = isImagePath(d.path) ? FileImage : isVideoPath(d.path) ? FileVideo : isAudioPath(d.path) ? FileAudio : FileText;
              const url = urls.get(d.path);
              return (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="block truncate font-medium hover:underline">{d.name}</a> : <span className="block truncate font-medium">{d.name}</span>}
                    <p className="text-xs text-muted-foreground">{DOCUMENT_CATEGORIES[d.category as DocumentCategory]} · {formatBytes(Number(d.size_bytes))} · {formatDate(d.created_at)}{d.diary_entry_id ? " · do diário" : ""}</p>
                  </div>
                  {canDelete && (
                    <ActionButton variant="ghost" size="icon" aria-label={`Excluir ${d.name}`} confirm={`Excluir "${d.name}"? O arquivo será removido; o registro da exclusão fica no histórico.`} action={deleteDocumentAction.bind(null, d.id)}>
                      <Trash2 className="text-danger" />
                    </ActionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
