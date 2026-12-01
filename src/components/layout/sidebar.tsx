"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { MAIN_NAV } from "./nav-config";
import { RegisterMenu } from "./register-menu";
import { WorkspaceSwitcher, type WorkspaceOption } from "./workspace-switcher";
import { cn } from "@/lib/utils";

export function Sidebar({ workspaces, activeId }: { workspaces: WorkspaceOption[]; activeId: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência lida do navegador após hidratação
    setCollapsed(localStorage.getItem("obrai:sidebar") === "collapsed");
  }, []);
  function toggle() {
    const v = !collapsed;
    setCollapsed(v);
    localStorage.setItem("obrai:sidebar", v ? "collapsed" : "open");
  }
  return (
    <aside data-collapsed={collapsed}
      className={cn("group/sidebar sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-surface transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-64")}>
      <div className="flex h-16 items-center justify-between px-4">
        <Link href="/inicio" aria-label="Início"><Logo showName={!collapsed} /></Link>
        {!collapsed && (
          <button onClick={toggle} className="rounded-md p-1.5 text-muted-foreground hover:bg-surface-muted" aria-label="Recolher menu">
            <PanelLeftClose className="size-5" />
          </button>
        )}
      </div>
      {!collapsed && <div className="px-3 pb-3"><WorkspaceSwitcher workspaces={workspaces} activeId={activeId} /></div>}
      <div className={cn("px-3 pb-3", collapsed && "[&_.sidebar-label]:hidden")}><RegisterMenu variant="sidebar" /></div>
      <nav aria-label="Navegação principal" className="flex-1 px-3">
        <ul className="space-y-1">
          {MAIN_NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} title={collapsed ? item.label : undefined}
                  className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
                    active ? "bg-primary-soft text-primary-soft-foreground" : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
                    collapsed && "justify-center px-0")}>
                  <item.icon className="size-5 shrink-0" aria-hidden />
                  {!collapsed && item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {collapsed && (
        <button onClick={toggle} className="m-3 flex h-10 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted" aria-label="Expandir menu">
          <PanelLeftOpen className="size-5" />
        </button>
      )}
    </aside>
  );
}
