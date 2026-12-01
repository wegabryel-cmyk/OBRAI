import Link from "next/link";
import { cn } from "@/lib/utils";

export type ProjectSection = "overview" | "finance" | "purchases" | "stock" | "team" | "schedule" | "diary" | "documents" | "report";

const SECTIONS: { key: ProjectSection; label: string; href: (id: string) => string }[] = [
  { key: "overview", label: "Visão geral", href: (id) => `/obras/${id}` },
  { key: "finance", label: "Financeiro", href: (id) => `/financeiro?obra=${id}` },
  { key: "purchases", label: "Compras", href: (id) => `/obras/${id}/compras` },
  { key: "stock", label: "Materiais", href: (id) => `/obras/${id}/estoque` },
  { key: "team", label: "Equipe", href: (id) => `/obras/${id}/equipe` },
  { key: "schedule", label: "Cronograma", href: (id) => `/obras/${id}/cronograma` },
  { key: "diary", label: "Diário", href: (id) => `/obras/${id}/diario` },
  { key: "documents", label: "Documentos", href: (id) => `/obras/${id}/documentos` },
  { key: "report", label: "Relatório", href: (id) => `/obras/${id}/relatorio` },
];

/** Navegação entre as seções de uma obra (rolável no celular). */
export function ProjectNav({ projectId, active }: { projectId: string; active: ProjectSection }) {
  return (
    <nav aria-label="Seções da obra" className="-mx-4 overflow-x-auto px-4 print:hidden sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 text-sm sm:w-auto sm:flex-wrap">
        {SECTIONS.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href(projectId)}
              aria-current={s.key === active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full border px-3 py-1 whitespace-nowrap",
                s.key === active ? "border-transparent bg-primary-soft font-medium text-primary-soft-foreground" : "hover:bg-surface-muted",
              )}
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
