import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Contato", description: "Fale com o Obraí.", alternates: { canonical: "/contato" } };

export default function ContactPage() {
  const email = publicEnv.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">Contato</h1>
      <p className="text-muted-foreground">Antes de escrever, veja se a resposta já está na <Link href="/ajuda" className="text-primary underline">Central de ajuda</Link>.</p>
      {email ? (
        <a href={`mailto:${email}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border bg-surface px-4 py-3 font-medium hover:border-primary">
          <Mail className="size-5 text-primary" aria-hidden /> {email}
        </a>
      ) : (
        <p className="rounded-lg border bg-surface p-4 text-muted-foreground">Canal de atendimento: em breve.</p>
      )}
      <p className="text-sm text-muted-foreground">Assuntos de privacidade e dados pessoais: veja o encarregado indicado na <Link href="/privacidade" className="text-primary underline">Política de privacidade</Link>.</p>
    </div>
  );
}
