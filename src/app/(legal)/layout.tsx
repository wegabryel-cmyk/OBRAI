import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto max-w-3xl px-5 py-6"><Link href="/"><Logo /></Link></header>
      <main className="mx-auto max-w-3xl space-y-4 px-5 pb-16 text-[15px] leading-relaxed [&_h1]:text-3xl [&_h1]:font-semibold [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
        <p className="rounded-md bg-accent-soft p-3 text-sm text-accent-foreground">Versão preliminar, sujeita a revisão jurídica antes do lançamento comercial.</p>
        {children}
      </main>
    </div>
  );
}
