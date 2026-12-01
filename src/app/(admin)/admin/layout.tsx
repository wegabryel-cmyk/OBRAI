import type { Metadata } from "next";
import Link from "next/link";
import { requirePlatformAdmin } from "@/domains/admin/guard";

export const metadata: Metadata = { title: { default: "Superadmin", template: "%s · Superadmin Obraí" }, robots: { index: false, follow: false } };

const NAV = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/assinaturas", label: "Assinaturas" },
  { href: "/admin/planos", label: "Planos" },
  { href: "/admin/cupons", label: "Cupons" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformAdmin();
  return (
    <div className="min-h-dvh bg-surface-muted">
      <header className="border-b bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-semibold">Obraí · Superadmin</span>
          <nav aria-label="Superadmin" className="flex flex-wrap gap-1 text-sm">
            {NAV.map((n) => <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 hover:bg-surface-muted">{n.label}</Link>)}
          </nav>
          <Link href="/inicio" className="ml-auto text-sm text-primary underline">Voltar ao app</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">{children}</main>
    </div>
  );
}
