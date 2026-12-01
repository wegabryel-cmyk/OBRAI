import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Clientes supabase-js para o Supabase local. As chaves vêm do ambiente ou de
 * `supabase status -o env` (nunca fixadas no código).
 */
function localKeys(): Record<string, string> {
  if (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY) return {};
  const out = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return Object.fromEntries(
    out.split("\n").filter((l) => l.includes("=")).map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")];
    }),
  );
}

const local = localKeys();
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
export const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? local.PUBLISHABLE_KEY;
export const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? local.SECRET_KEY;

/** Garante que módulos do app que leem process.env encontrem as chaves locais. */
export function exportLocalEnv() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ANON_KEY;
  process.env.SUPABASE_SECRET_KEY = SECRET_KEY;
}

export function adminClient() {
  return createClient<Database>(SUPABASE_URL, SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function signedClient(label: string) {
  const admin = adminClient();
  const email = `${label}-${randomUUID().slice(0, 8)}@teste.obrai.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "Senha1234", email_confirm: true, user_metadata: { full_name: label } });
  if (error) throw error;
  const client = createClient<Database>(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: "Senha1234" });
  return { client, user: { id: data.user.id, email } };
}
