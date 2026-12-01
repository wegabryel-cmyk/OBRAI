import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Carrega a obra do workspace ativo (RLS aplicado) ou responde 404. */
export const requireProject = cache(async (id: string) => {
  if (!UUID.test(id)) notFound();
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!project) notFound();
  return { ctx, supabase, project };
});
