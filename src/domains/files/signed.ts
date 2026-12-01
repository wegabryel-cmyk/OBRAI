import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

/** URL temporária (5 min) para um arquivo privado. O RLS do Storage valida o acesso do usuário. */
export async function signedUrl(supabase: ServerSupabase, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("workspace-files").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}
