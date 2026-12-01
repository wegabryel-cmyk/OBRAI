import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { SITE_NAV } from "@/domains/site/content";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
        <Link href="/" aria-label="Obraí, página inicial"><Logo /></Link>
        <nav aria-label="Site" className="hidden items-center gap-1 text-sm md:flex">
          {SITE_NAV.map((n) => <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 hover:bg-surface-muted">{n.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="ghost"><Link href="/entrar">Entrar</Link></Button>
          <Button asChild><Link href="/cadastro">Começar grátis</Link></Button>
        </div>
      </div>
      <nav aria-label="Site (celular)" className="flex gap-1 overflow-x-auto px-3 pb-2 text-sm md:hidden">
        {SITE_NAV.map((n) => <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-2 hover:bg-surface-muted">{n.label}</Link>)}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-3">
        <div className="space-y-2">
          <Logo />
          <p className="text-muted-foreground">Você constrói. A gente organiza.</p>
          <p className="text-muted-foreground">Gestão de obras para donos de obra.</p>
        </div>
        <nav aria-label="Produto" className="flex flex-col gap-2">
          <span className="font-medium">Produto</span>
          {SITE_NAV.map((n) => <Link key={n.href} href={n.href} className="text-muted-foreground hover:text-foreground">{n.label}</Link>)}
        </nav>
        <nav aria-label="Institucional" className="flex flex-col gap-2">
          <span className="font-medium">Institucional</span>
          <Link href="/termos" className="text-muted-foreground hover:text-foreground">Termos de uso</Link>
          <Link href="/privacidade" className="text-muted-foreground hover:text-foreground">Política de privacidade</Link>
          <Link href="/entrar" className="text-muted-foreground hover:text-foreground">Entrar</Link>
        </nav>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-muted-foreground">© {new Date().getFullYear()} Obraí. Valores dos planos provisórios.</p>
    </footer>
  );
}
