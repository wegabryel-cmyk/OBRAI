import { requireWorkspace } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/domains/access/roles";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.user.id)
    .eq("workspace_id", ctx.workspaceId)
    .is("read_at", null);
  const workspaces = ctx.memberships.map((m) => ({ id: m.workspace_id, name: m.workspace.name, roleLabel: ROLE_LABELS[m.role] }));
  return (
    <div className="flex min-h-dvh">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:p-2">Pular para o conteúdo</a>
      <div className="contents print:hidden"><Sidebar workspaces={workspaces} activeId={ctx.workspaceId} /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-6xl justify-end px-4 pt-2 sm:px-6 lg:px-8 print:hidden">
          <NotificationBell unread={unread ?? 0} />
        </div>
        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-1 sm:px-6 lg:px-8 lg:pb-10 lg:pt-2 print:max-w-none print:p-0">{children}</main>
      </div>
      <div className="print:hidden"><BottomNav /></div>
    </div>
  );
}
