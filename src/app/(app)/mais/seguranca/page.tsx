import type { Metadata } from "next";
import Link from "next/link";
import { requireWorkspace } from "@/lib/auth/dal";
import { signOutEverywhereAction } from "@/domains/auth/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MfaManager } from "./mfa-manager";

export const metadata: Metadata = { title: "Segurança e acesso" };

export default async function SecurityPage() {
  const ctx = await requireWorkspace();
  const isAdmin = ctx.role === "owner" || ctx.role === "admin";
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Segurança e acesso" back={{ href: "/mais", label: "Mais" }} />
      <Card>
        <CardHeader>
          <CardTitle>Verificação em duas etapas</CardTitle>
          <CardDescription>
            Use um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, Authy).
            {isAdmin && " Recomendado para proprietários e administradores."}
          </CardDescription>
        </CardHeader>
        <CardContent><MfaManager /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Senha</CardTitle></CardHeader>
        <CardContent><Button asChild variant="outline"><Link href="/redefinir-senha">Alterar senha</Link></Button></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Sessões</CardTitle><CardDescription>Encerra o acesso em todos os aparelhos, inclusive este.</CardDescription></CardHeader>
        <CardContent>
          <form action={signOutEverywhereAction}><Button variant="outline" className="text-danger">Sair de todos os aparelhos</Button></form>
        </CardContent>
      </Card>
    </div>
  );
}
