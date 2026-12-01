"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { entryFormSchema, type EntryFormInput } from "@/domains/finance/schemas";
import { createEntryAction } from "@/domains/finance/actions";
import { ENTRY_KINDS, PAYMENT_METHODS } from "@/domains/finance/constants";
import { formatBRL, parseBRL, splitInstallments } from "@/domains/money/money";
import { formatDate } from "@/lib/format";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/forms/form-message";
import { cn } from "@/lib/utils";

type Opt = { id: string; name: string };
type Dup = { id: string; description: string; amount_cents: number; competence_date: string };

export function EntryForm({ kind, projectId, today, projects, categories, stages, accounts }: {
  kind: "expense" | "contribution" | "income" | "refund"; projectId: string; today: string;
  projects: Opt[]; categories: Opt[]; stages: (Opt & { project_id: string })[]; accounts: Opt[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<Dup[] | null>(null);
  const idempotencyKey = useMemo(() => `web:${crypto.randomUUID()}`, []);
  const form = useForm<EntryFormInput>({
    resolver: zodResolver(entryFormSchema),
    defaultValues: {
      kind, description: "", amount: "", project_id: projectId, category_id: "", stage_id: "", supplier_name: "",
      account_id: accounts[0]?.id ?? "", competence_date: today, due_date: "", paid: kind === "expense" ? "yes" : "yes",
      paid_on: today, payment_method: "pix", installments: 1, notes: "", idempotency_key: idempotencyKey,
    },
  });
  const { register, formState: { errors }, control, setValue } = form;
  const v = useWatch({ control });
  const projectStages = stages.filter((s) => s.project_id === v.project_id);
  const cents = parseBRL(v.amount ?? "");
  const n = Number(v.installments) || 1;
  const parts = cents && n > 1 ? splitInstallments(cents, n) : null;

  function submit(data: EntryFormInput, confirmDuplicate = false) {
    setServerError(null);
    start(async () => {
      const r = await createEntryAction(data, { confirmDuplicate });
      if (!r.ok) {
        setServerError(r.error);
        return;
      }
      if ("duplicates" in r.data) {
        setDuplicates(r.data.duplicates);
        return;
      }
      toast.success(r.message ?? "Registrado.");
      router.push(v.project_id ? `/financeiro?obra=${v.project_id}` : "/financeiro");
      router.refresh();
    });
  }

  return (
    <form onSubmit={form.handleSubmit((d) => submit(d))} className="max-w-2xl space-y-5" noValidate>
      {serverError && <FormMessage tone="error">{serverError}</FormMessage>}

      <div role="radiogroup" aria-label="Tipo de lançamento" className="flex flex-wrap gap-2">
        {(["expense", "contribution", "income", "refund"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={v.kind === k} onClick={() => setValue("kind", k)}
            className={cn("rounded-full border px-3 py-1.5 text-sm", v.kind === k ? "border-primary bg-primary-soft font-medium text-primary-soft-foreground" : "hover:bg-surface-muted")}>
            {ENTRY_KINDS[k]}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <Field label="Descrição" htmlFor="description" error={errors.description?.message}>
          <Input id="description" placeholder={v.kind === "expense" ? "Ex.: 20 sacos de cimento" : "Ex.: Transferência da poupança"} {...register("description")} aria-invalid={!!errors.description} />
        </Field>
        <Field label="Valor total" htmlFor="amount" error={errors.amount?.message}>
          <Input id="amount" inputMode="decimal" placeholder="R$ 0,00" className="text-lg font-semibold" {...register("amount")} aria-invalid={!!errors.amount} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Obra" htmlFor="project_id" error={errors.project_id?.message} optional={v.kind !== "expense"}>
          <NativeSelect id="project_id" {...register("project_id")} onChange={(e) => { setValue("project_id", e.target.value); setValue("stage_id", ""); }}>
            <option value="">{v.kind === "expense" ? "Escolha a obra" : "Sem obra específica"}</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </Field>
        {v.kind === "expense" && (
          <Field label="Categoria" htmlFor="category_id" optional>
            <NativeSelect id="category_id" {...register("category_id")}>
              <option value="">Sem categoria</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        )}
      </div>

      {v.kind === "expense" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Etapa" htmlFor="stage_id" optional>
            <NativeSelect id="stage_id" {...register("stage_id")} disabled={!projectStages.length}>
              <option value="">Sem etapa</option>
              {projectStages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Fornecedor ou pessoa" htmlFor="supplier_name" optional>
            <Input id="supplier_name" placeholder="Ex.: Casa do Construtor" {...register("supplier_name")} />
          </Field>
        </div>
      )}

      <Field label="Data" htmlFor="competence_date" hint="Quando a compra/serviço aconteceu.">
        <Input id="competence_date" type="date" className="w-48" {...register("competence_date")} />
      </Field>

      <fieldset className="space-y-3 rounded-lg border bg-surface p-4">
        <legend className="px-1 text-sm font-medium">{v.kind === "expense" ? "Pagamento" : "Recebimento"}</legend>
        <div role="radiogroup" className="flex gap-2">
          {(["yes", "no"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={v.paid === k} onClick={() => setValue("paid", k)}
              className={cn("flex-1 rounded-md border px-3 py-2 text-sm", v.paid === k ? "border-primary bg-primary-soft font-medium text-primary-soft-foreground" : "hover:bg-surface-muted")}>
              {k === "yes" ? (v.kind === "expense" ? "Já paguei" : "Já recebi") : (v.kind === "expense" ? "Vou pagar depois" : "Vou receber")}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {v.paid === "no" && (
            <Field label={n > 1 ? "1º vencimento" : "Vencimento"} htmlFor="due_date" error={errors.due_date?.message}>
              <Input id="due_date" type="date" {...register("due_date")} />
            </Field>
          )}
          {v.paid === "yes" && (
            <Field label={v.kind === "expense" ? "Pago em" : "Recebido em"} htmlFor="paid_on"><Input id="paid_on" type="date" {...register("paid_on")} /></Field>
          )}
          <Field label="Forma" htmlFor="payment_method" optional>
            <NativeSelect id="payment_method" {...register("payment_method")}>
              <option value="">—</option>
              {Object.entries(PAYMENT_METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Conta" htmlFor="account_id" optional>
            <NativeSelect id="account_id" {...register("account_id")}>
              <option value="">—</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        {v.kind === "expense" && (
          <Field label="Parcelas" htmlFor="installments" hint={v.paid === "yes" && n > 1 ? "Somente a 1ª parcela será marcada como paga." : undefined}>
            <NativeSelect id="installments" className="w-32" {...register("installments")}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((i) => <option key={i} value={i}>{i === 1 ? "À vista" : `${i}x`}</option>)}
            </NativeSelect>
          </Field>
        )}
        {parts && (
          <p className="text-sm text-muted-foreground">{n} parcelas: {parts[0] !== parts[1] ? `1ª de ${formatBRL(parts[0]!)} e ${n - 1} de ${formatBRL(parts[1]!)}` : `${n} de ${formatBRL(parts[0]!)}`} (total {formatBRL(cents!)})</p>
        )}
      </fieldset>

      <Field label="Observações" htmlFor="notes" optional><Textarea id="notes" {...register("notes")} /></Field>

      {duplicates && (
        <div className="space-y-3 rounded-lg border border-accent bg-accent-soft p-4 text-sm text-accent-foreground" role="alert">
          <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4" aria-hidden /> Parece que este gasto já foi registrado:</p>
          <ul className="list-disc pl-5">
            {duplicates.map((d) => <li key={d.id}>{d.description} · {formatBRL(d.amount_cents)} · {formatDate(d.competence_date)}</li>)}
          </ul>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setDuplicates(null)}>Revisar</Button>
            <Button type="button" size="sm" disabled={pending} onClick={form.handleSubmit((d) => submit(d, true))}>Registrar mesmo assim</Button>
          </div>
        </div>
      )}

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />} {pending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}
