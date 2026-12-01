"use client";
import { useActionState } from "react";
import type { ActionResult } from "@/lib/action-result";
import { PROJECT_STATUSES, PROJECT_TYPES, UF } from "@/domains/projects/constants";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";

export type ProjectDefaults = Partial<Record<"name" | "type" | "status" | "description" | "notes" | "address_line" | "city" | "state" | "area_m2" | "start_date" | "expected_end_date" | "physical_progress_override", string>>;

export function ProjectForm({ action, defaults = {}, mode }: {
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  defaults?: ProjectDefaults;
  mode: "create" | "edit";
}) {
  const [state, formAction] = useActionState(action, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={formAction} className="max-w-2xl space-y-5" noValidate>
      {state && !state.ok && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Nome da obra" htmlFor="name" error={fe?.name?.[0]}>
        <Input id="name" name="name" defaultValue={defaults.name} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="type">
          <NativeSelect id="type" name="type" defaultValue={defaults.type ?? "residential_construction"}>
            {Object.entries(PROJECT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="status">
          <NativeSelect id="status" name="status" defaultValue={defaults.status ?? "planning"}>
            {Object.entries(PROJECT_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {mode === "create" && (
        <Field label="Orçamento disponível" htmlFor="budget" optional hint="Você pode detalhar por etapa depois.">
          <Input id="budget" name="budget" inputMode="decimal" placeholder="R$ 0,00" />
        </Field>
      )}
      <Field label="Endereço" htmlFor="address_line" optional>
        <Input id="address_line" name="address_line" defaultValue={defaults.address_line} />
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="Cidade" htmlFor="city" optional><Input id="city" name="city" defaultValue={defaults.city} /></Field>
        <Field label="UF" htmlFor="state" optional>
          <NativeSelect id="state" name="state" defaultValue={defaults.state ?? ""}>
            <option value="">—</option>
            {UF.map((u) => <option key={u} value={u}>{u}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Área (m²)" htmlFor="area_m2" optional error={fe?.area_m2?.[0]}>
          <Input id="area_m2" name="area_m2" inputMode="decimal" defaultValue={defaults.area_m2} />
        </Field>
        <Field label="Início" htmlFor="start_date" optional><Input id="start_date" name="start_date" type="date" defaultValue={defaults.start_date} /></Field>
        <Field label="Previsão de conclusão" htmlFor="expected_end_date" optional error={fe?.expected_end_date?.[0]}>
          <Input id="expected_end_date" name="expected_end_date" type="date" defaultValue={defaults.expected_end_date} />
        </Field>
      </div>
      {mode === "edit" && (
        <Field label="Avanço físico manual (%)" htmlFor="physical_progress_override" optional error={fe?.physical_progress_override?.[0]}
          hint="Deixe vazio para calcular automaticamente pelo avanço das etapas.">
          <Input id="physical_progress_override" name="physical_progress_override" inputMode="numeric" defaultValue={defaults.physical_progress_override} className="w-32" />
        </Field>
      )}
      <Field label="Descrição" htmlFor="description" optional><Textarea id="description" name="description" defaultValue={defaults.description} /></Field>
      <Field label="Observações" htmlFor="notes" optional><Textarea id="notes" name="notes" defaultValue={defaults.notes} /></Field>
      {mode === "create" && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="default_stages" defaultChecked className="size-5 accent-[var(--primary)]" />
          Criar as etapas padrão (fundação, estrutura, alvenaria…)
        </label>
      )}
      <SubmitButton size="lg" pendingText="Salvando…">{mode === "create" ? "Cadastrar obra" : "Salvar alterações"}</SubmitButton>
    </form>
  );
}
