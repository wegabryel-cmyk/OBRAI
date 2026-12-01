import { requirePlatformAdmin } from "@/domains/admin/guard";
import { updatePlanAction } from "@/domains/admin/actions";
import { centsToInput } from "@/domains/money/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";

export const metadata = { title: "Planos" };
type Limits = { max_active_projects: number; max_members: number; storage_mb: number; ai_monthly_credits: number };

export default async function AdminPlans() {
  const { supabase } = await requirePlatformAdmin();
  const { data: plans } = await supabase.from("plans").select("*").order("sort_order");
  return (
    <>
      <h1 className="text-2xl font-semibold">Planos, preços e limites</h1>
      <p className="text-sm text-muted-foreground">Mudanças valem imediatamente para limites. Assinaturas já criadas no gateway mantêm o valor contratado até serem renovadas/alteradas. Toda alteração exige justificativa e vai para a auditoria.</p>
      {(plans ?? []).map((p) => {
        const l = p.limits as unknown as Limits;
        return (
          <Card key={p.code}>
            <CardHeader><CardTitle>{p.name} <span className="text-sm font-normal text-muted-foreground">({p.code})</span></CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={updatePlanAction} submitLabel="Salvar plano" className="grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="code" value={p.code} />
                <Field label="Preço (R$)" htmlFor={`price-${p.code}`}><Input id={`price-${p.code}`} name="price" defaultValue={centsToInput(p.price_cents)} inputMode="decimal" /></Field>
                <Field label="Obras ativas" htmlFor={`proj-${p.code}`}><Input id={`proj-${p.code}`} name="max_active_projects" type="number" defaultValue={l.max_active_projects} /></Field>
                <Field label="Pessoas" htmlFor={`mem-${p.code}`}><Input id={`mem-${p.code}`} name="max_members" type="number" defaultValue={l.max_members} /></Field>
                <Field label="Armazenamento (MB)" htmlFor={`st-${p.code}`}><Input id={`st-${p.code}`} name="storage_mb" type="number" defaultValue={l.storage_mb} /></Field>
                <Field label="Créditos de IA/mês" htmlFor={`ai-${p.code}`}><Input id={`ai-${p.code}`} name="ai_monthly_credits" type="number" defaultValue={l.ai_monthly_credits} /></Field>
                <Field label="Dias de teste" htmlFor={`tr-${p.code}`}><Input id={`tr-${p.code}`} name="trial_days" type="number" min={0} max={60} defaultValue={p.trial_days} /></Field>
                <Field label="Disponível" htmlFor={`ac-${p.code}`}>
                  <NativeSelect id={`ac-${p.code}`} name="is_active" defaultValue={String(p.is_active)}><option value="true">Sim</option><option value="false">Não</option></NativeSelect>
                </Field>
                <Field label="Justificativa" htmlFor={`j-${p.code}`}><Input id={`j-${p.code}`} name="justification" required minLength={5} /></Field>
              </ActionForm>
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
