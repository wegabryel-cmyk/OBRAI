import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-md items-center px-5 pt-8">
        <Link href="/" aria-label="Página inicial da Obraí"><Logo /></Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-8">{children}</main>
      <footer className="mx-auto w-full max-w-md px-5 pb-8 text-xs text-muted-foreground">
        Você constrói. A gente organiza. ·{" "}
        <Link href="/privacidade" className="underline">Privacidade</Link> ·{" "}
        <Link href="/termos" className="underline">Termos</Link>
      </footer>
    </div>
  );
}
