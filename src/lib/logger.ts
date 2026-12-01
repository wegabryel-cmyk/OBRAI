/**
 * Logger estruturado (JSON). Não registre segredos, tokens ou dados pessoais desnecessários.
 * Campos sensíveis conhecidos são mascarados automaticamente.
 */
type Level = "debug" | "info" | "warn" | "error";
const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE = /(password|senha|token|secret|authorization|cookie|apikey|api_key|cpf|cnpj)/i;

function minLevel(): Level {
  const l = process.env.LOG_LEVEL as Level | undefined;
  return l && l in order ? l : "info";
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE.test(k) ? "[redacted]" : redact(v, depth + 1);
  }
  return out;
}

function log(level: Level, msg: string, ctx?: Record<string, unknown>) {
  if (order[level] < order[minLevel()]) return;
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...(ctx ? (redact(ctx) as object) : {}) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (m: string, c?: Record<string, unknown>) => log("debug", m, c),
  info: (m: string, c?: Record<string, unknown>) => log("info", m, c),
  warn: (m: string, c?: Record<string, unknown>) => log("warn", m, c),
  error: (m: string, c?: Record<string, unknown>) => log("error", m, c),
};
