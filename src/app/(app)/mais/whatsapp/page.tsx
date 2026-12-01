import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Smartphone, Unlink } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { integrationStatus, serverEnv } from "@/lib/env.server";
import { formatDate } from "@/lib/format";
import { ACTIVE_STATUSES } from "@/domains/projects/constants";
import { setWhatsAppProjectAction, unlinkWhatsAppAction } from "@/domains/whatsapp/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { WhatsAppLinkCode } from "@/components/whatsapp/link-code";

export const metadata: Metadata = { title: "WhatsApp" };

const maskPhone = (p: string) => `+${p.slice(0, 2)} ${p.slice(2, 4)} •••••-${p.slice(-4)}`;

export default async function WhatsAppPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const available = integrationStatus().whatsapp;
  const [{ data: links }, { data: projects }, { data: consent }] = await Promise.all([
    supabase.from("whatsapp_links").select("id, phone, active_project_id, created_at, last_message_at, workspace_id").eq("user_id", ctx.user.id).order("created_at"),
    supabase.from("projects").select("id, name").eq("workspace_id", ctx.workspaceId).in("status", ACTIVE_STATUSES).order("created_at"),
    supabase.from("user_consents").select("id").eq("user_id", ctx.user.id).eq("purpose", "whatsapp_messages").is("revoked_at", null).limit(1),
  ]);
  const hasConsent = Boolean(consent?.length);

  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="WhatsApp" back={{ href: "/mais", label: "Mais" }} description="Registre gastos, compras e o diário mandando mensagem, como numa conversa." />

      {!available ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><MessageCircle className="size-5" aria-hidden /> Em breve</CardTitle>
            <CardDescription>A conversa com o Obraí pelo WhatsApp ainda não foi ativada. Enquanto isso, use o assistente pelo app.</CardDescription>
          </CardHeader>
          <CardContent><Link href="/assistente" className="text-sm text-primary underline">Abrir o assistente</Link></CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Smartphone className="size-5" aria-hidden /> Conectar um número</CardTitle>
            <CardDescription>Gere um código e envie pelo WhatsApp do seu celular. Nada é registrado sem a sua confirmação.</CardDescription>
          </CardHeader>
          <CardContent>
            {hasConsent ? (
              <WhatsAppLinkCode displayNumber={serverEnv.WHATSAPP_DISPLAY_NUMBER ?? null} />
            ) : (
              <p className="text-sm">Antes, autorize <strong>Mensagens pelo WhatsApp</strong> em <Link href="/mais/privacidade" className="text-primary underline">Privacidade</Link>.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Números conectados</CardTitle></CardHeader>
        <CardContent>
          {!links?.length ? (
            <p className="text-sm text-muted-foreground">Nenhum número conectado.</p>
          ) : (
            <ul className="divide-y">
              {links.map((l) => (
                <li key={l.id} className="space-y-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{maskPhone(l.phone)}</p>
                      <p className="text-sm text-muted-foreground">Conectado em {formatDate(l.created_at)}{l.last_message_at ? ` · última mensagem ${formatDate(l.last_message_at)}` : ""}</p>
                      {l.workspace_id !== ctx.workspaceId && <Badge variant="outline" className="mt-1">Outro workspace</Badge>}
                    </div>
                    <ActionButton variant="outline" size="sm" action={unlinkWhatsAppAction.bind(null, l.id)} confirm="Desconectar este número?">
                      <Unlink /> Desconectar
                    </ActionButton>
                  </div>
                  {l.workspace_id === ctx.workspaceId && !!projects?.length && (
                    <ActionForm action={setWhatsAppProjectAction} submitLabel="Salvar obra" submitVariant="outline" className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="link_id" value={l.id} />
                      <Field label="Obra usada nas mensagens" htmlFor={`wa-project-${l.id}`}>
                        <NativeSelect id={`wa-project-${l.id}`} name="project_id" defaultValue={l.active_project_id ?? ""}>
                          <option value="" disabled>Escolha uma obra</option>
                          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </NativeSelect>
                      </Field>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Como funciona</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Escreva do seu jeito: “paguei 350 de areia hoje no Pix”. O Obraí prepara o registro e pede sua confirmação com os botões <strong>Confirmar</strong> ou <strong>Cancelar</strong>.</p>
          <p>Comandos: <strong>minhas obras</strong>, <strong>obra atual</strong>, <strong>trocar obra 2</strong>, <strong>menu</strong> e <strong>desconectar</strong>.</p>
          <p className="text-muted-foreground">Áudios e fotos pelo WhatsApp: em breve.</p>
        </CardContent>
      </Card>
    </div>
  );
}
