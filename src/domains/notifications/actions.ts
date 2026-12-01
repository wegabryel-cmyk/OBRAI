"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { BRAZIL_TIMEZONES, NOTIFICATION_TYPES, REPEAT_OPTIONS, type NotificationType } from "./constants";

const uuid = z.uuid();

export async function markNotificationReadAction(id: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!uuid.safeParse(id).success) return fail("Aviso inválido.");
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", ctx.user.id).is("read_at", null);
  revalidatePath("/", "layout");
  return ok(undefined);
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", ctx.user.id)
    .eq("workspace_id", ctx.workspaceId)
    .is("read_at", null);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/", "layout");
  return ok(undefined, "Todos os avisos foram marcados como lidos.");
}

const prefsSchema = z.object({
  timezone: z.enum(BRAZIL_TIMEZONES.map((t) => t.value) as [string, ...string[]]),
  digest_hour: z.coerce.number().int().min(0).max(23),
  due_soon_days: z.coerce.number().int().min(1).max(14),
  mute: z.enum(["keep", "none", "1d", "7d", "30d"]),
});

export async function savePreferencesAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const parsed = prefsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const allowed = new Set<string>(NOTIFICATION_TYPES.map((t) => t.value));
  const types = form.getAll("types").map(String).filter((t) => allowed.has(t)) as NotificationType[];
  const supabase = await createClient();
  const muteDays = { "1d": 1, "7d": 7, "30d": 30 } as Record<string, number>;
  const row: Record<string, unknown> = {
    workspace_id: ctx.workspaceId,
    user_id: ctx.user.id,
    timezone: parsed.data.timezone,
    digest_hour: parsed.data.digest_hour,
    due_soon_days: parsed.data.due_soon_days,
    enabled_types: types,
    in_app: true,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.mute === "none") row.muted_until = null;
  else if (parsed.data.mute in muteDays) row.muted_until = new Date(Date.now() + muteDays[parsed.data.mute] * 86_400_000).toISOString();
  const { error } = await supabase.from("notification_preferences").upsert(row as never, { onConflict: "workspace_id,user_id" });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/notificacoes");
  return ok(undefined, "Preferências salvas.");
}

const reminderSchema = z.object({
  title: z.string().trim().min(2, "Escreva o lembrete.").max(120),
  note: z.string().trim().max(500).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Informe a hora."),
  repeat: z.enum(REPEAT_OPTIONS.map((r) => r.value) as [string, ...string[]]),
  project_id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
});

export async function createReminderAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const parsed = reminderSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_reminder", {
    p_workspace: ctx.workspaceId,
    p_project: d.project_id ?? (null as unknown as string),
    p_title: d.title,
    p_note: d.note ?? (null as unknown as string),
    p_local: `${d.date} ${d.time}:00`,
    p_repeat: d.repeat as "none",
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/notificacoes");
  return ok(undefined, "Lembrete criado.");
}

export async function cancelReminderAction(id: string): Promise<ActionResult> {
  await requireWorkspace();
  if (!uuid.safeParse(id).success) return fail("Lembrete inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("reminders").update({ cancelled_at: new Date().toISOString() }).eq("id", id).is("cancelled_at", null).select("id");
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/notificacoes");
  return data?.length ? ok(undefined, "Lembrete cancelado.") : fail("Este lembrete já estava cancelado.");
}
