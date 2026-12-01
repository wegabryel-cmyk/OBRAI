import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FEATURE_GROUPS } from "@/domains/site/content";

export const metadata: Metadata = {
  title: "Funcionalidades",
  description: "Financeiro, orçamento por etapa, compras, materiais, mão de obra, cronograma, diário e assistente: tudo o que o dono da obra precisa.",
  alternates: { canonical: "/funcionalidades" },
};

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">Funcionalidades</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Feito para quem é dono da obra, não para construtoras. Itens marcados como “em breve” ainda não estão disponíveis.</p>
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {FEATURE_GROUPS.map((g) => (
          <section key={g.id} id={g.id} className="scroll-mt-24 rounded-xl border bg-surface p-6">
            <h2 className="text-xl font-semibold">{g.title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {g.points.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{p}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-10"><Button asChild size="lg"><Link href="/cadastro">Começar gratuitamente</Link></Button></div>
    </div>
  );
}
