import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck, Settings, X } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { ACTIVE_STATUSES } from "@/domains/projects/constants";
import { DEFAULT_PREFERENCES, REPEAT_OPTIONS } from "@/domains/notifications/constants";
import { cancelReminderAction, createReminderAction, markAllNotificationsReadAction } from "@/domains/notifications/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { NotificationLink } from "@/components/notifications/notification-link";

export const metadata: Metadata = { title: "Avisos" };

const REPEAT_LABEL = Object.fromEntries(REPEAT_OPTIONS.map((r) => [r.value, r.label]));

export default async function NotificationsPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const [{ data: items }, { data: reminders }, { data: projects }, { data: prefs }] = await Promise.all([
    supabase.from("notifications").select("id, title, body, link, created_at, read_at").eq("user_id", ctx.user.id).eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false }).limit(100),
    supabase.from("reminders").select("id, title, note, remind_at, repeat, project_id").eq("user_id", ctx.user.id).eq("workspace_id", ctx.workspaceId).is("cancelled_at", null).order("remind_at"),
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).in("status", ACTIVE_STATUSES).order("created_at"),
    supabase.from("notification_preferences").select("timezone").eq("user_id", ctx.user.id).eq("workspace_id", ctx.workspaceId).maybeSingle(),
  ]);
  const tz = prefs?.timezone ?? DEFAULT_PREFERENCES.timezone;
  const unread = items?.filter((i) => !i.read_at).length ?? 0;
  const projectName = new Map((projects ?? []).map((p) => [p.id, p.name]));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Avisos"
        description="Vencimentos, entregas, estoque, tarefas, orçamento, resumos e seus lembretes."
        actions={<Button asChild variant="outline" size="sm"><Link href="/mais/notificacoes"><Settings /> Preferências</Link></Button>}
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Caixa de avisos {unread > 0 && <span className="text-sm font-normal text-muted-foreground">({unread} não lidos)</span>}</CardTitle>
          {unread > 0 && (
            <ActionButton variant="ghost" size="sm" action={markAllNotificationsReadAction}><CheckCheck /> Marcar todos como lidos</ActionButton>
          )}
        </CardHeader>
        <CardContent>
          {!items?.length ? (
            <EmptyState icon={Bell} title="Nenhum aviso por enquanto" description="Quando um pagamento estiver perto de vencer, uma entrega atrasar ou o orçamento chegar perto do limite, você verá aqui." />
          ) : (
            <ul className="space-y-1">
              {items.map((n) => (
                <li key={n.id}>
                  <NotificationLink id={n.id} href={n.link ?? "/notificacoes"} unread={!n.read_at}>
                    <p className="flex items-center gap-2 font-medium">
                      {!n.read_at && <span className="size-2 rounded-full bg-primary" aria-label="Não lido" />}
                      {n.title}
                    </p>
                    <p className="text-sm">{n.body}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(n.created_at, tz)}</p>
                  </NotificationLink>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Meus lembretes</CardTitle>
          <CardDescription>Ex.: “ligar para o eletricista”, “conferir entrega de areia”. Horário de {tz.replace("America/", "").replace("_", " ")}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <ActionForm action={createReminderAction} submitLabel="Criar lembrete" resetOnSuccess className="grid gap-3 sm:grid-cols-2">
            <Field label="Lembrete" htmlFor="rem-title"><Input id="rem-title" name="title" required maxLength={120} placeholder="Ligar para o eletricista" /></Field>
            <Field label="Obra (opcional)" htmlFor="rem-project">
              <NativeSelect id="rem-project" name="project_id" defaultValue="">
                <option value="">Nenhuma</option>
                {(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Data" htmlFor="rem-date"><Input id="rem-date" name="date" type="date" required /></Field>
            <Field label="Hora" htmlFor="rem-time"><Input id="rem-time" name="time" type="time" required defaultValue="08:00" /></Field>
            <Field label="Repetir" htmlFor="rem-repeat">
              <NativeSelect id="rem-repeat" name="repeat" defaultValue="none">
                {REPEAT_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Observação (opcional)" htmlFor="rem-note"><Input id="rem-note" name="note" maxLength={500} /></Field>
          </ActionForm>

          {!!reminders?.length && (
            <ul className="divide-y">
              {reminders.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(r.remind_at, tz)} · {REPEAT_LABEL[r.repeat]}
                      {r.project_id && projectName.get(r.project_id) ? ` · ${projectName.get(r.project_id)}` : ""}
                    </p>
                    {r.note && <p className="text-sm">{r.note}</p>}
                  </div>
                  <ActionButton variant="ghost" size="icon" aria-label={`Cancelar lembrete ${r.title}`} action={cancelReminderAction.bind(null, r.id)} confirm="Cancelar este lembrete?">
                    <X />
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
