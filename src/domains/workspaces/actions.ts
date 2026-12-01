"use server";
import { z } from "zod";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMemberships, requireWorkspace, WORKSPACE_COOKIE } from "@/lib/auth/dal";
import { assignableRoles, can, ROLES, type Role } from "@/domains/access/roles";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { publicEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

/** Troca o workspace ativo. O id só é aceito se o usuário for membro ativo. */
export async function switchWorkspaceAction(workspaceId: string): Promise<ActionResult> {
  const memberships = await getMemberships();
  if (!memberships.some((m) => m.workspace_id === workspaceId)) return fail("Workspace não encontrado.");
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, cookieOpts);
  revalidatePath("/", "layout");
  return ok(undefined);
}

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.")),
  role: z.enum(ROLES),
});

/**
 * Cria um convite. O token é aleatório (256 bits) e somente o hash SHA-256 é salvo no banco.
 * O link é exibido para o proprietário compartilhar (o envio por e-mail transacional
 * depende de SMTP configurado — ver DEPLOYMENT.md).
 */
export async function createInviteAction(_: ActionResult<{ link: string }> | null, form: FormData): Promise<ActionResult<{ link: string }>> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "members.manage")) return fail("Somente proprietário ou administrador podem convidar pessoas.");
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  if (!assignableRoles(ctx.role).includes(parsed.data.role as Role)) return fail("Você não pode atribuir este perfil.");

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const supabase = await createClient();
  const { error } = await supabase.from("workspace_invites").insert({
    workspace_id: ctx.workspaceId,
    email: parsed.data.email,
    role: parsed.data.role,
    token_hash: tokenHash,
    invited_by: ctx.user.id,
  });
  if (error) {
    logger.warn("invite.create_failed", { workspaceId: ctx.workspaceId, code: error.code });
    return fail(friendlyDbError(error));
  }
  revalidatePath("/mais/equipe");
  return ok({ link: `${publicEnv.NEXT_PUBLIC_APP_URL}/convite/${token}` }, "Convite criado.");
}

export async function revokeInviteAction(inviteId: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "members.manage")) return fail("Sem permissão.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("workspace_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("workspace_id", ctx.workspaceId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/equipe");
  return ok(undefined, "Convite cancelado.");
}

export async function revokeMemberAction(userId: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "members.manage")) return fail("Sem permissão.");
  if (userId === ctx.user.id) return fail("Você não pode remover a si mesmo.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_workspace_member", { p_workspace: ctx.workspaceId, p_user: userId });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/equipe");
  return ok(undefined, "Acesso revogado.");
}

const roleSchema = z.object({ userId: z.uuid(), role: z.enum(ROLES) });

export async function changeMemberRoleAction(userId: string, role: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  const parsed = roleSchema.safeParse({ userId, role });
  if (!parsed.success || !can(ctx.role, "members.manage")) return fail("Sem permissão.");
  if (!assignableRoles(ctx.role).includes(parsed.data.role)) return fail("Você não pode atribuir este perfil.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .update({ role: parsed.data.role })
    .eq("workspace_id", ctx.workspaceId)
    .eq("user_id", parsed.data.userId)
    .neq("role", "owner")
    .select("user_id");
  if (error || !data?.length) return fail(friendlyDbError(error));
  revalidatePath("/mais/equipe");
  return ok(undefined, "Perfil atualizado.");
}

export async function acceptInviteAction(token: string): Promise<ActionResult<{ workspaceId: string }>> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return fail("Convite inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_workspace_invite", { p_token: token });
  if (error || !data) return fail(friendlyDbError(error));
  (await cookies()).set(WORKSPACE_COOKIE, data, cookieOpts);
  return ok({ workspaceId: data });
}
