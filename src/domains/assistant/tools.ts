import "server-only";
import { z } from "zod";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { can, type Role } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { PAYMENT_METHODS } from "@/domains/finance/constants";

/**
 * Ferramentas do assistente (seção 23). Independentes de fornecedor de IA.
 * Regras: parâmetros validados por Zod; executam com o cliente do PRÓPRIO usuário (RLS);
 * nenhuma ferramenta grava dados definitivos — as de escrita só PREPARAM ações pendentes,
 * que a pessoa confirma fora da IA (botão ou resposta "confirmar"). Não há SQL livre.
 */

export type ToolContext = {
  supabase: ServerSupabase;
  workspaceId: string;
  userId: string;
  role: Role;
  channel: "web" | "whatsapp";
  today: string;
  /** ids das ações pendentes criadas neste turno (mostradas como cartões de confirmação) */
  created: string[];
};

export type ToolDef<S extends z.ZodObject = z.ZodObject> = {
  name: string;
  description: string;
  input: S;
  run: (input: z.infer<S>, ctx: ToolContext) => Promise<unknown>;
};

const tool = <S extends z.ZodObject>(t: ToolDef<S>) => t as unknown as ToolDef;

const projectId = z.string().uuid().describe("id da obra (use list_accessible_projects para descobrir)");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("data no formato AAAA-MM-DD");
const cents = z.number().int().positive().max(99_999_999_999).describe("valor em centavos (R$ 1.300,00 = 130000)");
const methods = Object.keys(PAYMENT_METHODS) as [string, ...string[]];

class ToolError extends Error {}

async function assertProject(ctx: ToolContext, id: string) {
  const { data } = await ctx.supabase.from("projects").select("id, name").eq("id", id).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!data) throw new ToolError("Obra não encontrada ou sem acesso.");
  return data;
}

async function createPending(ctx: ToolContext, kind: string, project: string | null, payload: Record<string, unknown>, summary: string, supersedes?: string) {
  if (!can(ctx.role, "finance.write") && ["expense", "income", "contribution", "payment"].includes(kind)) {
    throw new ToolError("O perfil desta pessoa não permite registrar lançamentos financeiros.");
  }
  const clean = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined && v !== null && v !== "")) as Json;
  let id: string;
  if (supersedes) {
    const { data, error } = await ctx.supabase.rpc("revise_pending_action", { p_previous: supersedes, p_payload: clean, p_summary: summary });
    if (error) throw new ToolError("Não foi possível corrigir a ação anterior (talvez já tenha sido confirmada ou cancelada).");
    id = data as string;
  } else {
    const { data, error } = await ctx.supabase
      .from("ai_pending_actions")
      .insert({
        workspace_id: ctx.workspaceId,
        project_id: project,
        user_id: ctx.userId,
        kind: kind as "expense",
        payload: clean!,
        summary,
        channel: ctx.channel,
      })
      .select("id")
      .single();
    if (error) throw new ToolError("Não foi possível preparar a ação (verifique a permissão nesta obra).");
    id = data.id;
  }
  ctx.created.push(id);
  return { pending_action_id: id, status: "aguardando_confirmacao", resumo: summary, instrucao: "Peça para a pessoa confirmar. Nada foi gravado ainda." };
}

const supersedes = z.string().uuid().optional().describe("se for uma correção de ação pendente anterior, o id dela");

export const TOOLS: ToolDef[] = [
  tool({
    name: "list_accessible_projects",
    description: "Lista as obras que a pessoa pode acessar no workspace atual, com status e orçamento.",
    input: z.object({}),
    run: async (_i, ctx) => {
      const { data } = await ctx.supabase.from("projects").select("id, name, status, budget_cents, city").eq("workspace_id", ctx.workspaceId).order("created_at");
      return (data ?? []).map((p) => ({ id: p.id, nome: p.name, status: p.status, orcamento: formatBRL(p.budget_cents), cidade: p.city }));
    },
  }),
  tool({
    name: "get_project_summary",
    description: "Resumo financeiro e físico de uma obra: orçamento, comprometido, pago, a pagar, atrasado, aportes e etapas.",
    input: z.object({ project_id: projectId }),
    run: async ({ project_id }, ctx) => {
      const p = await assertProject(ctx, project_id);
      const [{ data: f }, { data: st }] = await Promise.all([
        ctx.supabase.from("v_project_finance").select("*").eq("project_id", project_id).maybeSingle(),
        ctx.supabase.from("v_stage_finance").select("name, planned_cents, committed_cents, paid_cents, physical_progress").eq("project_id", project_id).order("position"),
      ]);
      const { data: proj } = await ctx.supabase.from("projects").select("budget_cents").eq("id", project_id).single();
      return {
        fonte: "dados registrados no Obraí",
        obra: p.name,
        orcamento: formatBRL(proj?.budget_cents ?? 0),
        comprometido: formatBRL(f?.committed_cents ?? 0),
        pago: formatBRL(f?.paid_cents ?? 0),
        a_pagar: formatBRL(f?.payable_cents ?? 0),
        atrasado: formatBRL(f?.overdue_cents ?? 0),
        aportes: formatBRL(f?.contributions_cents ?? 0),
        saldo_orcamento: formatBRL(Number(proj?.budget_cents ?? 0) - Number(f?.committed_cents ?? 0)),
        etapas: (st ?? []).map((s) => ({ etapa: s.name, planejado: formatBRL(s.planned_cents), comprometido: formatBRL(s.committed_cents), pago: formatBRL(s.paid_cents), avanco_fisico: `${s.physical_progress ?? 0}%` })),
      };
    },
  }),
  tool({
    name: "list_pending_payments",
    description: "Contas a pagar em aberto (com vencimento), da obra informada ou de todas.",
    input: z.object({ project_id: projectId.optional(), limit: z.number().int().min(1).max(30).default(10) }),
    run: async ({ project_id, limit }, ctx) => {
      let q = ctx.supabase.from("v_entries").select("id, description, open_cents, due_date, status, project_id").eq("workspace_id", ctx.workspaceId).eq("kind", "expense").in("status", ["pending", "overdue", "partially_paid"]).order("due_date").limit(limit);
      if (project_id) q = q.eq("project_id", project_id);
      const { data } = await q;
      return (data ?? []).map((e) => ({ id: e.id, descricao: e.description, em_aberto: formatBRL(e.open_cents), vencimento: e.due_date, situacao: e.status }));
    },
  }),
  tool({
    name: "list_recent_expenses",
    description: "Últimas despesas registradas (para responder perguntas e checar duplicidade).",
    input: z.object({ project_id: projectId.optional(), limit: z.number().int().min(1).max(30).default(10) }),
    run: async ({ project_id, limit }, ctx) => {
      let q = ctx.supabase.from("v_entries").select("id, description, amount_cents, competence_date, status").eq("workspace_id", ctx.workspaceId).eq("kind", "expense").order("competence_date", { ascending: false }).limit(limit);
      if (project_id) q = q.eq("project_id", project_id);
      const { data } = await q;
      return (data ?? []).map((e) => ({ id: e.id, descricao: e.description, valor: formatBRL(e.amount_cents), data: e.competence_date, situacao: e.status }));
    },
  }),
  tool({
    name: "search_suppliers",
    description: "Procura fornecedores cadastrados pelo nome.",
    input: z.object({ query: z.string().min(1).max(80) }),
    run: async ({ query }, ctx) => {
      const { data } = await ctx.supabase.from("suppliers").select("id, name, phone, category").eq("workspace_id", ctx.workspaceId).ilike("name", `%${query.replace(/[%_]/g, "")}%`).limit(10);
      return data ?? [];
    },
  }),
  tool({
    name: "get_supplier_price_history",
    description: "Histórico de preços de um material nas cotações e pedidos JÁ REGISTRADOS pela pessoa (não há preços externos). Responde 'onde comprei' e 'quanto paguei da última vez'.",
    input: z.object({ item: z.string().min(2).max(80) }),
    run: async ({ item }, ctx) => {
      const { data } = await ctx.supabase.from("v_price_history").select("supplier_name, item, unit, unit_price_cents, date, source").eq("workspace_id", ctx.workspaceId).ilike("item", `%${item.replace(/[%_]/g, "")}%`).order("date", { ascending: false }).limit(15);
      if (!data?.length) return { aviso: "Não há registros de preço deste item no Obraí. Não invente valores." };
      return data.map((d) => ({ fornecedor: d.supplier_name, item: d.item, unidade: d.unit, preco_unitario: formatBRL(d.unit_price_cents), data: d.date, origem: d.source }));
    },
  }),
  tool({
    name: "get_pending_confirmations",
    description: "Ações preparadas que ainda aguardam confirmação da pessoa.",
    input: z.object({}),
    run: async (_i, ctx) => {
      const { data } = await ctx.supabase.from("ai_pending_actions").select("id, kind, summary, expires_at, version").eq("workspace_id", ctx.workspaceId).eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(10);
      return data ?? [];
    },
  }),
  tool({
    name: "cancel_pending_action",
    description: "Cancela uma ação pendente quando a pessoa pedir.",
    input: z.object({ pending_action_id: z.string().uuid() }),
    run: async ({ pending_action_id }, ctx) => {
      const { data } = await ctx.supabase.from("ai_pending_actions").update({ status: "cancelled" }).eq("id", pending_action_id).eq("status", "pending").select("id");
      return data?.length ? { ok: true } : { ok: false, motivo: "Ação não encontrada ou já encerrada." };
    },
  }),
  tool({
    name: "prepare_expense",
    description: "Prepara (sem gravar) uma despesa da obra. Some material + frete no total e explique na descrição. Exige confirmação da pessoa.",
    input: z.object({
      project_id: projectId,
      description: z.string().min(2).max(200),
      amount_cents: cents,
      competence_date: date,
      paid: z.boolean().describe("true se já foi pago"),
      payment_method: z.enum(methods).optional(),
      due_date: date.optional().describe("vencimento, se ainda não foi pago"),
      supplier_name: z.string().max(120).optional(),
      installments: z.number().int().min(1).max(60).default(1),
      supersedes_pending_action_id: supersedes,
    }),
    run: async (i, ctx) => {
      const p = await assertProject(ctx, i.project_id);
      let supplier_id: string | undefined;
      if (i.supplier_name) {
        const { data } = await ctx.supabase.from("suppliers").select("id").eq("workspace_id", ctx.workspaceId).ilike("name", i.supplier_name).limit(1);
        supplier_id = data?.[0]?.id;
      }
      const summary = `Despesa de ${formatBRL(i.amount_cents)} — ${i.description} (${p.name}), ${i.paid ? "já paga" : `vence ${i.due_date ?? i.competence_date}`}${i.installments > 1 ? `, em ${i.installments}x` : ""}`;
      return createPending(ctx, "expense", i.project_id, {
        description: i.description, amount_cents: i.amount_cents, competence_date: i.competence_date, paid: i.paid, paid_on: i.paid ? i.competence_date : undefined,
        payment_method: i.payment_method, due_date: i.paid ? i.competence_date : (i.due_date ?? i.competence_date), supplier_id, installments: i.installments,
      }, summary, i.supersedes_pending_action_id);
    },
  }),
  tool({
    name: "prepare_income",
    description: "Prepara (sem gravar) um aporte (dinheiro colocado na obra) ou uma receita. Aporte não é lucro.",
    input: z.object({ project_id: projectId, kind: z.enum(["contribution", "income"]), description: z.string().min(2).max(200), amount_cents: cents, competence_date: date, supersedes_pending_action_id: supersedes }),
    run: async (i, ctx) => {
      const p = await assertProject(ctx, i.project_id);
      return createPending(ctx, i.kind, i.project_id, { description: i.description, amount_cents: i.amount_cents, competence_date: i.competence_date, paid: true, paid_on: i.competence_date },
        `${i.kind === "contribution" ? "Aporte" : "Receita"} de ${formatBRL(i.amount_cents)} — ${i.description} (${p.name})`, i.supersedes_pending_action_id);
    },
  }),
  tool({
    name: "prepare_payment",
    description: "Prepara (sem gravar) o pagamento total ou parcial de uma conta a pagar existente (use list_pending_payments para achar o id).",
    input: z.object({ entry_id: z.string().uuid(), amount_cents: cents, paid_on: date, payment_method: z.enum(methods).optional(), supersedes_pending_action_id: supersedes }),
    run: async (i, ctx) => {
      const { data: e } = await ctx.supabase.from("v_entries").select("id, description, open_cents, project_id").eq("id", i.entry_id).eq("workspace_id", ctx.workspaceId).maybeSingle();
      if (!e) throw new ToolError("Conta não encontrada.");
      if (i.amount_cents > Number(e.open_cents)) throw new ToolError(`O valor é maior que o saldo em aberto (${formatBRL(e.open_cents)}).`);
      return createPending(ctx, "payment", e.project_id, { entry_id: i.entry_id, amount_cents: i.amount_cents, paid_on: i.paid_on, payment_method: i.payment_method },
        `Pagamento de ${formatBRL(i.amount_cents)} da conta "${e.description}"`, i.supersedes_pending_action_id);
    },
  }),
  tool({
    name: "prepare_shopping_item",
    description: "Prepara (sem gravar) a inclusão de um material na lista de compras da obra.",
    input: z.object({ project_id: projectId, name: z.string().min(2).max(120), quantity: z.number().positive().max(1e9), unit: z.string().min(1).max(12).default("un"), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), needed_by: date.optional() }),
    run: async (i, ctx) => {
      const p = await assertProject(ctx, i.project_id);
      return createPending(ctx, "shopping_item", i.project_id, { ...i, project_id: undefined }, `Adicionar à lista de compras: ${String(i.quantity).replace(".", ",")} ${i.unit} de ${i.name} (${p.name})`);
    },
  }),
  tool({
    name: "prepare_daily_report",
    description: "Prepara (sem publicar) um registro do diário de obra a partir do relato da pessoa. Não afirme que etapas estão tecnicamente seguras.",
    input: z.object({ project_id: projectId, entry_date: date, activities: z.string().max(5000).optional(), services: z.string().max(5000).optional(), occurrences: z.string().max(3000).optional(), unforeseen: z.string().max(3000).optional(), materials_received: z.string().max(2000).optional(), materials_used: z.string().max(2000).optional(), workers_present: z.number().int().min(0).max(999).optional(), notes: z.string().max(3000).optional() }),
    run: async (i, ctx) => {
      if (!can(ctx.role, "diary.write")) throw new ToolError("O perfil desta pessoa não permite registrar no diário.");
      const p = await assertProject(ctx, i.project_id);
      return createPending(ctx, "diary", i.project_id, { ...i, project_id: undefined }, `Registro do diário de ${i.entry_date} (${p.name}): ${(i.activities ?? i.services ?? i.occurrences ?? "").slice(0, 120)}`);
    },
  }),
  tool({
    name: "prepare_task",
    description: "Prepara (sem gravar) uma tarefa ou lembrete no cronograma da obra.",
    input: z.object({ project_id: projectId, name: z.string().min(2).max(160), start_date: date.optional(), due_date: date.optional(), assignee_name: z.string().max(120).optional(), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), notes: z.string().max(2000).optional() }),
    run: async (i, ctx) => {
      if (!can(ctx.role, "schedule.write")) throw new ToolError("O perfil desta pessoa não permite editar o cronograma.");
      const p = await assertProject(ctx, i.project_id);
      return createPending(ctx, "task", i.project_id, { ...i, project_id: undefined }, `Tarefa "${i.name}"${i.due_date ? ` até ${i.due_date}` : ""} (${p.name})`);
    },
  }),
];

/** Executa uma ferramenta validando a entrada; erros viram mensagens seguras (sem detalhes internos). */
export async function runTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<{ ok: boolean; result: unknown }> {
  const def = TOOLS.find((t) => t.name === name);
  if (!def) return { ok: false, result: { erro: "Ferramenta desconhecida." } };
  const parsed = def.input.safeParse(rawInput ?? {});
  if (!parsed.success) return { ok: false, result: { erro: "Parâmetros inválidos.", detalhes: z.flattenError(parsed.error).fieldErrors } };
  try {
    return { ok: true, result: await def.run(parsed.data, ctx) };
  } catch (e) {
    return { ok: false, result: { erro: e instanceof ToolError ? e.message : "Não foi possível concluir esta consulta." } };
  }
}
