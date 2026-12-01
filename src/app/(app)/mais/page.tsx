import type { Metadata } from "next";
import Link from "next/link";
import { Bell, ChevronRight, CreditCard, HardHat, KeyRound, Landmark, LogOut, MessageCircle, ShieldCheck, Truck, User, Users } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/domains/access/roles";
import { signOutAction } from "@/domains/auth/actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";

export const metadata: Metadata = { title: "Mais" };

export default async function MorePage() {
  const ctx = await requireWorkspace();
  const items = [
    { href: "/mais/perfil", label: "Meus dados", icon: User },
    { href: "/mais/financeiro", label: "Contas, categorias e transferências", icon: Landmark },
    { href: "/fornecedores", label: "Fornecedores", icon: Truck },
    { href: "/mao-de-obra", label: "Mão de obra (trabalhadores e diárias)", icon: HardHat },
    { href: "/mais/equipe", label: "Pessoas e permissões", icon: Users },
    { href: "/mais/whatsapp", label: "WhatsApp", icon: MessageCircle },
    { href: "/mais/notificacoes", label: "Avisos e lembretes", icon: Bell },
    { href: "/mais/plano", label: "Plano e limites", icon: CreditCard },
    { href: "/mais/seguranca", label: "Segurança e acesso", icon: KeyRound },
    { href: "/mais/privacidade", label: "Privacidade e meus dados (LGPD)", icon: ShieldCheck },
  ];
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Mais" description={`${ctx.profile.full_name ?? ctx.user.email} · ${ROLE_LABELS[ctx.role]}`} />
      {ctx.memberships.length > 1 && (
        <div className="lg:hidden">
          <WorkspaceSwitcher activeId={ctx.workspaceId} workspaces={ctx.memberships.map((m) => ({ id: m.workspace_id, name: m.workspace.name, roleLabel: ROLE_LABELS[m.role] }))} />
        </div>
      )}
      <Card>
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-muted">
                <i.icon className="size-5 text-primary" aria-hidden />
                <span className="flex-1 font-medium">{i.label}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="flex items-center justify-between p-4">
        <span className="font-medium">Aparência</span>
        <ThemeToggle />
      </Card>
      <form action={signOutAction}>
        <button className="flex w-full items-center justify-center gap-2 rounded-lg border bg-surface px-4 py-3 font-medium text-danger hover:bg-danger-soft">
          <LogOut className="size-4" aria-hidden /> Sair
        </button>
      </form>
    </div>
  );
}
