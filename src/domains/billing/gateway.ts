import "server-only";
import { serverEnv } from "@/lib/env.server";

/** Interface do gateway de pagamentos. Hoje só existe o adaptador Asaas (não testado contra o serviço real). */
export type BillingType = "PIX" | "BOLETO" | "CREDIT_CARD" | "UNDEFINED";

export interface BillingGateway {
  createCustomer(input: { name: string; cpfCnpj: string; email: string; externalReference: string }): Promise<{ id: string }>;
  createSubscription(input: { customer: string; billingType: BillingType; valueCents: number; nextDueDate: string; description: string; externalReference: string }): Promise<{ id: string; firstPayment: { id: string; invoiceUrl: string | null } | null }>;
  createPayment(input: { customer: string; billingType: BillingType; valueCents: number; dueDate: string; description: string; externalReference: string }): Promise<{ id: string; invoiceUrl: string | null }>;
  cancelSubscription(id: string): Promise<void>;
}

export class GatewayError extends Error {
  constructor(public status: number, public code: string) {
    super(`gateway_${status}_${code}`);
  }
}

/** Centavos inteiros → valor decimal exigido pela API (sem float: monta a string). */
export function centsToDecimalString(cents: number) {
  if (!Number.isInteger(cents) || cents < 0) throw new Error("invalid_cents");
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export class AsaasGateway implements BillingGateway {
  constructor(
    private apiKey: string,
    private baseUrl: string,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: { access_token: this.apiKey, "Content-Type": "application/json", "User-Agent": "Obrai" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    const json = (await res.json().catch(() => ({}))) as T & { errors?: { code?: string }[] };
    if (!res.ok) throw new GatewayError(res.status, json.errors?.[0]?.code ?? "unknown");
    return json;
  }

  async createCustomer(i: { name: string; cpfCnpj: string; email: string; externalReference: string }) {
    const r = await this.call<{ id: string }>("POST", "/customers", { name: i.name, cpfCnpj: i.cpfCnpj, email: i.email, externalReference: i.externalReference, notificationDisabled: false });
    return { id: r.id };
  }

  async createSubscription(i: { customer: string; billingType: BillingType; valueCents: number; nextDueDate: string; description: string; externalReference: string }) {
    const r = await this.call<{ id: string }>("POST", "/subscriptions", {
      customer: i.customer,
      billingType: i.billingType,
      value: Number(centsToDecimalString(i.valueCents)),
      nextDueDate: i.nextDueDate,
      cycle: "MONTHLY",
      description: i.description,
      externalReference: i.externalReference,
    });
    const payments = await this.call<{ data: { id: string; invoiceUrl?: string }[] }>("GET", `/subscriptions/${encodeURIComponent(r.id)}/payments`);
    const first = payments.data?.[0];
    return { id: r.id, firstPayment: first ? { id: first.id, invoiceUrl: first.invoiceUrl ?? null } : null };
  }

  async createPayment(i: { customer: string; billingType: BillingType; valueCents: number; dueDate: string; description: string; externalReference: string }) {
    const r = await this.call<{ id: string; invoiceUrl?: string }>("POST", "/payments", {
      customer: i.customer,
      billingType: i.billingType,
      value: Number(centsToDecimalString(i.valueCents)),
      dueDate: i.dueDate,
      description: i.description,
      externalReference: i.externalReference,
    });
    return { id: r.id, invoiceUrl: r.invoiceUrl ?? null };
  }

  async cancelSubscription(id: string) {
    await this.call("DELETE", `/subscriptions/${encodeURIComponent(id)}`);
  }
}

export function getGateway(): BillingGateway | null {
  if (!serverEnv.ASAAS_API_KEY) return null;
  const base = serverEnv.ASAAS_ENVIRONMENT === "production" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
  return new AsaasGateway(serverEnv.ASAAS_API_KEY, base);
}
