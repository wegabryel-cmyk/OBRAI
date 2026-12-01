import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifica o cabeçalho X-Hub-Signature-256 enviado pela Meta:
 * "sha256=" + HMAC-SHA256(segredo do app, corpo bruto da requisição) em hexadecimal.
 * Comparação em tempo constante. Corpo deve ser exatamente o recebido (antes de JSON.parse).
 */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(header.trim());
  if (!match) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  const received = Buffer.from(match[1], "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function signForTest(rawBody: string, appSecret: string) {
  return "sha256=" + createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
}
