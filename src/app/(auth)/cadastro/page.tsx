import type { Metadata } from "next";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Organize sua obra em minutos</h1>
        <p className="text-muted-foreground">Crie sua conta grátis. Não precisa de cartão.</p>
      </div>
      <SignUpForm />
    </div>
  );
}
