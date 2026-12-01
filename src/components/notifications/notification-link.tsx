"use client";
import Link from "next/link";
import { markNotificationReadAction } from "@/domains/notifications/actions";
import { cn } from "@/lib/utils";

/** Abre o aviso e marca como lido. */
export function NotificationLink({ id, href, unread, children }: { id: string; href: string; unread: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      onClick={() => {
        if (unread) void markNotificationReadAction(id);
      }}
      className={cn("block rounded-md px-3 py-3 hover:bg-surface-muted focus-visible:outline-2", unread && "bg-primary-soft/40")}
    >
      {children}
    </Link>
  );
}
