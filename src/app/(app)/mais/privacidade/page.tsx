import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConsentToggle } from "./consent-toggle";

export const metadata: Metadata = { title: "Privacidade e meus dados" };

const PURPOSES = [
  { key: "whatsapp_messages", label: "Mensagens pelo WhatsApp", desc: "Receber lembretes, alertas e conversar com o assistente pelo WhatsApp." },
  { key: "ai_processing", label: "Assistente com inteligência artificial", desc: "Permitir que mensagens, áudios e fotos enviados ao assistente sejam processados por provedores de IA para registrar informações da obra." },
  { key: "marketing", label: "Novidades e ofertas", desc: "Receber comunicações sobre novos recursos." },
];

export default async function PrivacyPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: consents } = await supabase.from("user_consents").select("purpose, document_version, granted_at, revoked_at").eq("user_id", ctx.user.id).order("granted_at", { ascending: false });
  const active = (p: string) => consents?.some((c) => c.purpose === p && !c.revoked_at) ?? false;
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Privacidade e meus dados" back={{ href: "/mais", label: "Mais" }} description="Você controla como seus dados são usados (LGPD)." />
      <Card>
        <CardHeader><CardTitle>Autorizações</CardTitle><CardDescription>Você pode dar ou retirar cada autorização a qualquer momento.</CardDescription></CardHeader>
        <CardContent className="divide-y">
          {PURPOSES.map((p) => (
            <div key={p.key} className="flex items-start justify-between gap-4 py-3">
              <div><p className="font-medium">{p.label}</p><p className="text-sm text-muted-foreground">{p.desc}</p></div>
              <ConsentToggle purpose={p.key} granted={active(p.key)} label={p.label} />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Seus dados</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>Baixe uma cópia dos seus dados pessoais e dos dados dos workspaces em que você participa.</p>
          <Button asChild variant="outline"><a href="/api/export/meus-dados"><Download /> Exportar meus dados (JSON)</a></Button>
          <p className="text-muted-foreground">Para corrigir dados, use <Link href="/mais/perfil" className="text-primary underline">Meus dados</Link>. Para pedir a exclusão da conta ou tirar dúvidas, escreva para o encarregado de dados indicado na <Link href="/privacidade" className="text-primary underline">Política de Privacidade</Link>.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Histórico de aceites</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {(consents ?? []).map((c, i) => (
              <li key={i} className="flex justify-between py-2"><span>{c.purpose} (versão {c.document_version})</span><span className="text-muted-foreground">{formatDate(c.granted_at)}{c.revoked_at ? ` · revogado ${formatDate(c.revoked_at)}` : ""}</span></li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
