import { WifiOff } from "lucide-react";

export const metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <WifiOff className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-semibold">Você está sem internet</h1>
      <p className="text-muted-foreground">Assim que a conexão voltar, é só recarregar a página. Nenhum dado foi perdido.</p>
    </main>
  );
}
