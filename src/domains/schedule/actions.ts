"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { PRIORITY } from "@/domains/purchases/quantity";
import { TASK_STATUS, type TaskStatus } from "./timeline";

type Prev = ActionResult<unknown> | null;
const uuid = z.uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(""));
const refresh = (projectId: string) => {
  revalidatePath(`/obras/${projectId}/cronograma`);
  revalidatePath(`/obras/${projectId}`);
};

const taskSchema = z
  .object({
    project_id: uuid,
    name: z.string().trim().min(2, "Informe o nome da tarefa.").max(160),
    stage_id: uuid.optional().or(z.literal("")),
    assignee_name: z.string().trim().max(120).optional(),
    start_date: date,
    due_date: date,
    priority: z.enum(Object.keys(PRIORITY) as [keyof typeof PRIORITY, ...(keyof typeof PRIORITY)[]]).default("normal"),
    is_milestone: z.literal("on").optional(),
    depends_on: uuid.optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((d) => !d.start_date || !d.due_date || d.due_date >= d.start_date, { message: "O prazo deve ser depois do início.", path: ["due_date"] });

export async function createTaskAction(_: Prev, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "schedule.write")) return fail("Seu perfil não permite editar o cronograma.");
  const parsed = taskSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_tasks")
    .insert({
      workspace_id: ctx.workspaceId,
      project_id: d.project_id,
      name: d.name,
      stage_id: d.stage_id || null,
      assignee_name: d.assignee_name || null,
      start_date: d.start_date || null,
      due_date: d.due_date || null,
      priority: d.priority,
      is_milestone: d.is_milestone === "on",
      notes: d.notes || null,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) return fail(friendlyDbError(error));
  if (d.depends_on) {
    const { error: de } = await supabase
      .from("task_dependencies")
      .insert({ workspace_id: ctx.workspaceId, project_id: d.project_id, task_id: data.id, depends_on_id: d.depends_on });
    if (de) return fail(`Tarefa criada, mas a dependência não foi salva: ${friendlyDbError(de)}`);
  }
  refresh(d.project_id);
  return ok(undefined, "Tarefa criada.");
}

const updateSchema = z.object({
  project_id: uuid,
  task_id: uuid,
  status: z.enum(Object.keys(TASK_STATUS) as [TaskStatus, ...TaskStatus[]]),
  progress: z.coerce.number().int().min(0).max(100),
  start_date: date,
  due_date: date,
});

export async function updateTaskAction(_: Prev, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "schedule.write")) return fail("Seu perfil não permite editar o cronograma.");
  const parsed = updateSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  if (d.start_date && d.due_date && d.due_date < d.start_date) return fail("O prazo deve ser depois do início.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_tasks")
    .update({ status: d.status, progress: d.status === "done" ? 100 : d.progress, start_date: d.start_date || null, due_date: d.due_date || null })
    .eq("id", d.task_id)
    .eq("project_id", d.project_id)
    .select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  refresh(d.project_id);
  return ok(undefined, "Tarefa atualizada.");
}

export async function setTaskStatusAction(projectId: string, taskId: string, status: TaskStatus): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "schedule.write")) return fail("Sem permissão.");
  if (!uuid.safeParse(taskId).success || !(status in TASK_STATUS)) return fail("Dados inválidos.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("project_tasks").update({ status }).eq("id", taskId).eq("project_id", projectId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  refresh(projectId);
  return ok(undefined, `Tarefa: ${TASK_STATUS[status]}.`);
}

export async function resetBaselineAction(_: Prev, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Somente proprietário, administrador ou sócio podem redefinir o cronograma original.");
  const projectId = String(form.get("project_id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!uuid.safeParse(projectId).success) return fail("Obra inválida.");
  if (reason.length < 3) return fail("Explique o motivo da nova linha de base.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_schedule_baseline", { p_project: projectId, p_reason: reason });
  if (error) return fail(friendlyDbError(error));
  refresh(projectId);
  return ok(undefined, "Cronograma original atualizado. O motivo ficou registrado no histórico.");
}
