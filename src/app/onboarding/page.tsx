import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMemberships, getProfile, requireUser } from "@/lib/auth/dal";
import { Logo } from "@/components/brand/logo";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Configurar sua obra" };

export default async function OnboardingPage() {
  await requireUser();
  const [profile, memberships] = await Promise.all([getProfile(), getMemberships()]);
  if (profile?.onboarding_completed_at && memberships.length > 0) redirect("/inicio");
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-xl items-center px-5 pt-6"><Logo /></header>
      <main className="mx-auto max-w-xl px-5 py-6">
        <OnboardingWizard defaults={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "", city: profile?.city ?? "", state: profile?.state ?? "" }} />
      </main>
    </div>
  );
}
