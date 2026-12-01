import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { AcceptInvite } from "./accept";

export const metadata: Metadata = { title: "Convite", robots: { index: false } };

export default async function InvitePage({ params }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  const user = await getCurrentUser();
  const next = encodeURIComponent(`/convite/${token}`);
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5">
      <Logo />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Você foi convidado(a) para acompanhar uma obra</h1>
        <p className="text-muted-foreground">Na Obraí, a família e os parceiros acompanham gastos, etapas e o andamento da obra juntos.</p>
      </div>
      {user ? (
        <AcceptInvite token={token} email={user.email} />
      ) : (
        <div className="space-y-3">
          <p className="text-sm">Entre ou crie sua conta <strong>com o e-mail que recebeu o convite</strong> para continuar.</p>
          <Button asChild className="w-full" size="lg"><Link href={`/entrar?next=${next}`}>Entrar</Link></Button>
          <Button asChild className="w-full" size="lg" variant="outline"><Link href={`/cadastro?next=${next}`}>Criar conta</Link></Button>
        </div>
      )}
    </div>
  );
}
