import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

/** URL temporária (5 min) para um arquivo privado. O RLS do Storage valida o acesso do usuário. */
export async function signedUrl(supabase: ServerSupabase, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("workspace-files").createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

/** URLs temporárias (5 min) em lote. Retorna um mapa caminho → URL. */
export async function signedUrls(supabase: ServerSupabase, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!list.length) return out;
  const { data } = await supabase.storage.from("workspace-files").createSignedUrls(list, 300);
  for (const d of data ?? []) if (d.path && d.signedUrl) out.set(d.path, d.signedUrl);
  return out;
}
