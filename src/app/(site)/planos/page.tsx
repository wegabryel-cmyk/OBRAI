import type { Metadata } from "next";
import { PlansGrid } from "@/components/site/plans-grid";
import { FaqList } from "@/components/site/faq-list";
import { FAQ } from "@/domains/site/content";

/** Planos vêm do banco: revalida a cada 10 minutos (o superadmin pode mudar preços). */
export const revalidate = 600;

export const metadata: Metadata = {
  title: "Planos",
  description: "Comece grátis. Planos Essencial, Inteligente, Investidor e plano por obra. Cancele quando quiser, sem perder seus dados.",
  alternates: { canonical: "/planos" },
};

export default function PlansPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">Planos</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Comece no Free e mude quando precisar. Os valores são provisórios e podem mudar antes do lançamento comercial. Ao cancelar, seus dados continuam guardados.</p>
      <div className="mt-10"><PlansGrid /></div>
      <h2 className="mb-4 mt-14 text-2xl font-semibold">Dúvidas sobre planos</h2>
      <FaqList items={FAQ.filter((f) => /pagar|cancelar|plano|dados/i.test(f.q))} />
    </div>
  );
}
