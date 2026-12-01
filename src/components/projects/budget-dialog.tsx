"use client";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Calculator } from "lucide-react";
import { reviseBudgetAction } from "@/domains/projects/actions";
import { centsToInput } from "@/domains/money/money";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export function BudgetDialog({ projectId, budgetCents, contingencyCents, stages }: {
  projectId: string; budgetCents: number; contingencyCents: number; stages: { id: string; name: string; planned_cents: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(reviseBudgetAction, null);
  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Orçamento salvo.");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fecha o diálogo após sucesso do servidor
      setOpen(false);
    }
  }, [state]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Calculator /> Revisar orçamento</Button></DialogTrigger>
      <DialogContent title="Revisar orçamento" description="Cada revisão fica registrada no histórico. Nada é alterado automaticamente.">
        <form action={action} className="space-y-4">
          {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
          <input type="hidden" name="project_id" value={projectId} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Orçamento total" htmlFor="budget"><Input id="budget" name="budget" inputMode="decimal" defaultValue={centsToInput(budgetCents)} /></Field>
            <Field label="Reserva p/ imprevistos" htmlFor="contingency" optional><Input id="contingency" name="contingency" inputMode="decimal" defaultValue={centsToInput(contingencyCents)} /></Field>
          </div>
          {stages.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Valor planejado por etapa</legend>
              {stages.map((s) => (
                <div key={s.id} className="grid grid-cols-[1fr_9rem] items-center gap-3">
                  <label htmlFor={`st-${s.id}`} className="truncate text-sm">{s.name}</label>
                  <input type="hidden" name="stage_id" value={s.id} />
                  <Input id={`st-${s.id}`} name="stage_planned" inputMode="decimal" defaultValue={centsToInput(s.planned_cents)} className="h-9" />
                </div>
              ))}
            </fieldset>
          )}
          <Field label="Motivo da revisão" htmlFor="reason" hint="Ex.: orçamento inicial, aumento do preço do aço">
            <Input id="reason" name="reason" required />
          </Field>
          <SubmitButton className="w-full" pendingText="Salvando…">Salvar revisão</SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
