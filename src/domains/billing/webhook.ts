import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** O Asaas envia o token configurado no cabeçalho "asaas-access-token". */
export function verifyWebhookToken(received: string | null, expected: string | undefined) {
  if (!received || !expected || expected.length < 8) return false;
  const a = createHash("sha256").update(received).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export const asaasEventSchema = z.object({
  id: z.string().min(1).max(200),
  event: z.string().min(1).max(80),
  payment: z
    .object({
      id: z.string().max(100),
      customer: z.string().max(100).optional(),
      subscription: z.string().max(100).nullish(),
      value: z.number().nonnegative(),
      status: z.string().max(50).optional(),
      dueDate: z.string().max(20).optional(),
      invoiceUrl: z.string().max(500).nullish(),
      externalReference: z.string().max(100).nullish(),
    })
    .optional(),
  subscription: z.object({ id: z.string().max(100), externalReference: z.string().max(100).nullish() }).optional(),
});

/** Reduz o payload ao mínimo usado pelo banco (sem dados pessoais do pagador). */
export function toPaymentJson(e: z.infer<typeof asaasEventSchema>) {
  if (e.payment) {
    const p = e.payment;
    return { id: p.id, subscription: p.subscription ?? null, value: p.value, dueDate: p.dueDate ?? null, invoiceUrl: p.invoiceUrl?.startsWith("https://") ? p.invoiceUrl : null, externalReference: p.externalReference ?? null };
  }
  if (e.subscription) return { id: null, subscription: e.subscription.id, value: null, externalReference: e.subscription.externalReference ?? null };
  return null;
}
