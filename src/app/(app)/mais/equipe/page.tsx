import type { Metadata } from "next";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { assignableRoles, can, ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from "@/domains/access/roles";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InviteForm, InviteRow, MemberControls } from "./team-client";

export const metadata: Metadata = { title: "Pessoas e permissões" };

export default async function TeamPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const manage = can(ctx.role, "members.manage");
  const [{ data: members }, { data: invites }, { data: sub }] = await Promise.all([
    supabase.from("workspace_members").select("user_id, role, status, created_at").eq("workspace_id", ctx.workspaceId).eq("status", "active").order("created_at"),
    manage
      ? supabase.from("workspace_invites").select("id, email, role, expires_at, created_at").eq("workspace_id", ctx.workspaceId).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("subscriptions").select("plan_code, plans(name, limits)").eq("workspace_id", ctx.workspaceId).maybeSingle(),
  ]);
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const limits = (sub?.plans as unknown as { limits: { max_members: number } } | null)?.limits;

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Pessoas e permissões" back={{ href: "/mais", label: "Mais" }}
        description={`${ctx.membership.workspace.name}${limits ? ` · ${members?.length ?? 0} de ${limits.max_members} pessoas no plano atual` : ""}`} />

      {manage && (
        <Card>
          <CardHeader>
            <CardTitle>Convidar alguém</CardTitle>
            <CardDescription>Familiares, sócios, mestre de obras ou engenheiro. Você escolhe o que cada um pode fazer.</CardDescription>
          </CardHeader>
          <CardContent>
            <InviteForm roles={assignableRoles(ctx.role).map((r) => ({ value: r, label: ROLE_LABELS[r], description: ROLE_DESCRIPTIONS[r] }))} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Quem tem acesso</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y">
            {(members ?? []).map((m) => {
              const name = profiles?.find((p) => p.id === m.user_id)?.full_name ?? "Sem nome";
              const isMe = m.user_id === ctx.user.id;
              return (
                <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{name}{isMe && <span className="text-muted-foreground"> (você)</span>}</p>
                    <p className="text-xs text-muted-foreground">Desde {formatDate(m.created_at)}</p>
                  </div>
                  {manage && !isMe && m.role !== "owner" ? (
                    <MemberControls userId={m.user_id} role={m.role as Role} name={name}
                      roles={assignableRoles(ctx.role).map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
                  ) : (
                    <Badge variant={m.role === "owner" ? "default" : "neutral"}>{ROLE_LABELS[m.role as Role]}</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {manage && (invites?.length ?? 0) > 0 && (
        <Card>
          <CardHeader><CardTitle>Convites pendentes</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y">
              {invites!.map((i) => <InviteRow key={i.id} id={i.id} email={i.email} role={ROLE_LABELS[i.role as Role]} expires={formatDate(i.expires_at)} />)}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
