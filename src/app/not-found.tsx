import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço pode estar errado ou você não tem acesso a este conteúdo.</p>
      <Button asChild><Link href="/inicio">Voltar ao início</Link></Button>
    </main>
  );
}
