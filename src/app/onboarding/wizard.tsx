"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Building2, Check, Hammer, Home, Loader2, MessageCircle, Plus, Receipt, Store, Users, X } from "lucide-react";
import { toast } from "sonner";
import { onboardingSchema, type OnboardingInput } from "@/domains/onboarding/schema";
import { completeOnboardingAction } from "@/domains/onboarding/actions";
import { DEFAULT_STAGES, PROJECT_SITUATIONS, PROJECT_TYPES, UF } from "@/domains/projects/constants";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { FormMessage } from "@/components/forms/form-message";
import { cn } from "@/lib/utils";

const STEPS = ["Seu perfil", "Tipo de obra", "Situação atual", "Dados da obra", "Configuração"] as const;
const STEP_FIELDS: (keyof OnboardingInput)[][] = [
  ["full_name", "phone", "city", "state"],
  ["project_type"],
  ["situation"],
  ["project_name", "address_line", "area_m2", "budget", "start_date", "expected_end_date"],
  ["stage_mode", "custom_stages"],
];

const TYPE_ICONS = {
  residential_construction: Home,
  residential_renovation: Hammer,
  commercial_construction: Building2,
  commercial_renovation: Store,
  build_to_sell: Building2,
  build_to_rent: Home,
  other: Plus,
} as const;

export function OnboardingWizard({ defaults }: { defaults: { full_name: string; phone: string; city: string; state: string } }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [newStage, setNewStage] = useState("");

  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    mode: "onTouched",
    defaultValues: {
      full_name: defaults.full_name,
      phone: defaults.phone,
      city: defaults.city,
      state: (defaults.state as OnboardingInput["state"]) || "",
      project_type: undefined,
      situation: undefined,
      project_name: "",
      stage_mode: "default",
      custom_stages: [],
      accept_whatsapp: false,
      next_step: "first_expense",
    },
  });
  const { register, formState: { errors }, setValue, trigger, control } = form;
  const values = useWatch({ control });

  async function next() {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function submit(data: OnboardingInput) {
    setServerError(null);
    startTransition(async () => {
      const res = await completeOnboardingAction(data);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Tudo pronto! Sua obra foi criada.");
      router.replace(res.data.redirectTo);
      router.refresh();
    });
  }

  const customStages = values.custom_stages ?? [];

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-6" noValidate>
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Etapa {step + 1} de {STEPS.length}</span>
          <span>{STEPS[step]}</span>
        </div>
        <Progress value={((step + 1) / STEPS.length) * 100} label="Progresso do cadastro" />
      </div>

      {serverError && <FormMessage tone="error">{serverError}</FormMessage>}

      {step === 0 && (
        <section className="space-y-5" aria-labelledby="s0">
          <Heading id="s0" title="Vamos começar por você" subtitle="Leva menos de 2 minutos. Só o nome é obrigatório." />
          <Field label="Seu nome" htmlFor="full_name" error={errors.full_name?.message}>
            <Input id="full_name" autoComplete="name" {...register("full_name")} aria-invalid={!!errors.full_name} />
          </Field>
          <Field label="Telefone (WhatsApp)" htmlFor="phone" optional error={errors.phone?.message}>
            <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(92) 99999-0000" {...register("phone")} />
          </Field>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field label="Cidade" htmlFor="city" optional>
              <Input id="city" autoComplete="address-level2" {...register("city")} />
            </Field>
            <Field label="Estado" htmlFor="state" optional>
              <NativeSelect id="state" {...register("state")}>
                <option value="">UF</option>
                {UF.map((u) => <option key={u} value={u}>{u}</option>)}
              </NativeSelect>
            </Field>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-5" aria-labelledby="s1">
          <Heading id="s1" title="Que tipo de obra você está fazendo?" />
          <div role="radiogroup" aria-label="Tipo de obra" className="grid gap-2 sm:grid-cols-2">
            {Object.entries(PROJECT_TYPES).map(([k, label]) => {
              const Icon = TYPE_ICONS[k as keyof typeof TYPE_ICONS];
              return (
                <Choice key={k} selected={values.project_type === k} onSelect={() => setValue("project_type", k as OnboardingInput["project_type"], { shouldValidate: true })}>
                  <Icon className="size-5 text-primary" aria-hidden /> {label}
                </Choice>
              );
            })}
          </div>
          {errors.project_type && <p className="text-sm text-danger" role="alert">Escolha uma opção.</p>}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5" aria-labelledby="s2">
          <Heading id="s2" title="Em que momento a obra está?" />
          <div role="radiogroup" aria-label="Situação atual" className="grid gap-2">
            {Object.entries(PROJECT_SITUATIONS).map(([k, label]) => (
              <Choice key={k} selected={values.situation === k} onSelect={() => setValue("situation", k as OnboardingInput["situation"], { shouldValidate: true })}>
                {label}
              </Choice>
            ))}
          </div>
          {errors.situation && <p className="text-sm text-danger" role="alert">Escolha uma opção.</p>}
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5" aria-labelledby="s3">
          <Heading id="s3" title="Conte um pouco sobre a obra" subtitle="Só o nome é obrigatório. Você pode completar depois." />
          <Field label="Nome da obra" htmlFor="project_name" hint="Ex.: Casa da Ponta Negra, Reforma do apê" error={errors.project_name?.message}>
            <Input id="project_name" {...register("project_name")} aria-invalid={!!errors.project_name} />
          </Field>
          <Field label="Endereço" htmlFor="address_line" optional>
            <Input id="address_line" autoComplete="street-address" {...register("address_line")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Área (m²)" htmlFor="area_m2" optional error={errors.area_m2?.message}>
              <Input id="area_m2" inputMode="decimal" placeholder="120" {...register("area_m2")} />
            </Field>
            <Field label="Orçamento disponível" htmlFor="budget" optional error={errors.budget?.message}>
              <Input id="budget" inputMode="decimal" placeholder="R$ 250.000,00" {...register("budget")} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Início" htmlFor="start_date" optional>
              <Input id="start_date" type="date" {...register("start_date")} />
            </Field>
            <Field label="Previsão de conclusão" htmlFor="expected_end_date" optional error={errors.expected_end_date?.message}>
              <Input id="expected_end_date" type="date" {...register("expected_end_date")} />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">A foto de capa pode ser adicionada depois, na página da obra.</p>
        </section>
      )}

      {step === 4 && (
        <section className="space-y-6" aria-labelledby="s4">
          <Heading id="s4" title="Como quer organizar as etapas?" subtitle="Etapas ajudam a ver para onde vai o dinheiro." />
          <div role="radiogroup" aria-label="Etapas da obra" className="grid gap-2">
            <Choice selected={values.stage_mode === "default"} onSelect={() => setValue("stage_mode", "default")}>
              <div>
                <p className="font-medium">Usar etapas prontas (recomendado)</p>
                <p className="text-sm text-muted-foreground">{DEFAULT_STAGES.slice(0, 5).join(", ")} e mais {DEFAULT_STAGES.length - 5}.</p>
              </div>
            </Choice>
            <Choice selected={values.stage_mode === "custom"} onSelect={() => setValue("stage_mode", "custom")}>
              <div>
                <p className="font-medium">Criar minhas próprias etapas</p>
                <p className="text-sm text-muted-foreground">Bom para reformas pequenas.</p>
              </div>
            </Choice>
            <Choice selected={values.stage_mode === "none"} onSelect={() => setValue("stage_mode", "none")}>
              <p className="font-medium">Decidir depois</p>
            </Choice>
          </div>

          {values.stage_mode === "custom" && (
            <div className="space-y-2 rounded-lg border bg-surface p-4">
              <div className="flex gap-2">
                <Input aria-label="Nome da etapa" placeholder="Ex.: Demolição" value={newStage} onChange={(e) => setNewStage(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStage(); } }} />
                <Button type="button" variant="soft" onClick={addStage}><Plus /> Adicionar</Button>
              </div>
              <ul className="flex flex-wrap gap-2">
                {customStages.map((s, i) => (
                  <li key={`${s}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-sm text-primary-soft-foreground">
                    {s}
                    <button type="button" aria-label={`Remover ${s}`} onClick={() => setValue("custom_stages", customStages.filter((_, j) => j !== i) as string[])}>
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium">O que você quer fazer primeiro?</p>
            <div role="radiogroup" aria-label="Próximo passo" className="grid gap-2">
              <Choice selected={values.next_step === "first_expense"} onSelect={() => setValue("next_step", "first_expense")}>
                <Receipt className="size-5 text-primary" aria-hidden /> Registrar meu primeiro gasto
              </Choice>
              <Choice selected={values.next_step === "invite"} onSelect={() => setValue("next_step", "invite")}>
                <Users className="size-5 text-primary" aria-hidden /> Convidar familiares ou sócios
              </Choice>
              <Choice selected={values.next_step === "dashboard"} onSelect={() => setValue("next_step", "dashboard")}>
                <Home className="size-5 text-primary" aria-hidden /> Ir para o painel
              </Choice>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border bg-surface p-4 text-sm">
            <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" {...register("accept_whatsapp")} />
            <span>
              <span className="flex items-center gap-1 font-medium"><MessageCircle className="size-4 text-primary" aria-hidden /> Quero usar o assistente pelo WhatsApp</span>
              <span className="text-muted-foreground">Autorizo receber mensagens da Obraí no WhatsApp. A conexão do número será feita quando o assistente for liberado para sua conta. Você pode cancelar quando quiser.</span>
            </span>
          </label>
        </section>
      )}

      <div className="sticky bottom-0 -mx-5 flex gap-3 border-t bg-background/95 px-5 py-4 backdrop-blur pb-safe">
        {step > 0 && (
          <Button type="button" variant="outline" size="lg" onClick={() => setStep((s) => s - 1)} disabled={pending}>
            <ArrowLeft /> Voltar
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button key="next" type="button" size="lg" className="flex-1" onClick={next}>
            Continuar <ArrowRight />
          </Button>
        ) : (
          <Button key="submit" type="submit" size="lg" className="flex-1" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} {pending ? "Criando sua obra…" : "Concluir"}
          </Button>
        )}
      </div>
    </form>
  );

  function addStage() {
    const v = newStage.trim();
    if (!v) return;
    setValue("custom_stages", [...customStages, v.slice(0, 80)] as string[]);
    setNewStage("");
  }
}

function Heading({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div className="space-y-1">
      <h1 id={id} className="text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function Choice({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect}
      className={cn("flex min-h-14 w-full items-center gap-3 rounded-lg border bg-surface px-4 py-3 text-left transition-colors",
        selected ? "border-primary bg-primary-soft ring-1 ring-primary" : "hover:border-input hover:bg-surface-muted")}>
      <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-primary bg-primary text-white" : "border-input")}>
        {selected && <Check className="size-3" aria-hidden />}
      </span>
      <span className="flex flex-1 items-center gap-2">{children}</span>
    </button>
  );
}
