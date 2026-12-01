import type { Metadata } from "next";
import { Boxes } from "lucide-react";
import { requireProject } from "@/domains/projects/queries";
import { can } from "@/domains/access/roles";
import { formatQty } from "@/domains/purchases/quantity";
import { recordStockMovementAction, setMaterialMinimumAction } from "@/domains/purchases/actions";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectNav } from "@/components/projects/project-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Materiais e estoque" };

const KIND_LABEL: Record<string, string> = { receipt: "Recebido", consumption: "Usado na obra", adjustment: "Ajuste", return: "Devolvido" };

export default async function StockPage(props: PageProps<"/obras/[id]/estoque">) {
  const { id } = await props.params;
  const { ctx, supabase, project: p } = await requireProject(id);
  const [{ data: stock }, { data: moves }, { data: stages }, { data: mins }] = await Promise.all([
    supabase.from("v_inventory").select("*").eq("project_id", id).order("name"),
    supabase.from("inventory_movements").select("id, kind, quantity, created_at, notes, material_id, stage_id").eq("project_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("project_stages").select("id, name").eq("project_id", id).order("position"),
    supabase.from("materials").select("id, min_quantity").eq("workspace_id", p.workspace_id).not("min_quantity", "is", null),
  ]);
  const minOf = new Map((mins ?? []).map((m) => [m.id, m.min_quantity]));
  const mat = new Map((stock ?? []).map((s) => [s.material_id, s]));
  const stageName = new Map((stages ?? []).map((s) => [s.id, s.name]));
  const write = can(ctx.role, "purchases.write");

  return (
    <div className="space-y-6">
      <PageHeader title="Materiais" description={p.name} back={{ href: `/obras/${id}`, label: p.name }} />
      <ProjectNav projectId={id} active="stock" />

      {!stock?.length ? (
        <EmptyState icon={Boxes} title="Nenhum material em estoque" description="O estoque é alimentado automaticamente quando você registra o recebimento de um pedido em Compras." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Estoque na obra</CardTitle>
              <CardDescription>Saldo = recebido − usado ± ajustes. O sistema não deixa o saldo ficar negativo.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Material</th><th className="py-1 text-right">Entrou</th><th className="py-1 text-right">Saiu</th><th className="py-1 text-right">Saldo</th><th className="py-1 text-right">Mínimo</th></tr></thead>
                <tbody className="divide-y">
                  {stock.map((s) => (
                    <tr key={s.material_id}>
                      <td className="py-2">{s.name}</td>
                      <td className="py-2 text-right tabular-nums">{formatQty(s.total_in ?? 0)} {s.unit}</td>
                      <td className="py-2 text-right tabular-nums">{formatQty(s.total_out ?? 0)} {s.unit}</td>
                      <td className={cn("py-2 text-right font-semibold tabular-nums", Number(s.balance) === 0 && "text-muted-foreground", minOf.has(s.material_id!) && Number(s.balance) < Number(minOf.get(s.material_id!)) && "text-danger")}>{formatQty(s.balance)} {s.unit}</td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">{minOf.has(s.material_id!) ? `${formatQty(minOf.get(s.material_id!)!)} ${s.unit}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {write && (
            <Card>
              <CardHeader><CardTitle>Registrar uso, devolução ou ajuste</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={recordStockMovementAction} submitLabel="Registrar movimentação" className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <input type="hidden" name="project_id" value={id} />
                  <Field label="Material" htmlFor="mv-mat">
                    <NativeSelect id="mv-mat" name="material_id" required defaultValue="">
                      <option value="" disabled>Escolha</option>
                      {stock.map((s) => <option key={s.material_id} value={s.material_id!}>{s.name} (saldo {formatQty(s.balance)} {s.unit})</option>)}
                    </NativeSelect>
                  </Field>
                  <Field label="O que aconteceu" htmlFor="mv-kind">
                    <NativeSelect id="mv-kind" name="kind" defaultValue="consumption">
                      <option value="consumption">Usado na obra</option>
                      <option value="return">Devolvido ao fornecedor</option>
                      <option value="adjustment">Ajuste de contagem</option>
                    </NativeSelect>
                  </Field>
                  <Field label="Quantidade" htmlFor="mv-qty"><Input id="mv-qty" name="quantity" required inputMode="decimal" /></Field>
                  <Field label="Ajuste para" htmlFor="mv-dir" hint="Usado apenas em ajuste de contagem.">
                    <NativeSelect id="mv-dir" name="direction" defaultValue="out"><option value="out">Diminuir saldo</option><option value="in">Aumentar saldo</option></NativeSelect>
                  </Field>
                  {!!stages?.length && (
                    <Field label="Etapa" htmlFor="mv-stage" optional>
                      <NativeSelect id="mv-stage" name="stage_id" defaultValue=""><option value="">—</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect>
                    </Field>
                  )}
                  <Field label="Observação" htmlFor="mv-notes" optional><Input id="mv-notes" name="notes" maxLength={500} /></Field>
                </ActionForm>
              </CardContent>
            </Card>
          )}

          {write && (
            <Card>
              <CardHeader>
                <CardTitle>Estoque mínimo</CardTitle>
                <CardDescription>Receba um aviso quando o saldo ficar abaixo do mínimo. Deixe em branco para não avisar.</CardDescription>
              </CardHeader>
              <CardContent>
                <ActionForm action={setMaterialMinimumAction} submitLabel="Salvar mínimo" submitVariant="outline" className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <input type="hidden" name="project_id" value={id} />
                  <Field label="Material do alerta" htmlFor="min-mat">
                    <NativeSelect id="min-mat" name="material_id" required defaultValue="">
                      <option value="" disabled>Escolha</option>
                      {stock.map((s) => <option key={s.material_id} value={s.material_id!}>{s.name} ({s.unit})</option>)}
                    </NativeSelect>
                  </Field>
                  <Field label="Quantidade mínima" htmlFor="min-qty"><Input id="min-qty" name="min_quantity" inputMode="decimal" placeholder="Ex.: 10" /></Field>
                </ActionForm>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Últimas movimentações</CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y text-sm">
                {(moves ?? []).map((m) => {
                  const s = mat.get(m.material_id);
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                      <span className="flex-1">{s?.name ?? "Material"} · {KIND_LABEL[m.kind]}{m.stage_id && ` · ${stageName.get(m.stage_id) ?? ""}`}{m.notes && <span className="block text-xs text-muted-foreground">{m.notes}</span>}</span>
                      <span className={cn("tabular-nums", Number(m.quantity) < 0 ? "text-danger" : "text-primary")}>{Number(m.quantity) > 0 ? "+" : "−"}{formatQty(String(m.quantity).replace("-", ""))} {s?.unit}</span>
                      <span className="w-24 text-right text-xs text-muted-foreground">{formatDate(m.created_at)}</span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
