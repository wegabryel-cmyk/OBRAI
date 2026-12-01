"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { setTaskStatusAction } from "@/domains/schedule/actions";
import { TASK_STATUS, type TaskStatus } from "@/domains/schedule/timeline";
import { NativeSelect } from "@/components/ui/input";

export function TaskStatusSelect({ projectId, taskId, taskName, status, disabled }: { projectId: string; taskId: string; taskName: string; status: TaskStatus; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <NativeSelect aria-label={`Situação de ${taskName}`} className="h-10 w-40" defaultValue={status} disabled={disabled || pending}
      onChange={(e) => start(async () => { const r = await setTaskStatusAction(projectId, taskId, e.target.value as TaskStatus); if (r.ok) toast.success(r.message ?? "Atualizado."); else toast.error(r.error); })}>
      {Object.entries(TASK_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </NativeSelect>
  );
}
