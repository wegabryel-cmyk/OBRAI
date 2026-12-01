import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";

/** Rotas de job: exigem "Authorization: Bearer <CRON_SECRET>" (formato usado pelo Vercel Cron). Sem segredo configurado, ficam fechadas. */
export function isAuthorizedCron(req: Request): boolean {
  const secret = serverEnv.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const header = req.headers.get("authorization") ?? "";
  const a = createHash("sha256").update(header).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}
