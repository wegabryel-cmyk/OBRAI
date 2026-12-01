import type { Metadata } from "next";
import Link from "next/link";
import { FaqList, JsonLd, faqJsonLd } from "@/components/site/faq-list";
import { HELP_TOPICS } from "@/domains/site/content";

export const metadata: Metadata = { title: "Central de ajuda", description: "Respostas rápidas sobre obras, financeiro, compras, equipe, avisos, planos e privacidade.", alternates: { canonical: "/ajuda" } };

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <JsonLd data={faqJsonLd(HELP_TOPICS.flatMap((t) => t.items))} />
      <h1 className="text-3xl font-semibold sm:text-4xl">Central de ajuda</h1>
      <nav aria-label="Tópicos" className="mt-6 flex flex-wrap gap-2">
        {HELP_TOPICS.map((t, i) => <a key={t.title} href={`#t${i}`} className="rounded-full border px-3 py-2 text-sm hover:border-primary">{t.title}</a>)}
      </nav>
      {HELP_TOPICS.map((t, i) => (
        <section key={t.title} id={`t${i}`} className="mt-10 scroll-mt-24">
          <h2 className="mb-4 text-xl font-semibold">{t.title}</h2>
          <FaqList items={t.items} />
        </section>
      ))}
      <p className="mt-10 text-muted-foreground">Não achou? <Link href="/contato" className="text-primary underline">Fale conosco</Link>.</p>
    </div>
  );
}
