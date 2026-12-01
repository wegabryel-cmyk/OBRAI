import "server-only";
import { z } from "zod";

/** Variáveis somente do servidor. Nunca importe este arquivo em componentes cliente. */
const serverSchema = z.object({
  APP_ENV: z.enum(["development", "staging", "production", "test"]).default("development"),
  SUPABASE_SECRET_KEY: z.string().optional(),
  AI_PROVIDER: z.enum(["openai", "anthropic", "disabled"]).default("disabled"),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_TEXT_MODEL: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_API_VERSION: z.string().optional().transform((v) => (v && /^v\d+\.\d+$/.test(v) ? v : "v23.0")),
  WHATSAPP_DISPLAY_NUMBER: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  ASAAS_API_KEY: z.string().optional(),
  ASAAS_WEBHOOK_TOKEN: z.string().optional(),
  ASAAS_ENVIRONMENT: z.string().optional().transform((v) => (v === "production" ? "production" : "sandbox")),
  CRON_SECRET: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const serverEnv = serverSchema.parse(process.env);

/** Quais integrações externas possuem credenciais configuradas (não significa que foram testadas). */
export function integrationStatus() {
  return {
    ai: serverEnv.AI_PROVIDER === "anthropic" && Boolean(serverEnv.ANTHROPIC_API_KEY),
    whatsapp: Boolean(
      serverEnv.WHATSAPP_ACCESS_TOKEN && serverEnv.WHATSAPP_PHONE_NUMBER_ID && serverEnv.META_APP_SECRET && serverEnv.WHATSAPP_WEBHOOK_VERIFY_TOKEN && serverEnv.SUPABASE_SECRET_KEY,
    ),
    billing: Boolean(serverEnv.ASAAS_API_KEY && serverEnv.ASAAS_WEBHOOK_TOKEN && serverEnv.SUPABASE_SECRET_KEY),
  };
}
