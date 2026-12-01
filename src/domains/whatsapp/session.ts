import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

export type UserSession = { client: SupabaseClient<Database>; close: () => Promise<void> };

/**
 * Abre uma sessão Supabase *como a pessoa vinculada* para processar a mensagem dela.
 * Assim o assistente e os comandos rodam com RLS, exatamente como no app.
 * Usa um link mágico gerado pelo servidor (nenhum e-mail é enviado) e encerra a sessão ao final.
 */
export async function openUserSession(admin: SupabaseClient<Database>, userId: string, url = publicEnv.NEXT_PUBLIC_SUPABASE_URL, anonKey = publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY): Promise<UserSession> {
  const { data: u, error: ue } = await admin.auth.admin.getUserById(userId);
  if (ue || !u.user?.email) throw new Error("user_not_found");
  const { data: link, error: le } = await admin.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  if (le || !link.properties?.hashed_token) throw new Error("session_link_failed");
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: s, error: se } = await client.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (se || !s.session || s.user?.id !== userId) throw new Error("session_verify_failed");
  return {
    client,
    close: async () => {
      await client.auth.signOut({ scope: "local" }).catch(() => undefined);
    },
  };
}
