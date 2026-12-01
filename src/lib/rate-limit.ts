import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

/**
 * Limite de requisições por usuário (janela fixa) aplicado no banco (`check_rate_limit`).
 * Retorna true quando a requisição pode seguir. Em falha do banco, nega (fail-closed).
 */
export async function allowRequest(supabase: ServerSupabase, bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_rate_limit", { p_bucket: bucket, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    logger.warn("rate_limit.check_failed", { bucket, message: error.message });
    return false;
  }
  return data === true;
}

export const RATE_LIMITS = {
  export: { max: 20, window: 60 * 10 },
  import: { max: 10, window: 60 * 10 },
  assistant: { max: 30, window: 60 * 60 },
} as const;
