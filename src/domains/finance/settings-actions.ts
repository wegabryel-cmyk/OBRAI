"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspace } from "@/lib/auth/dal";
import { can } from "@/domains/access/roles";
import { parseBRL } from "@/domains/money/money";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { ACCOUNT_KINDS } from "./constants";

const REVALIDATE = ["/mais/financeiro", "/financeiro", "/financeiro/novo", "/inicio"];
const refresh = () => REVALIDATE.forEach((p) => revalidatePath(p));

function slugify(s: string) {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "categoria"
  );
}

const categorySchema = z.object({ name: z.string().trim().min(2, "Informe o nome da categoria.").max(60) });

export async function createCategoryAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Somente proprietário, administrador ou sócio podem criar categorias.");
  const parsed = categorySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira o nome.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_categories")
    .insert({ workspace_id: ctx.workspaceId, name: parsed.data.name, slug: `${slugify(parsed.data.name)}-${randomUUID().slice(0, 4)}` });
  if (error) return fail(friendlyDbError(error));
  refresh();
  return ok(undefined, "Categoria criada.");
}

export async function setCategoryArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(id).success) return fail("Categoria inválida.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("finance_categories")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId)
    .select("id");
  if (error) return fail(friendlyDbError(error));
  if (!data?.length) return fail("Categorias padrão não podem ser arquivadas.");
  refresh();
  return ok(undefined, archived ? "Categoria arquivada. Os lançamentos antigos continuam com ela." : "Categoria reativada.");
}

const accountSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da conta.").max(80),
  kind: z.enum(Object.keys(ACCOUNT_KINDS) as [keyof typeof ACCOUNT_KINDS, ...(keyof typeof ACCOUNT_KINDS)[]]),
  opening_balance: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || parseBRL(v.replace(/^-/, "")) !== null, "Saldo inválido. Ex.: 1.500,00"),
});

export async function createAccountAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Somente proprietário, administrador ou sócio podem criar contas.");
  const parsed = accountSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const raw = parsed.data.opening_balance ?? "";
  const negative = raw.startsWith("-");
  const cents = raw ? (parseBRL(raw.replace(/^-/, "")) ?? 0) * (negative ? -1 : 1) : 0;
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_accounts")
    .insert({ workspace_id: ctx.workspaceId, name: parsed.data.name, kind: parsed.data.kind, opening_balance_cents: cents });
  if (error) return fail(friendlyDbError(error));
  refresh();
  return ok(undefined, "Conta criada.");
}

export async function setAccountArchivedAction(id: string, archived: boolean): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.manage")) return fail("Sem permissão.");
  if (!z.uuid().safeParse(id).success) return fail("Conta inválida.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_accounts")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId);
  if (error) return fail(friendlyDbError(error));
  refresh();
  return ok(undefined, archived ? "Conta arquivada." : "Conta reativada.");
}

const transferSchema = z
  .object({
    from_account_id: z.uuid("Escolha a conta de origem."),
    account_id: z.uuid("Escolha a conta de destino."),
    amount: z.string().trim().refine((v) => (parseBRL(v) ?? 0) > 0, "Valor inválido. Ex.: 500,00"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
    description: z.string().trim().max(200).optional(),
    idempotency_key: z.string().max(100).optional(),
  })
  .refine((d) => d.from_account_id !== d.account_id, { message: "Escolha contas diferentes.", path: ["account_id"] });

export async function createTransferAction(_: ActionResult<unknown> | null, form: FormData): Promise<ActionResult> {
  const ctx = await requireWorkspace();
  if (!can(ctx.role, "finance.write")) return fail("Seu perfil não permite registrar transferências.");
  const parsed = transferSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_entry", {
    p: {
      workspace_id: ctx.workspaceId,
      kind: "transfer",
      description: parsed.data.description || "Transferência entre contas",
      amount_cents: parseBRL(parsed.data.amount),
      from_account_id: parsed.data.from_account_id,
      account_id: parsed.data.account_id,
      competence_date: parsed.data.date,
      idempotency_key: parsed.data.idempotency_key || null,
      source: "app",
    },
  });
  if (error) return fail(friendlyDbError(error));
  refresh();
  return ok(undefined, "Transferência registrada. Ela não conta como despesa.");
}
