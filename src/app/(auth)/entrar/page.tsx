import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const linkError = sp.erro === "link_invalido";
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Que bom ver você</h1>
        <p className="text-muted-foreground">Entre para acompanhar sua obra.</p>
      </div>
      <SignInForm next={next} linkError={linkError} />
    </div>
  );
}
