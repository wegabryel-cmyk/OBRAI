"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import { switchWorkspaceAction } from "@/domains/workspaces/actions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type WorkspaceOption = { id: string; name: string; roleLabel: string };

export function WorkspaceSwitcher({ workspaces, activeId }: { workspaces: WorkspaceOption[]; activeId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const active = workspaces.find((w) => w.id === activeId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 py-2 text-left text-sm hover:bg-surface-muted" disabled={pending}>
        <span className="min-w-0">
          <span className="block truncate font-medium">{active?.name}</span>
          <span className="block text-xs text-muted-foreground">{active?.roleLabel}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Seus espaços</DropdownMenuLabel>
        {workspaces.map((w) => (
          <DropdownMenuItem key={w.id} onSelect={() => start(async () => {
            if (w.id === activeId) return;
            const r = await switchWorkspaceAction(w.id);
            if (!r.ok) toast.error(r.error);
            router.refresh();
          })}>
            <span className="flex-1 truncate">{w.name}</span>
            {w.id === activeId && <Check aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
