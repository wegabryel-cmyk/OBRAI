import { requirePlatformAdmin } from "@/domains/admin/guard";
import { upsertCouponAction } from "@/domains/admin/actions";
import { formatBRL } from "@/domains/money/money";
import { formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionForm } from "@/components/forms/action-form";

export const metadata = { title: "Cupons" };

export default async function AdminCoupons() {
  const { supabase } = await requirePlatformAdmin();
  const [{ data: coupons }, { data: plans }] = await Promise.all([
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("plans").select("code, name").gt("price_cents", 0).order("sort_order"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-semibold">Cupons</h1>
      <Card>
        <CardHeader><CardTitle>Criar ou atualizar cupom</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={upsertCouponAction} submitLabel="Salvar cupom" resetOnSuccess className="grid gap-3 sm:grid-cols-3">
            <Field label="Código" htmlFor="code"><Input id="code" name="code" required placeholder="LANCAMENTO" /></Field>
            <Field label="Tipo de desconto" htmlFor="kind"><NativeSelect id="kind" name="kind" defaultValue="percent"><option value="percent">Percentual (%)</option><option value="amount">Valor fixo (R$)</option></NativeSelect></Field>
            <Field label="Desconto" htmlFor="value"><Input id="value" name="value" required inputMode="decimal" placeholder="20" /></Field>
            <Field label="Descrição" htmlFor="description"><Input id="description" name="description" maxLength={200} /></Field>
            <Field label="Máximo de usos" htmlFor="max"><Input id="max" name="max" type="number" min={1} /></Field>
            <Field label="Válido até" htmlFor="valid_until"><Input id="valid_until" name="valid_until" type="date" /></Field>
            <fieldset className="space-y-1 sm:col-span-2">
              <legend className="text-sm font-medium">Planos aceitos (nenhum marcado = todos)</legend>
              <div className="flex flex-wrap gap-4">
                {(plans ?? []).map((p) => (
                  <label key={p.code} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="plans" value={p.code} className="size-5 accent-[var(--primary)]" />{p.name}</label>
                ))}
              </div>
            </fieldset>
            <Field label="Ativo" htmlFor="active"><NativeSelect id="active" name="active" defaultValue="true"><option value="true">Sim</option><option value="false">Não</option></NativeSelect></Field>
            <Field label="Justificativa" htmlFor="justification"><Input id="justification" name="justification" required minLength={5} /></Field>
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Cupons cadastrados</CardTitle></CardHeader>
        <CardContent>
          {!coupons?.length ? <p className="text-sm text-muted-foreground">Nenhum cupom.</p> : (
            <ul className="divide-y text-sm">
              {coupons.map((c) => (
                <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><strong>{c.code}</strong> · {c.percent_off ? `${c.percent_off}%` : formatBRL(Number(c.amount_off_cents))}{c.plan_codes?.length ? ` · ${c.plan_codes.join(", ")}` : ""}</span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    {c.redemptions}{c.max_redemptions ? `/${c.max_redemptions}` : ""} usos{c.valid_until ? ` · até ${formatDate(c.valid_until)}` : ""}
                    <Badge variant={c.active ? "default" : "outline"}>{c.active ? "Ativo" : "Inativo"}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
