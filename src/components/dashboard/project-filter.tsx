"use client";
import { useRouter, usePathname } from "next/navigation";
import { NativeSelect } from "@/components/ui/input";

export function ProjectFilter({ projects, value }: { projects: { id: string; name: string }[]; value?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <NativeSelect aria-label="Filtrar por obra" className="w-56" value={value ?? ""}
      onChange={(e) => router.push(e.target.value ? `${pathname}?obra=${e.target.value}` : pathname)}>
      <option value="">Todas as obras</option>
      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </NativeSelect>
  );
}
