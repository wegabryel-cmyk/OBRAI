import { Home, HardHat, Wallet, Menu, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const MAIN_NAV: NavItem[] = [
  { href: "/inicio", label: "Início", icon: Home },
  { href: "/obras", label: "Obras", icon: HardHat },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/mais", label: "Mais", icon: Menu },
];
