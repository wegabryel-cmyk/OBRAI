import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/domains/access/roles";

/**
 * Data Access Layer de autenticação.
 * - A identidade vem sempre do Supabase Auth (JWT verificado), nunca do cliente.
 * - O workspace ativo vem de um cookie, mas é SEMPRE revalidado contra a associação do usuário.
 */

export const WORKSPACE_COOKIE = "obrai_ws";

export type CurrentUser = { id: string; email: string };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? "" };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  return user;
}

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  onboarding_completed_at: string | null;
  default_workspace_id: string | null;
};

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone, city, state, onboarding_completed_at, default_workspace_id")
    .eq("id", user.id)
    .maybeSingle();
  return data;
});

export type Membership = {
  workspace_id: string;
  role: Role;
  workspace: { id: string; name: string; kind: string };
  blocked_modules: string[];
};

export const getMemberships = cache(async (): Promise<Membership[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, blocked_modules, workspace:workspaces!inner(id, name, kind)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at");
  return (data ?? []) as unknown as Membership[];
});

export type WorkspaceContext = {
  user: CurrentUser;
  profile: Profile;
  membership: Membership;
  memberships: Membership[];
  workspaceId: string;
  role: Role;
};

/**
 * Garante usuário autenticado, onboarding concluído e um workspace ativo válido.
 * Use no topo de toda página/ação da área autenticada.
 */
export const requireWorkspace = cache(async (): Promise<WorkspaceContext> => {
  const user = await requireUser();
  const profile = await getProfile();
  if (!profile) redirect("/entrar");
  const memberships = await getMemberships();
  if (!profile.onboarding_completed_at || memberships.length === 0) redirect("/onboarding");

  const cookieStore = await cookies();
  const wanted = cookieStore.get(WORKSPACE_COOKIE)?.value ?? profile.default_workspace_id;
  const membership = memberships.find((m) => m.workspace_id === wanted) ?? memberships[0]!;
  return { user, profile, membership, memberships, workspaceId: membership.workspace_id, role: membership.role };
});
