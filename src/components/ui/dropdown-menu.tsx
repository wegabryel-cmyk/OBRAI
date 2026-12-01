"use client";
import * as React from "react";
import { DropdownMenu as M } from "radix-ui";
import { cn } from "@/lib/utils";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;
export const DropdownMenuSeparator = ({ className }: { className?: string }) => <M.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} />;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => (
  <M.Label className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{children}</M.Label>
);

export function DropdownMenuContent({ className, align = "end", ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content align={align} sideOffset={6}
        className={cn("z-50 min-w-48 rounded-lg border bg-surface p-1 shadow-lg", className)} {...props} />
    </M.Portal>
  );
}

export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof M.Item>) {
  return (
    <M.Item className={cn("flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-2 text-sm outline-none data-[highlighted]:bg-surface-muted [&_svg]:size-4", className)} {...props} />
  );
}
