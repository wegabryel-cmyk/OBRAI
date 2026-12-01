import Link from "next/link";
import { ArrowRight, MessageCircle, PieChart, Receipt, Users } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { icon: Receipt, title: "Cada gasto no lugar certo", text: "Registre materiais, mão de obra e fretes em segundos. Parcelas e contas a pagar sob controle." },
  { icon: PieChart, title: "Orçamento que avisa antes", text: "Veja quanto já pagou, quanto está comprometido e receba alertas antes de estourar." },
  { icon: Users, title: "A família junto", text: "Convide quem divide a obra com você e escolha o que cada pessoa pode ver e fazer." },
  { icon: MessageCircle, title: "Assistente no WhatsApp", text: "Em breve: mande um áudio ou foto do recibo e a Obraí organiza para você." },
];

export default function Home() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost"><Link href="/entrar">Entrar</Link></Button>
          <Button asChild><Link href="/cadastro">Começar grátis</Link></Button>
        </nav>
      </header>
      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-20">
          <p className="mb-4 inline-flex rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-soft-foreground">Para quem está à frente da própria obra</p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-primary-strong sm:text-6xl dark:text-foreground">
            Você constrói.<br />A gente organiza.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Controle gastos, orçamento, pagamentos e o andamento da sua construção ou reforma, sem planilhas e sem complicação.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link href="/cadastro">Criar conta grátis <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/entrar">Já tenho conta</Link></Button>
          </div>
        </section>
        <section className="border-y bg-surface">
          <ul className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="space-y-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><f.icon className="size-5" aria-hidden /></span>
                <h2 className="font-semibold">{f.title}</h2>
                <p className="text-sm text-muted-foreground">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground">
        <span>© {new Date().getFullYear()} Obraí</span>
        <span className="flex gap-4"><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></span>
      </footer>
    </div>
  );
}
