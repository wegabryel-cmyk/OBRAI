"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { DEFAULT_STAGES } from "./constants";
import { budgetRevisionSchema, newStageSchema, projectFormSchema, stageProgressSchema, toProjectRow } from "./schemas";

export async function createProjectAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.create")) return fail("Seu perfil não permite cadastrar obras.");
  const parsed = projectFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const budget = parseBRL(String(form.get("budget") ?? "")) ?? 0;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({ ...toProjectRow(parsed.data), workspace_id: ctx.workspaceId, budget_cents: Math.max(budget, 0), created_by: ctx.user.id })
    .select("id")
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  if (form.get("default_stages") === "on") {
    await supabase.from("project_stages").insert(
      DEFAULT_STAGES.map((name, i) => ({ workspace_id: ctx.workspaceId, project_id: data.id, name, position: i + 1 })),
    );
  }
  revalidatePath("/obras");
  revalidatePath("/inicio");
  redirect(`/obras/${data.id}`);
}

export async function updateProjectAction(projectId: string, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.update")) return fail("Seu perfil não permite editar obras.");
  if (!z.uuid().safeParse(projectId).success) return fail("Obra inválida.");
  const parsed = projectFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const row = toProjectRow(parsed.data);
  const { data, error } = await supabase
    .from("projects")
    .update({ ...row, archived_at: row.status === "archived" ? new Date().toISOString() : null })
    .eq("id", projectId)
    .eq("workspace_id", ctx.workspaceId)
    .select("id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/obras/${projectId}`);
  revalidatePath("/obras");
  revalidatePath("/inicio");
  redirect(`/obras/${projectId}`);
}

export async function reviseBudgetAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "budget.revise")) return fail("Seu perfil não permite alterar o orçamento.");
  const stageIds = form.getAll("stage_id").map(String);
  const planned = form.getAll("stage_planned").map(String);
  const parsed = budgetRevisionSchema.safeParse({
    project_id: form.get("project_id"),
    budget: form.get("budget"),
    contingency: form.get("contingency"),
    reason: form.get("reason"),
    stages: stageIds.map((id, i) => ({ stage_id: id, planned: planned[i] ?? "" })),
  });
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const stages = parsed.data.stages.map((s) => ({ stage_id: s.stage_id, planned_cents: s.planned ? parseBRL(s.planned) : 0 }));
  if (stages.some((s) => s.planned_cents === null || s.planned_cents < 0)) return fail("Há valores de etapa inválidos.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("revise_budget", {
    p_project: parsed.data.project_id,
    p_budget_cents: parseBRL(parsed.data.budget)!,
    p_contingency_cents: parsed.data.contingency ? parseBRL(parsed.data.contingency)! : 0,
    p_stages: stages,
    p_reason: parsed.data.reason,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/obras/${parsed.data.project_id}`);
  revalidatePath("/inicio");
  return ok(undefined, `Orçamento salvo (versão ${data}).`);
}

export async function updateStageProgressAction(stageId: string, progress: number): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "progress.update")) return fail("Seu perfil não permite atualizar o avanço.");
  const parsed = stageProgressSchema.safeParse({ stage_id: stageId, progress });
  if (!parsed.success) return fail("Valor inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_stages")
    .update({ physical_progress: parsed.data.progress })
    .eq("id", parsed.data.stage_id)
    .eq("workspace_id", ctx.workspaceId)
    .select("project_id");
  if (error || !data?.length) return fail(friendlyDbError(error ?? { message: "forbidden" }));
  revalidatePath(`/obras/${data[0]!.project_id}`);
  revalidatePath("/inicio");
  return ok(undefined);
}

export async function addStageAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "project.update")) return fail("Sem permissão.");
  const parsed = newStageSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Informe o nome da etapa.");
  const supabase = await createClient();
  const { count } = await supabase.from("project_stages").select("id", { count: "exact", head: true }).eq("project_id", parsed.data.project_id);
  const { error } = await supabase.from("project_stages").insert({
    workspace_id: ctx.workspaceId,
    project_id: parsed.data.project_id,
    name: parsed.data.name,
    position: (count ?? 0) + 1,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/obras/${parsed.data.project_id}`);
  return ok(undefined, "Etapa adicionada.");
}
