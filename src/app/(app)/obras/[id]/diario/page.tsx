import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CloudSun, FileText, Images, Users } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { createDiaryEntryAction, discardDiaryDraftAction, publishDiaryEntryAction } from "@/domains/diary/actions";
import { signedUrls } from "@/domains/files/signed";
import { isAudioPath, isImagePath, isVideoPath } from "@/domains/files/paths";
import { ENTRY_SOURCES } from "@/domains/finance/constants";
import { formatDate, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { DocumentUpload } from "@/components/files/document-upload";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Diário de obra" };

const FIELDS = [
  ["activities", "Atividades realizadas"],
  ["services", "Serviços executados"],
  ["materials_received", "Materiais recebidos"],
  ["materials_used", "Materiais utilizados"],
  ["occurrences", "Ocorrências"],
  ["unforeseen", "Imprevistos"],
  ["notes", "Observações"],
] as const;

export default async function DiaryPage(props: PageProps<"/obras/[id]/diario">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const { ctx, supabase, project: p } = await requireProject(id);
  const today = todayISO();
  const page = Math.max(1, Number(typeof sp.pagina === "string" ? sp.pagina : 1) || 1);
  const PER = 15;

  const [{ data: entries }, { data: attendanceToday }, { data: photosAll }] = await Promise.all([
    supabase.from("diary_entries").select("*").eq("project_id", id).order("entry_date", { ascending: false }).order("created_at", { ascending: false }).range((page - 1) * PER, page * PER),
    supabase.from("worker_attendance").select("id").eq("project_id", id).eq("work_date", today).neq("status", "absent"),
    supabase.from("documents").select("id, path, name, created_at, diary_entry_id, category").eq("project_id", id).in("category", ["photo", "video", "audio"]).order("created_at"),
  ]);
  const list = (entries ?? []).slice(0, PER);
  const hasMore = (entries ?? []).length > PER;
  const mediaBy = new Map<string, NonNullable<typeof photosAll>>();
  for (const d of photosAll ?? []) if (d.diary_entry_id) mediaBy.set(d.diary_entry_id, [...(mediaBy.get(d.diary_entry_id) ?? []), d]);
  const visibleMedia = list.flatMap((e) => mediaBy.get(e.id) ?? []);

  // comparação de fotos por período: primeira foto até a data A e até a data B
  const photos = (photosAll ?? []).filter((d) => isImagePath(d.path));
  const cmpA = typeof sp.antes === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.antes) ? sp.antes : photos[0]?.created_at.slice(0, 10);
  const cmpB = typeof sp.depois === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.depois) ? sp.depois : photos[photos.length - 1]?.created_at.slice(0, 10);
  const pick = (until?: string) => (until ? [...photos].reverse().find((ph) => ph.created_at.slice(0, 10) <= until) : undefined);
  const before = pick(cmpA);
  const after = pick(cmpB);
  const urls = await signedUrls(supabase, [...visibleMedia.map((m) => m.path), before?.path, after?.path]);
  const write = can(ctx.role, "diary.write");

  return (
    <div className="space-y-6">
      <PageHeader title="Diário de obra" description={p.name} back={{ href: `/obras/${id}`, label: p.name }}
        actions={<Link href={`/obras/${id}/diario/relatorio`} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm hover:bg-surface-muted"><FileText className="size-4" aria-hidden />Relatório semanal/mensal</Link>} />
      <ProjectNav projectId={id} active="diary" />

      {write && (
        <Card>
          <CardHeader><CardTitle>Novo registro</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={createDiaryEntryAction} submitLabel="Publicar no diário" className="grid gap-3 sm:grid-cols-3">
              <input type="hidden" name="project_id" value={id} />
              <Field label="Data" htmlFor="dy-date"><Input id="dy-date" name="entry_date" type="date" required defaultValue={today} max={today} /></Field>
              <Field label="Tempo" htmlFor="dy-weather" optional><Input id="dy-weather" name="weather" maxLength={60} placeholder="Ex.: sol, chuva à tarde" /></Field>
              <Field label="Trabalhadores presentes" htmlFor="dy-workers" optional hint={attendanceToday?.length ? `${attendanceToday.length} marcados hoje na presença.` : undefined}>
                <Input id="dy-workers" name="workers_present" type="number" min={0} max={999} defaultValue={attendanceToday?.length || ""} />
              </Field>
              {FIELDS.map(([k, label], i) => (
                <Field key={k} label={label} htmlFor={`dy-${k}`} optional={i > 0} className={i < 2 ? "sm:col-span-3" : undefined}>
                  <Textarea id={`dy-${k}`} name={k} maxLength={k.startsWith("materials") ? 2000 : 3000} className={i < 2 ? "min-h-20" : "min-h-14"} />
                </Field>
              ))}
              <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="status" value="draft" className="size-4" /> Salvar como rascunho (publicar depois)</label>
            </ActionForm>
            <p className="mt-2 text-xs text-muted-foreground">Fotos, vídeos e áudios são anexados ao registro depois de salvo. O diário é um registro administrativo e não substitui o livro de obra ou registros técnicos obrigatórios.</p>
          </CardContent>
        </Card>
      )}

      {photos.length >= 2 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Images className="size-5 text-primary" aria-hidden />Comparar fotos por período</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
              <label className="grid gap-1">Antes (até)<input type="date" name="antes" defaultValue={cmpA} className="h-10 rounded-md border bg-surface px-2" /></label>
              <label className="grid gap-1">Depois (até)<input type="date" name="depois" defaultValue={cmpB} className="h-10 rounded-md border bg-surface px-2" /></label>
              <button className="h-10 rounded-md border px-3 hover:bg-surface-muted">Comparar</button>
            </form>
            <div className="grid grid-cols-2 gap-3">
              {[before, after].map((ph, i) => (
                <figure key={i} className="space-y-1">
                  {ph && urls.get(ph.path) ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
                    <img src={urls.get(ph.path)} alt={`Foto da obra em ${formatDate(ph.created_at)}`} className="aspect-[4/3] w-full rounded-md object-cover" />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center rounded-md bg-surface-muted text-sm text-muted-foreground">Sem foto até esta data</div>
                  )}
                  <figcaption className="text-center text-xs text-muted-foreground">{i === 0 ? "Antes" : "Depois"}{ph ? ` · ${formatDate(ph.created_at)}` : ""}</figcaption>
                </figure>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {!list.length ? (
        <EmptyState icon={BookOpen} title="Nenhum registro no diário" description="Anote o que aconteceu na obra a cada dia: serviços, materiais, ocorrências e fotos. Assim você acompanha a evolução da construção." />
      ) : (
        <ol className="relative space-y-4 border-l-2 border-primary/30 pl-5" aria-label="Linha do tempo do diário">
          {list.map((e) => {
            const media = mediaBy.get(e.id) ?? [];
            return (
              <li key={e.id} className="relative">
                <span className={cn("absolute -left-[1.85rem] top-4 size-3 rounded-full ring-4 ring-background", e.status === "draft" ? "bg-accent" : "bg-primary")} aria-hidden />
                <Card className={cn(e.status === "draft" && "border-dashed")}>
                  <CardContent className="space-y-3 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{formatDate(e.entry_date)}</h2>
                      {e.weather && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><CloudSun className="size-3.5" aria-hidden />{e.weather}</span>}
                      {e.workers_present !== null && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3.5" aria-hidden />{e.workers_present} na obra</span>}
                      {e.status === "draft" && <Badge variant="accent">Rascunho{e.source !== "app" ? ` · ${ENTRY_SOURCES[e.source as keyof typeof ENTRY_SOURCES] ?? e.source}` : ""}</Badge>}
                    </div>
                    <dl className="space-y-2 text-sm">
                      {FIELDS.filter(([k]) => e[k]).map(([k, label]) => (
                        <div key={k}><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="whitespace-pre-line">{e[k]}</dd></div>
                      ))}
                    </dl>
                    {media.length > 0 && (
                      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {media.map((m) => {
                          const url = urls.get(m.path);
                          if (!url) return null;
                          return (
                            <li key={m.id}>
                              {isImagePath(m.path) ? (
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                  {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária */}
                                  <img src={url} alt={m.name} className="aspect-square w-full rounded-md object-cover" loading="lazy" />
                                </a>
                              ) : isVideoPath(m.path) ? (
                                <video src={url} controls preload="metadata" className="aspect-square w-full rounded-md bg-black object-cover" aria-label={m.name} />
                              ) : isAudioPath(m.path) ? (
                                <audio src={url} controls preload="none" className="w-full" aria-label={m.name} />
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {write && (
                      <div className="flex flex-wrap items-center gap-2">
                        <DocumentUpload workspaceId={ctx.workspaceId} projectId={id} diaryEntryId={e.id} media label="Anexar fotos, vídeos ou áudios" />
                        {e.status === "draft" && (
                          <>
                            <ActionButton action={publishDiaryEntryAction.bind(null, id, e.id)}>Publicar</ActionButton>
                            {e.created_by === ctx.user.id && <ActionButton variant="ghost" confirm="Descartar este rascunho?" action={discardDiaryDraftAction.bind(null, id, e.id)}>Descartar</ActionButton>}
                          </>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      {(page > 1 || hasMore) && (
        <nav className="flex justify-between text-sm" aria-label="Paginação">
          {page > 1 ? <Link href={`?pagina=${page - 1}`} className="rounded-md border px-3 py-2">Mais recentes</Link> : <span />}
          {hasMore && <Link href={`?pagina=${page + 1}`} className="rounded-md border px-3 py-2">Mais antigos</Link>}
        </nav>
      )}
    </div>
  );
}
