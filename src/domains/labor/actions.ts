"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";

type Prev = ActionResult<unknown> | null;
const uuid = z.uuid();
const optMoney = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || (parseBRL(v) ?? -1) >= 0, "Valor inválido. Ex.: 250,00");

// ---------------------------------------------------------------- trabalhadores
const workerSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  trade: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(32).optional(),
  daily_rate: optMoney,
  pix_key: z.string().trim().max(120).optional(),
  document: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function createWorkerAction(_: Prev, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "labor.write")) return fail("Seu perfil não permite cadastrar trabalhadores.");
  const parsed = workerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("workers").insert({
    workspace_id: ctx.workspaceId,
    name: d.name,
    trade: d.trade || null,
    phone: d.phone || null,
    daily_rate_cents: d.daily_rate ? parseBRL(d.daily_rate) : null,
    pix_key: d.pix_key || null,
    document: d.document || null,
    notes: d.notes || null,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mao-de-obra");
  return ok(undefined, "Trabalhador cadastrado.");
}

export async function setWorkerArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "labor.write")) return fail("Sem permissão.");
  if (!uuid.safeParse(id).success) return fail("Trabalhador inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("workers").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", ctx.workspaceId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mao-de-obra");
  return ok(undefined, archived ? "Trabalhador arquivado. O histórico foi mantido." : "Trabalhador reativado.");
}

// ---------------------------------------------------------------- presença
const STATUSES = ["present", "half_day", "absent", "none"] as const;

/** Marca a presença de um dia (ou remove a marcação com status "none"). Diárias pagas não mudam. */
export async function setAttendanceAction(projectId: string, workerId: string, date: string, status: (typeof STATUSES)[number]): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "labor.write")) return fail("Seu perfil não permite registrar presença.");
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(workerId).success || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !STATUSES.includes(status)) {
    return fail("Dados inválidos.");
  }
  const supabase = await createClient();
  const { data: existing } = await supabase.from("worker_attendance").select("id, payment_entry_id").eq("project_id", projectId).eq("worker_id", workerId).eq("work_date", date).maybeSingle();
  if (existing?.payment_entry_id) return fail("Esta diária já foi paga e não pode ser alterada.");
  let error;
  if (status === "none") {
    if (existing) ({ error } = await supabase.from("worker_attendance").delete().eq("id", existing.id));
  } else if (existing) {
    ({ error } = await supabase.from("worker_attendance").update({ status }).eq("id", existing.id));
  } else {
    ({ error } = await supabase
      .from("worker_attendance")
      .insert({ workspace_id: ctx.workspaceId, project_id: projectId, worker_id: workerId, work_date: date, status, created_by: ctx.user.id }));
  }
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/obras/${projectId}/equipe`);
  return ok(undefined, "Presença atualizada.");
}

const paySchema = z.object({
  project_id: uuid,
  worker_id: uuid,
  attendance_ids: z.string().min(36),
  amount: z.string().trim().refine((v) => (parseBRL(v) ?? 0) > 0, "Valor inválido."),
  paid: z.enum(["yes", "no"]).default("yes"),
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.string().max(30).optional(),
  account_id: uuid.optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional(),
});

/** Paga diárias selecionadas: cria despesa de mão de obra e trava as diárias (não podem ser pagas de novo). */
export async function payAttendanceAction(_: Prev, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "labor.write") || !can(ctx.role, "finance.write")) return fail("Seu perfil não permite pagar diárias.");
  const parsed = paySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const ids = d.attendance_ids.split(",").filter((x) => uuid.safeParse(x).success);
  if (!ids.length) return fail("Selecione pelo menos uma diária.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_worker_attendance", {
    p_worker: d.worker_id,
    p_project: d.project_id,
    p_attendance_ids: ids,
    p_amount_cents: parseBRL(d.amount)!,
    p_paid: d.paid === "yes",
    p_paid_on: d.paid_on,
    p_method: d.method ?? "",
    p_account: (d.account_id || null) as string,
    p_notes: d.notes ?? "",
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/obras/${d.project_id}/equipe`);
  revalidatePath("/financeiro");
  revalidatePath("/inicio");
  return ok(undefined, d.paid === "yes" ? "Pagamento registrado no financeiro." : "Conta a pagar registrada no financeiro.");
}
