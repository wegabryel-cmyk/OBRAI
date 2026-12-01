import type { Metadata } from "next";
import Link from "next/link";
import { Bot, MessageCircle, Sparkles } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { integrationStatus } from "@/lib/env.server";
import { can } from "@/domains/access/roles";
import { clearAssistantHistoryAction, sendAssistantMessageAction } from "@/domains/assistant/actions";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { PendingActionButtons } from "@/components/assistant/pending-card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Assistente" };

const KIND: Record<string, string> = { expense: "Despesa", income: "Receita", contribution: "Aporte", payment: "Pagamento", shopping_item: "Lista de compras", diary: "Diário", task: "Tarefa" };
const STATUS: Record<string, string> = { pending: "Aguardando confirmação", confirmed: "Confirmada", cancelled: "Cancelada", expired: "Expirada", superseded: "Substituída por correção" };
const EXAMPLES = [
  "Comprei 30 sacos de cimento por R$ 1.200 e paguei R$ 100 de frete no Pix.",
  "Quanto já gastei na obra e quanto falta pagar?",
  "Coloque 2 m³ de areia na lista de compras para sexta.",
  "Hoje fizemos o reboco da sala e choveu à tarde.",
];

export default async function AssistantPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const enabled = integrationStatus().ai;
  const [{ data: msgs }, { data: actions }, { data: consent }, { data: usage }] = await Promise.all([
    supabase.from("ai_messages").select("id, role, content, created_at, pending_action_ids").eq("workspace_id", ctx.workspaceId).eq("user_id", ctx.user.id).order("created_at", { ascending: false }).limit(40),
    supabase.from("ai_pending_actions").select("id, kind, summary, status, payload_hash, expires_at, version").eq("workspace_id", ctx.workspaceId).order("created_at", { ascending: false }).limit(60),
    supabase.from("user_consents").select("id").eq("user_id", ctx.user.id).eq("purpose", "ai_processing").is("revoked_at", null).limit(1),
    supabase.from("ai_usage").select("credits_used, month").eq("workspace_id", ctx.workspaceId).order("month", { ascending: false }).limit(1),
  ]);
  const byId = new Map((actions ?? []).map((a) => [a.id, a]));
  const now = new Date().toISOString();
  const open = (actions ?? []).filter((a) => a.status === "pending" && a.expires_at > now);
  const list = [...(msgs ?? [])].reverse();
  const canUse = can(ctx.role, "assistant.use") && enabled && !!consent?.length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Assistente Obraí" description="Registre gastos, compras, tarefas e o diário conversando. Nada é gravado sem a sua confirmação." />

      {!enabled && (
        <Card className="border-dashed"><CardContent className="flex gap-3 pt-5 text-sm">
          <Bot className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p><strong>Em breve neste ambiente.</strong> O assistente precisa de uma chave de IA configurada pelo administrador do Obraí. Enquanto isso, tudo pode ser registrado pelas telas do app.</p>
        </CardContent></Card>
      )}
      {enabled && !consent?.length && (
        <Card><CardContent className="pt-5 text-sm">
          Para usar o assistente, autorize o processamento das suas mensagens por IA em <Link className="font-medium text-primary underline" href="/mais/privacidade">Mais › Privacidade</Link>. Você pode revogar quando quiser.
        </CardContent></Card>
      )}

      {open.length > 0 && (
        <section aria-label="Aguardando sua confirmação" className="space-y-2">
          <h2 className="text-sm font-semibold">Aguardando sua confirmação</h2>
          {open.map((a) => (
            <Card key={a.id} className="border-primary/40"><CardContent className="space-y-2 pt-4">
              <div className="flex flex-wrap items-center gap-2"><Badge>{KIND[a.kind]}</Badge>{a.version > 1 && <Badge variant="neutral">versão {a.version}</Badge>}<span className="text-xs text-muted-foreground">vale até {formatDate(a.expires_at)}</span></div>
              <p className="text-sm">{a.summary}</p>
              <PendingActionButtons id={a.id} hash={a.payload_hash!} />
            </CardContent></Card>
          ))}
        </section>
      )}

      <Card>
        <CardContent className="space-y-3 pt-5">
          {!list.length ? (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2 font-medium text-foreground"><Sparkles className="size-4 text-primary" aria-hidden />Exemplos do que você pode pedir:</p>
              <ul className="list-disc space-y-1 pl-5">{EXAMPLES.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          ) : (
            <ol className="space-y-3" aria-label="Conversa">
              {list.map((m) => (
                <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] space-y-2 rounded-lg px-3 py-2 text-sm", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-surface-muted")}>
                    <p className="whitespace-pre-line">{m.content}</p>
                    {(m.pending_action_ids ?? []).map((pid) => {
                      const a = byId.get(pid);
                      return a ? <p key={pid} className="text-xs opacity-80">{KIND[a.kind]}: {STATUS[a.status === "pending" && a.expires_at <= now ? "expired" : a.status]}</p> : null;
                    })}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {canUse ? (
            <ActionForm action={sendAssistantMessageAction} submitLabel="Enviar" pendingText="Pensando…" className="flex flex-col gap-2 border-t pt-3">
              <label htmlFor="ai-msg" className="sr-only">Mensagem para o assistente</label>
              <Textarea id="ai-msg" name="message" required minLength={2} maxLength={4000} className="min-h-20" placeholder="Ex.: Paguei R$ 450 ao eletricista hoje no Pix" />
            </ActionForm>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" aria-hidden />{usage?.[0] ? `${usage[0].credits_used} mensagens de IA usadas neste mês` : "Nenhum uso de IA neste mês"}</span>
        {!!list.length && <ActionButton variant="ghost" size="sm" confirm="Apagar o histórico desta conversa? As ações já confirmadas continuam registradas." action={clearAssistantHistoryAction}>Apagar conversa</ActionButton>}
      </div>
      <p className="text-xs text-muted-foreground">O assistente pode errar. Confira o resumo antes de confirmar. Ele não substitui a orientação de engenheiros ou arquitetos.</p>
    </div>
  );
}
