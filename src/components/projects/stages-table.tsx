"use client";
import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { addStageAction, updateStageProgressAction } from "@/domains/projects/actions";
import { formatBRL } from "@/domains/money/money";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";

type Stage = { id: string; name: string; planned_cents: number; committed_cents: number; paid_cents: number; physical_progress: number };

export function StagesTable({ projectId, stages, canEditProgress, canAddStage }: { projectId: string; stages: Stage[]; canEditProgress: boolean; canAddStage: boolean }) {
  const [, formAction] = useActionState(async (prev: unknown, form: FormData) => {
    const r = await addStageAction(null, form);
    if (r.ok) toast.success(r.message ?? "Etapa adicionada.");
    else toast.error(r.error);
    return r;
  }, null);
  return (
    <div className="space-y-4">
      {stages.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma etapa cadastrada.</p>}
      <ul className="divide-y">
        {stages.map((s) => <StageRow key={s.id} stage={s} canEdit={canEditProgress} />)}
      </ul>
      {canAddStage && (
        <form action={formAction} className="flex gap-2">
          <input type="hidden" name="project_id" value={projectId} />
          <Input name="name" placeholder="Nova etapa" aria-label="Nome da nova etapa" className="max-w-xs" required minLength={2} />
          <SubmitButton variant="soft"><Plus /> Adicionar</SubmitButton>
        </form>
      )}
    </div>
  );
}

function StageRow({ stage, canEdit }: { stage: Stage; canEdit: boolean }) {
  const [value, setValue] = useState(stage.physical_progress);
  const [pending, start] = useTransition();
  const overBudget = stage.planned_cents > 0 && stage.committed_cents > stage.planned_cents;
  function save(v: number) {
    if (v === stage.physical_progress) return;
    start(async () => {
      const r = await updateStageProgressAction(stage.id, v);
      if (!r.ok) {
        toast.error(r.error);
        setValue(stage.physical_progress);
      }
    });
  }
  return (
    <li className="grid gap-2 py-3 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-center sm:gap-4">
      <div className="min-w-0">
        <p className="truncate font-medium">{stage.name}</p>
        <p className="text-xs text-muted-foreground">
          Planejado {formatBRL(stage.planned_cents)} · <span className={overBudget ? "font-medium text-danger" : ""}>Comprometido {formatBRL(stage.committed_cents)}</span>
        </p>
      </div>
      <div className="text-xs text-muted-foreground sm:text-sm">
        Pago <span className="font-medium text-foreground tabular-nums">{formatBRL(stage.paid_cents)}</span>
        {stage.planned_cents > 0 && <> · Saldo <span className="tabular-nums">{formatBRL(stage.planned_cents - stage.committed_cents)}</span></>}
      </div>
      <div className="flex items-center gap-3">
        {canEdit ? (
          <input type="range" min={0} max={100} step={5} value={value} disabled={pending} aria-label={`Avanço físico de ${stage.name}`}
            onChange={(e) => setValue(Number(e.target.value))} onPointerUp={() => save(value)} onKeyUp={() => save(value)} onBlur={() => save(value)}
            className="w-full accent-[var(--primary)]" />
        ) : (
          <Progress value={value} label={`Avanço físico de ${stage.name}`} />
        )}
        <span className="w-10 text-right text-sm tabular-nums">{value}%</span>
      </div>
    </li>
  );
}
