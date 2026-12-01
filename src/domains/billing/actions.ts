"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { integrationStatus } from "@/lib/env.server";
import { logger } from "@/lib/logger";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { getGateway, GatewayError } from "./gateway";
import { isValidCpfCnpj, onlyDigits } from "./document";

const checkoutSchema = z.object({
  plan: z.string().min(2).max(40),
  billing_type: z.enum(["PIX", "BOLETO", "CREDIT_CARD"]),
  cpf_cnpj: z.string().refine(isValidCpfCnpj, "CPF ou CNPJ inválido."),
  coupon: z.string().trim().max(30).optional(),
});

/**
 * Inicia a contratação: o banco calcula o valor; o gateway cria a cobrança; a pessoa paga na página do Asaas.
 * A assinatura só muda quando o webhook confirmar o pagamento.
 */
export async function startCheckoutAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "billing.manage")) return fail("Somente o proprietário pode contratar planos.");
  const gateway = getGateway();
  if (!gateway || !integrationStatus().billing) return fail("A contratação online ainda não está disponível.");
  const parsed = checkoutSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const d = parsed.data;

  const supabase = await createClient();
  const { data: charge, error } = await supabase.rpc("start_checkout", { p_workspace: ctx.workspaceId, p_plan: d.plan, p_billing_type: d.billing_type, p_coupon: d.coupon || undefined });
  if (error || !charge) return fail(friendlyDbError(error));

  const { data: sub } = await supabase.from("subscriptions").select("provider_customer_id").eq("workspace_id", ctx.workspaceId).single();
  const { data: plan } = await supabase.from("plans").select("name").eq("code", charge.plan_code).single();
  let invoiceUrl: string | null = null;
  try {
    const customer = sub?.provider_customer_id
      ? sub.provider_customer_id
      : (await gateway.createCustomer({ name: ctx.profile.full_name || ctx.user.email || "Cliente Obraí", cpfCnpj: onlyDigits(d.cpf_cnpj), email: ctx.user.email ?? "", externalReference: ctx.workspaceId })).id;
    const description = `Obraí: plano ${plan?.name ?? charge.plan_code}`;
    const admin = createAdminClient();
    if (charge.kind === "subscription") {
      const s = await gateway.createSubscription({ customer, billingType: d.billing_type, valueCents: Number(charge.amount_cents), nextDueDate: charge.due_date!, description, externalReference: charge.id });
      invoiceUrl = s.firstPayment?.invoiceUrl ?? null;
      await admin.rpc("attach_checkout", { p_charge: charge.id, p_customer: customer, p_subscription: s.id, p_payment: s.firstPayment?.id ?? (null as unknown as string), p_invoice_url: invoiceUrl ?? (null as unknown as string) });
    } else {
      const p = await gateway.createPayment({ customer, billingType: d.billing_type, valueCents: Number(charge.amount_cents), dueDate: charge.due_date!, description, externalReference: charge.id });
      invoiceUrl = p.invoiceUrl;
      await admin.rpc("attach_checkout", { p_charge: charge.id, p_customer: customer, p_subscription: null as unknown as string, p_payment: p.id, p_invoice_url: invoiceUrl ?? (null as unknown as string) });
    }
  } catch (e) {
    logger.error("billing.checkout_failed", { workspaceId: ctx.workspaceId, error: e instanceof GatewayError ? e.message : (e as Error).name });
    return fail("Não foi possível falar com o sistema de pagamentos agora. Nenhuma cobrança foi feita. Tente novamente em instantes.");
  }
  revalidatePath("/mais/plano");
  if (invoiceUrl?.startsWith("https://")) redirect(invoiceUrl);
  return ok(undefined, "Cobrança criada. Assim que o pagamento for confirmado, o plano é ativado.");
}

export async function startTrialAction(plan: string): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "billing.manage")) return fail("Somente o proprietário pode iniciar o teste.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_trial", { p_workspace: ctx.workspaceId, p_plan: plan });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/mais/plano");
  return ok(undefined, "Período de teste iniciado.");
}

export async function cancelSubscriptionAction(): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "billing.manage")) return fail("Somente o proprietário pode cancelar.");
  const supabase = await createClient();
  const { data: s, error } = await supabase.rpc("request_subscription_cancel", { p_workspace: ctx.workspaceId });
  if (error) return fail(friendlyDbError(error));
  const gateway = getGateway();
  if (gateway && s?.provider_subscription_id) {
    try {
      await gateway.cancelSubscription(s.provider_subscription_id);
    } catch (e) {
      logger.error("billing.cancel_failed", { workspaceId: ctx.workspaceId, error: (e as Error).message });
      return fail("Registramos o pedido, mas o sistema de pagamentos não respondeu. Tente de novo para garantir que não haverá nova cobrança.");
    }
  }
  revalidatePath("/mais/plano");
  return ok(undefined, "Assinatura cancelada. Você mantém o plano até o fim do período pago, e seus dados continuam guardados.");
}
