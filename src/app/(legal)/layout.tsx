import { SiteFooter, SiteHeader } from "@/components/site/site-shell";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-5 py-10 text-[15px] leading-relaxed [&_h1]:text-3xl [&_h1]:font-semibold [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
        <p className="rounded-md bg-accent-soft p-3 text-sm text-accent-foreground">Versão preliminar, sujeita a revisão jurídica antes do lançamento comercial.</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
