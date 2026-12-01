"use client";
import { useRouter, usePathname } from "next/navigation";
import { NativeSelect, Input } from "@/components/ui/input";
import { ENTRY_KINDS } from "@/domains/finance/constants";

type V = { obra?: string; categoria?: string; tipo?: string; status?: string; de?: string; ate?: string };

export function FinanceFilters({ projects, categories, values }: { projects: { id: string; name: string }[]; categories: { id: string; name: string }[]; values: V }) {
  const router = useRouter();
  const pathname = usePathname();
  function set(k: keyof V, v: string) {
    const next = { ...values, [k]: v || undefined };
    const qs = new URLSearchParams(Object.entries(next).filter(([, x]) => x) as [string, string][]).toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" role="search" aria-label="Filtros do financeiro">
      <NativeSelect aria-label="Obra" value={values.obra ?? ""} onChange={(e) => set("obra", e.target.value)}>
        <option value="">Todas as obras</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </NativeSelect>
      <NativeSelect aria-label="Situação" value={values.status ?? ""} onChange={(e) => set("status", e.target.value)}>
        <option value="">Todas as situações</option>
        <option value="open">Em aberto</option>
        <option value="overdue">Atrasadas</option>
        <option value="paid">Pagas</option>
        <option value="closed">Canceladas/estornadas</option>
      </NativeSelect>
      <NativeSelect aria-label="Tipo" value={values.tipo ?? ""} onChange={(e) => set("tipo", e.target.value)}>
        <option value="">Todos os tipos</option>
        {Object.entries(ENTRY_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </NativeSelect>
      <NativeSelect aria-label="Categoria" value={values.categoria ?? ""} onChange={(e) => set("categoria", e.target.value)}>
        <option value="">Todas as categorias</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </NativeSelect>
      <Input type="date" aria-label="De" value={values.de ?? ""} onChange={(e) => set("de", e.target.value)} />
      <Input type="date" aria-label="Até" value={values.ate ?? ""} onChange={(e) => set("ate", e.target.value)} />
    </div>
  );
}
