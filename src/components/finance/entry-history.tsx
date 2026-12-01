import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/domains/money/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FIELDS: Record<string, string> = {
  description: "Descrição", amount_cents: "Valor", due_date: "Vencimento", competence_date: "Data", category_id: "Categoria",
  stage_id: "Etapa", supplier_id: "Fornecedor", notes: "Observações", receipt_path: "Comprovante", cancelled_at: "Cancelamento", reversed_at: "Estorno",
};

/** Histórico de alterações (auditoria) — visível para proprietário e administrador. */
export async function EntryHistory({ entryId }: { entryId: string }) {
  const supabase = await createClient();
  const [{ data: logs }] = await Promise.all([
    supabase.from("audit_logs").select("id, action, actor_id, before_data, after_data, created_at").eq("entity", "financial_entries").eq("entity_id", entryId).order("created_at"),
  ]);
  if (!logs?.length) return null;
  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: people } = actorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
  const who = (id: string | null) => people?.find((p) => p.id === id)?.full_name ?? "Sistema";
  return (
    <Card>
      <CardHeader><CardTitle>Histórico de alterações</CardTitle></CardHeader>
      <CardContent>
        <ol className="space-y-2 text-sm">
          {logs.map((l) => {
            const before = (l.before_data ?? {}) as Record<string, unknown>;
            const after = (l.after_data ?? {}) as Record<string, unknown>;
            const changed = l.action === "update" ? Object.keys(FIELDS).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])) : [];
            if (l.action === "update" && changed.length === 0) return null;
            return (
              <li key={l.id} className="border-l-2 border-border pl-3">
                <p className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {who(l.actor_id)}</p>
                {l.action === "insert" ? <p>Lançamento criado</p> : (
                  <ul>{changed.map((k) => (
                    <li key={k}>{FIELDS[k]}: {fmt(k, before[k])} → {fmt(k, after[k])}</li>
                  ))}</ul>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

function fmt(k: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (k === "amount_cents") return formatBRL(Number(v));
  if (k.endsWith("_id") || k === "receipt_path") return "alterado";
  if (k.endsWith("_at")) return new Date(String(v)).toLocaleDateString("pt-BR");
  return String(v);
}
