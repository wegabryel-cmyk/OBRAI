import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sobre", description: "O Obraí ajuda donos de obra a organizar gastos, compras, equipe e cronograma.", alternates: { canonical: "/sobre" } };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-12 leading-relaxed">
      <h1 className="text-3xl font-semibold sm:text-4xl">Sobre o Obraí</h1>
      <p>Construir ou reformar costuma ser o maior investimento de uma família. Mesmo assim, quase sempre ele é controlado em cadernos, planilhas e conversas soltas no celular.</p>
      <p>O Obraí nasceu para quem é <strong>dono da obra</strong>: quem contrata o pedreiro, compra o material, paga as contas e precisa saber, a qualquer momento, quanto já gastou e quanto ainda falta.</p>
      <h2 className="pt-4 text-xl font-semibold">O que nos guia</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Linguagem simples.</strong> Nada de termos técnicos de engenharia ou contabilidade.</li>
        <li><strong>Celular primeiro.</strong> O registro acontece na obra, em poucos toques.</li>
        <li><strong>Você no controle.</strong> O assistente prepara; quem confirma é você.</li>
        <li><strong>Seus dados são seus.</strong> Acesso protegido, histórico preservado e exportação quando quiser.</li>
      </ul>
      <p className="pt-2"><Button asChild><Link href="/cadastro">Começar gratuitamente</Link></Button></p>
    </div>
  );
}
