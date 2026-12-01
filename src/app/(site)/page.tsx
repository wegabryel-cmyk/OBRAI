import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Boxes, CalendarDays, HardHat, MessageCircle, PieChart, ShieldCheck, Smartphone, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppDemo } from "@/components/site/whatsapp-demo";
import { PlansGrid } from "@/components/site/plans-grid";
import { FaqList, JsonLd, faqJsonLd } from "@/components/site/faq-list";
import { FAQ, PAINS } from "@/domains/site/content";
import { publicEnv } from "@/lib/env";

/** Planos vêm do banco: revalida a cada 10 minutos (o superadmin pode mudar preços). */
export const revalidate = 600;

export const metadata: Metadata = {
  title: { absolute: "Obraí — Gestão de obras para donos de obra" },
  description: "Controle gastos, organize compras, acompanhe pagamentos e tenha um assistente inteligente para sua obra. Comece grátis.",
  alternates: { canonical: "/" },
};

const MODULES = [
  { icon: Wallet, title: "Gestão financeira", text: "Cada gasto no lugar certo: parcelas, contas a pagar, comprovantes e o que já foi pago separado do que foi comprometido.", href: "/funcionalidades#financeiro" },
  { icon: Boxes, title: "Compras e materiais", text: "Lista de compras, cotações lado a lado, pedidos, recebimento e estoque da obra.", href: "/funcionalidades#compras" },
  { icon: HardHat, title: "Mão de obra", text: "Presença por dia e pagamento de diárias integrado ao financeiro.", href: "/funcionalidades#mao-de-obra" },
  { icon: CalendarDays, title: "Cronograma", text: "Tarefas em lista, quadro, calendário ou linha do tempo, com aviso de atraso.", href: "/funcionalidades#cronograma" },
];

const BENEFITS = [
  { icon: PieChart, title: "Saiba para onde vai o dinheiro", text: "Painel com o que foi pago, o que falta pagar e quanto sobra do orçamento." },
  { icon: Users, title: "Família e sócios juntos", text: "Cada pessoa vê só o que você permitir." },
  { icon: Smartphone, title: "Feito para o celular", text: "Registre na obra, em poucos toques. Instale como aplicativo." },
  { icon: ShieldCheck, title: "Seus dados são seus", text: "Acesso protegido, histórico preservado e exportação quando quiser." },
];

export default function Home() {
  const url = publicEnv.NEXT_PUBLIC_APP_URL;
  return (
    <>
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "Organization", name: "Obraí", url, logo: `${url}/icons/icon-512.png` },
          {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Obraí",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web, Android, iOS (PWA)",
            offers: { "@type": "Offer", price: "0", priceCurrency: "BRL", description: "Plano Free" },
            inLanguage: "pt-BR",
          },
          faqJsonLd(FAQ),
        ]}
      />

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="mb-4 inline-flex rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-soft-foreground">Para quem está à frente da própria obra</p>
          <h1 className="text-4xl font-semibold tracking-tight text-primary-strong sm:text-5xl dark:text-foreground">
            Construir já dá trabalho demais. Organizar sua obra não precisa dar.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Controle gastos, organize compras, acompanhe pagamentos e tenha um assistente inteligente para sua obra diretamente pelo WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link href="/cadastro">Começar gratuitamente <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/funcionalidades">Conhecer a plataforma</Link></Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Sem cartão de crédito. WhatsApp oficial em fase de ativação.</p>
        </div>
        <WhatsAppDemo />
      </section>

      <section className="border-y bg-surface" aria-labelledby="dores">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 id="dores" className="text-2xl font-semibold sm:text-3xl">Quem constrói conhece essas dores</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PAINS.map((p) => (
              <li key={p.title} className="space-y-2"><h3 className="font-semibold">{p.title}</h3><p className="text-sm text-muted-foreground">{p.text}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="solucao">
        <h2 id="solucao" className="text-2xl font-semibold sm:text-3xl">Tudo da obra em um só lugar</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">O Obraí junta dinheiro, compras, equipe e cronograma, com linguagem simples e sem planilhas.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {MODULES.map((m) => (
            <li key={m.title}>
              <Link href={m.href} className="flex h-full gap-4 rounded-xl border bg-surface p-5 hover:border-primary">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><m.icon className="size-5" aria-hidden /></span>
                <span><span className="block font-semibold">{m.title}</span><span className="mt-1 block text-sm text-muted-foreground">{m.text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y bg-surface" aria-labelledby="assistente">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-2">
          <div>
            <h2 id="assistente" className="flex items-center gap-2 text-2xl font-semibold sm:text-3xl"><MessageCircle className="size-7 text-primary" aria-hidden /> Um assistente que pede confirmação</h2>
            <p className="mt-3 text-muted-foreground">Escreva do seu jeito: “comprei 20 sacos de cimento”, “quanto já gastei com elétrica?”. O assistente prepara o registro e só grava quando você confirma. Ele só acessa as obras que você pode ver.</p>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Disponível no app para quem autoriza o uso de IA.</li>
              <li>Pelo WhatsApp oficial: em fase de ativação.</li>
              <li>Áudios e fotos de recibo: em breve.</li>
            </ul>
          </div>
          <WhatsAppDemo />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="beneficios">
        <h2 id="beneficios" className="text-2xl font-semibold sm:text-3xl">Por que usar o Obraí</h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <li key={b.title} className="space-y-2">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><b.icon className="size-5" aria-hidden /></span>
              <h3 className="font-semibold">{b.title}</h3>
              <p className="text-sm text-muted-foreground">{b.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y bg-surface" aria-labelledby="planos">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 id="planos" className="text-2xl font-semibold sm:text-3xl">Planos</h2>
          <p className="mt-2 text-muted-foreground">Comece grátis. Valores provisórios.</p>
          <div className="mt-8"><PlansGrid /></div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-14" aria-labelledby="faq">
        <h2 id="faq" className="mb-6 text-2xl font-semibold sm:text-3xl">Perguntas frequentes</h2>
        <FaqList items={FAQ} />
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-5 py-14 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">Você constrói. A gente organiza.</h2>
            <p className="mt-2 opacity-90">Crie sua conta e registre o primeiro gasto em poucos minutos.</p>
          </div>
          <Button asChild size="lg" variant="accent"><Link href="/cadastro">Começar gratuitamente <ArrowRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
