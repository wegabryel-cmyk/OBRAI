import Link from "next/link";
import { Bell } from "lucide-react";

export function NotificationBell({ unread }: { unread: number }) {
  const label = unread ? `Avisos: ${unread} não lido${unread > 1 ? "s" : ""}` : "Avisos";
  return (
    <Link href="/notificacoes" aria-label={label} className="relative inline-flex size-10 items-center justify-center rounded-full hover:bg-surface-muted">
      <Bell className="size-5" aria-hidden />
      {unread > 0 && (
        <span className="absolute right-1 top-1 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] font-semibold leading-5 text-white" aria-hidden>
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
