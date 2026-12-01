import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** Painel de superadmin: quem não é superadmin recebe 404 (o painel nem "existe" para clientes). */
export const requirePlatformAdmin = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("am_i_platform_admin");
  if (data !== true) notFound();
  return { user, supabase };
});
