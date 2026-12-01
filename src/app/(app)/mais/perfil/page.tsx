import type { Metadata } from "next";
import { requireWorkspace } from "@/lib/auth/dal";
import { PageHeader } from "@/components/layout/page-header";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Meus dados" };

export default async function ProfilePage() {
  const ctx = await requireWorkspace();
  return (
    <div className="max-w-xl">
      <PageHeader title="Meus dados" back={{ href: "/mais", label: "Mais" }} description={ctx.user.email} />
      <ProfileForm defaults={{ full_name: ctx.profile.full_name ?? "", phone: ctx.profile.phone ?? "", city: ctx.profile.city ?? "", state: ctx.profile.state ?? "" }} />
    </div>
  );
}
