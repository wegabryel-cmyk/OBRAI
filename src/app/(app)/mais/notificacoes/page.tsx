import type { Metadata } from "next";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { BRAZIL_TIMEZONES, DEFAULT_PREFERENCES, NOTIFICATION_TYPES } from "@/domains/notifications/constants";
import { savePreferencesAction } from "@/domains/notifications/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";

export const metadata: Metadata = { title: "Preferências de avisos" };

export default async function NotificationPrefsPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", ctx.user.id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  const prefs = { ...DEFAULT_PREFERENCES, ...(data ?? {}) };
  const muted = prefs.muted_until && new Date(prefs.muted_until) > new Date();

  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Preferências de avisos" back={{ href: "/notificacoes", label: "Avisos" }} description="Escolha o que você quer receber, quando e como." />
      <ActionForm action={savePreferencesAction} submitLabel="Salvar preferências" className="space-y-5">
        <Card>
          <CardHeader><CardTitle>Onde receber</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="flex items-center justify-between gap-3"><span>No app (sino no topo da tela)</span><Badge>Ativo</Badge></p>
            <p className="flex items-center justify-between gap-3 text-muted-foreground"><span>WhatsApp</span><Badge variant="outline">Em breve</Badge></p>
            <p className="flex items-center justify-between gap-3 text-muted-foreground"><span>E-mail</span><Badge variant="outline">Em breve</Badge></p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Horário e frequência</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Fuso horário" htmlFor="timezone">
              <NativeSelect id="timezone" name="timezone" defaultValue={prefs.timezone}>
                {BRAZIL_TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Horário dos resumos" htmlFor="digest_hour">
              <NativeSelect id="digest_hour" name="digest_hour" defaultValue={String(prefs.digest_hour)}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
              </NativeSelect>
            </Field>
            <Field label="Avisar vencimentos com antecedência de" htmlFor="due_soon_days">
              <NativeSelect id="due_soon_days" name="due_soon_days" defaultValue={String(prefs.due_soon_days)}>
                {[1, 2, 3, 5, 7, 10, 14].map((d) => <option key={d} value={d}>{d} dia{d > 1 ? "s" : ""}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Silenciar avisos" htmlFor="mute" hint={muted ? `Silenciado até ${formatDateTime(prefs.muted_until, prefs.timezone)}` : undefined}>
              <NativeSelect id="mute" name="mute" defaultValue="keep">
                <option value="keep">{muted ? "Manter silenciado" : "Não silenciar"}</option>
                {muted && <option value="none">Voltar a receber agora</option>}
                <option value="1d">Por 1 dia</option>
                <option value="7d">Por 7 dias</option>
                <option value="30d">Por 30 dias</option>
              </NativeSelect>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tipos de aviso</CardTitle>
            <CardDescription>Desmarque o que não quiser receber. Avisos financeiros só chegam para quem tem acesso ao financeiro.</CardDescription>
          </CardHeader>
          <CardContent>
            <fieldset className="space-y-1">
              <legend className="sr-only">Tipos de aviso</legend>
              {NOTIFICATION_TYPES.map((t) => (
                <label key={t.value} className="flex min-h-10 items-center gap-3">
                  <input type="checkbox" name="types" value={t.value} defaultChecked={prefs.enabled_types.includes(t.value)} className="size-5 accent-[var(--primary)]" />
                  <span>{t.label}</span>
                </label>
              ))}
            </fieldset>
          </CardContent>
        </Card>
      </ActionForm>
    </div>
  );
}
