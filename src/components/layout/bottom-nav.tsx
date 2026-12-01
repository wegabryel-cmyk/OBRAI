"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MAIN_NAV } from "./nav-config";
import { RegisterMenu } from "./register-menu";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const items = [MAIN_NAV[0]!, MAIN_NAV[1]!, null, MAIN_NAV[2]!, MAIN_NAV[3]!];
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface/95 backdrop-blur pb-safe lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
        {items.map((item) =>
          item === null ? (
            <li key="register" className="flex justify-center"><RegisterMenu variant="fab" /></li>
          ) : (
            <li key={item.href}>
              <Link href={item.href} aria-current={pathname.startsWith(item.href) ? "page" : undefined}
                className={cn("flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
                  pathname.startsWith(item.href) ? "text-primary" : "text-muted-foreground")}>
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
