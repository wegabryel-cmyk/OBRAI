import { requirePlatformAdmin } from "@/domains/admin/guard";
import { grantCreditsAction } from "@/domains/admin/actions";
import { formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";

export const metadata = { title: "Assinaturas" };

const STATUS: Record<string, string> = { trialing: "Teste", active: "Ativa", past_due: "Pendente", unpaid: "Inadimplente", cancelled: "Cancelada", expired: "Expirada" };

export default async function AdminSubscriptions() {
  const { supabase } = await requirePlatformAdmin();
  const { data: rows } = await supabase.rpc("admin_list_subscriptions");
  return (
    <>
      <h1 className="text-2xl font-semibold">Assinaturas</h1>
      <p className="text-sm text-muted-foreground">Somente dados de conta e uso (sem dados das obras). Acesso a dados privados de clientes não é feito por este painel.</p>
      <Card>
        <CardContent className="overflow-x-auto pt-5">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr><th className="py-1">Workspace</th><th>Proprietário</th><th>Plano</th><th>Status</th><th>Período até</th><th className="text-right">Pessoas</th><th className="text-right">Obras</th><th className="text-right">IA no mês</th></tr>
            </thead>
            <tbody className="divide-y">
              {(rows ?? []).map((r) => (
                <tr key={r.workspace_id}>
                  <td className="py-2">{r.workspace_name}</td>
                  <td>{r.owner_email}</td>
                  <td>{r.plan_code}</td>
                  <td><Badge variant={r.status === "active" ? "default" : "outline"}>{STATUS[r.status] ?? r.status}{r.cancel_at_period_end ? " (cancela)" : ""}</Badge></td>
                  <td>{formatDate(r.current_period_end)}</td>
                  <td className="text-right tabular-nums">{r.members}</td>
                  <td className="text-right tabular-nums">{r.projects}</td>
                  <td className="text-right tabular-nums">{r.ai_credits_month}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Conceder créditos de IA (mês atual)</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={grantCreditsAction} submitLabel="Conceder créditos" resetOnSuccess className="grid gap-3 sm:grid-cols-3">
            <Field label="Workspace" htmlFor="workspace_id">
              <NativeSelect id="workspace_id" name="workspace_id" required defaultValue="">
                <option value="" disabled>Escolha</option>
                {(rows ?? []).map((r) => <option key={r.workspace_id} value={r.workspace_id}>{r.workspace_name} · {r.owner_email}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Créditos" htmlFor="credits"><Input id="credits" name="credits" type="number" min={1} required /></Field>
            <Field label="Justificativa" htmlFor="justification"><Input id="justification" name="justification" required minLength={5} /></Field>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
