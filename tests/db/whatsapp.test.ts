import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, onboard, pool, setPlan } from "./helpers";
import { adminClient, exportLocalEnv, signedClient } from "./supabase-clients";
import type { WorkerDeps } from "@/domains/whatsapp/processor";
import type { OutPayload } from "@/domains/whatsapp/graph";

/**
 * WhatsApp (seção 25) contra o Supabase local: vínculo por código, fila com dedupe e novas tentativas,
 * comandos e confirmação por botão. A IA e o envio para a Meta são simulados (sem credenciais reais).
 */
exportLocalEnv();
const processor = await import("@/domains/whatsapp/processor");
const { runTool } = await import("@/domains/assistant/tools");
const { openUserSession } = await import("@/domains/whatsapp/session");

const admin = adminClient();
const rand = () => "55119" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
let seq = 0;
const DESC = `Areia lavada via WhatsApp ${Date.now()}`;

let owner: Awaited<ReturnType<typeof signedClient>>;
let stranger: Awaited<ReturnType<typeof signedClient>>;
let W: { workspace_id: string; project_id: string };

async function grantConsent(userId: string) {
  await pool.query("insert into public.user_consents (user_id, purpose, document_version) values ($1, 'whatsapp_messages', 'v1'), ($1, 'ai_processing', 'v1')", [userId]);
}

async function inbound(phone: string, msg: { text?: string; buttonId?: string; type?: string }) {
  const wamid = `wamid.test.${Date.now()}.${seq++}`;
  const type = msg.type ?? (msg.buttonId ? "button" : "text");
  const { error } = await admin.from("whatsapp_inbound").insert({ wamid, phone, message_type: type, body: { text: msg.text, buttonId: msg.buttonId } });
  if (error) throw error;
  return wamid;
}

/** IA simulada: prepara uma despesa pendente pela ferramenta real (RLS da pessoa). */
const fakeAssistant: WorkerDeps["assistant"] = async (args) => {
  const ctx = { supabase: args.supabase, workspaceId: args.workspaceId, userId: args.userId, role: args.role, channel: args.channel, today: "2026-12-01", created: [] as string[] };
  const m = /\(id ([0-9a-f-]{36})\)/.exec(args.message);
  await runTool("prepare_expense", { project_id: m?.[1] ?? W.project_id, description: DESC, amount_cents: 35_000, competence_date: "2026-12-01", paid: true, payment_method: "pix" }, ctx);
  return { ok: true, reply: "Preparei a despesa de **R$ 350,00**.", pendingIds: ctx.created };
};

function deps(over: Partial<WorkerDeps> = {}): WorkerDeps {
  return {
    admin,
    openSession: (uid) => openUserSession(admin, uid),
    assistant: fakeAssistant,
    send: async () => ({ ok: true, id: "wamid.out" }),
    canSend: () => false,
    ...over,
  };
}

async function repliesTo(wamid: string): Promise<OutPayload[]> {
  const { data } = await admin.from("whatsapp_outbound").select("payload").eq("reply_to", wamid).order("created_at");
  return (data ?? []).map((r) => r.payload as OutPayload);
}
const textOf = (p: OutPayload) => (p.type === "text" ? p.text.body : p.interactive.body.text);

beforeAll(async () => {
  // fila limpa para os testes serem determinísticos
  await pool.query("delete from public.whatsapp_inbound; delete from public.whatsapp_outbound;");
  owner = await signedClient("dono-wa");
  stranger = await signedClient("outro-wa");
  W = await onboard(owner.user, { project_name: "Casa da Serra" });
  await setPlan(W.workspace_id, "smart");
  await grantConsent(owner.user.id);
});

afterAll(async () => {
  await pool.end();
});

describe("Código de vínculo", () => {
  it("só membros geram; o código não é legível pela pessoa e é guardado como hash", async () => {
    const { data: code, error } = await owner.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    expect(error).toBeNull();
    expect(code).toMatch(/^\d{6}$/);
    const { data: rows } = await owner.client.from("whatsapp_link_codes").select("*");
    expect(rows).toEqual([]);
    const db = await pool.query("select code_hash from public.whatsapp_link_codes where user_id = $1", [owner.user.id]);
    expect(db.rows[0].code_hash).not.toContain(code);
    const other = await stranger.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    expect(other.error?.message).toContain("forbidden");
  });

  it("usuários comuns não conseguem consumir códigos (somente o servidor)", async () => {
    const { error } = await owner.client.rpc("consume_whatsapp_link_code", { p_phone: rand(), p_code: "123456" });
    expect(error).not.toBeNull();
  });

  it("uso único, código novo invalida o anterior e bloqueia após 5 erros", async () => {
    const { data: c1 } = await owner.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    const { data: c2 } = await owner.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    const phone = rand();
    if (c1 !== c2) expect((await admin.rpc("consume_whatsapp_link_code", { p_phone: phone, p_code: c1! })).data).toBeNull();
    const ok = await admin.rpc("consume_whatsapp_link_code", { p_phone: phone, p_code: c2! });
    expect(ok.data).toMatch(/^[0-9a-f-]{36}$/);
    expect((await admin.rpc("consume_whatsapp_link_code", { p_phone: rand(), p_code: c2! })).data).toBeNull();

    const brute = rand();
    for (let i = 0; i < 5; i++) await admin.rpc("consume_whatsapp_link_code", { p_phone: brute, p_code: "000000" });
    const blocked = await admin.rpc("consume_whatsapp_link_code", { p_phone: brute, p_code: "000000" });
    expect(blocked.error?.message).toContain("rate_limited");

    // auditoria sem o número completo
    const audit = await pool.query("select after_data from public.audit_logs where entity = 'whatsapp_links' and entity_id = $1", [ok.data]);
    expect(JSON.stringify(audit.rows[0].after_data)).not.toContain(phone);
    await pool.query("delete from public.whatsapp_links where id = $1", [ok.data]);
  });
});

describe("Fila e conversa", () => {
  const phone = rand();

  it("número desconhecido recebe instruções; código conecta; comandos funcionam", async () => {
    const w1 = await inbound(phone, { text: "oi" });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w1))[0])).toContain("ainda não está conectado");

    const { data: code } = await owner.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    const w2 = await inbound(phone, { text: `Conectar ${code}` });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w2))[0])).toContain("conectado à sua conta");

    const { data: links } = await owner.client.from("whatsapp_links").select("id, phone, active_project_id");
    expect(links).toHaveLength(1);
    expect(links![0].active_project_id).toBe(W.project_id);

    const w3 = await inbound(phone, { text: "minhas obras" });
    const w4 = await inbound(phone, { text: "obra atual" });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w3))[0])).toContain("1. Casa da Serra ← atual");
    expect(textOf((await repliesTo(w4))[0])).toContain("Casa da Serra");
  });

  it("mensagem livre gera ação pendente com botões; nada é gravado até confirmar", async () => {
    const w = await inbound(phone, { text: "paguei 350 de areia no pix" });
    await processor.runWhatsAppWorker(deps());
    const out = await repliesTo(w);
    expect(textOf(out[0])).toBe("Preparei a despesa de *R$ 350,00*.");
    const card = out[1];
    expect(card.type).toBe("interactive");
    const buttons = card.type === "interactive" ? card.interactive.action.buttons : [];
    expect(buttons.map((b) => b.reply.title)).toEqual(["Confirmar", "Cancelar"]);

    const before = await pool.query("select count(*)::int n from public.financial_entries where description = $1", [DESC]);
    expect(before.rows[0].n).toBe(0);

    const pend = await pool.query("select channel from public.ai_pending_actions where user_id = $1 and status = 'pending'", [owner.user.id]);
    expect(pend.rows[0].channel).toBe("whatsapp");

    const wc = await inbound(phone, { buttonId: buttons[0].reply.id });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(wc))[0])).toContain("Registrado");
    const after = await pool.query("select source from public.financial_entries where description = $1", [DESC]);
    expect(after.rows).toEqual([{ source: "whatsapp" }]);

    // mesmo botão de novo: não duplica
    const again = await inbound(phone, { buttonId: buttons[0].reply.id });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(again))[0])).toMatch(/expirou ou já foi encerrada|Registrado/);
    const count = await pool.query("select count(*)::int n from public.financial_entries where description = $1", [DESC]);
    expect(count.rows[0].n).toBe(1);
  });

  it("'cancelar' por texto cancela a única ação pendente", async () => {
    await inbound(phone, { text: "comprei areia" });
    await processor.runWhatsAppWorker(deps());
    const w = await inbound(phone, { text: "Cancelar" });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w))[0])).toContain("Cancelado");
    const n = await pool.query("select count(*)::int n from public.ai_pending_actions where user_id = $1 and status = 'pending'", [owner.user.id]);
    expect(n.rows[0].n).toBe(0);
  });

  it("botão forjado com hash diferente não confirma nada", async () => {
    await inbound(phone, { text: "mais areia" });
    await processor.runWhatsAppWorker(deps());
    const { rows } = await pool.query("select id from public.ai_pending_actions where user_id = $1 and status = 'pending'", [owner.user.id]);
    const w = await inbound(phone, { buttonId: `confirm:${rows[0].id}:${"0".repeat(32)}` });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w))[0])).not.toContain("Registrado");
    const st = await pool.query("select status from public.ai_pending_actions where id = $1", [rows[0].id]);
    expect(st.rows[0].status).toBe("pending");
  });

  it("outra pessoa não vê nem altera o vínculo; a pessoa só troca a obra", async () => {
    const { data } = await stranger.client.from("whatsapp_links").select("id");
    expect(data).toEqual([]);
    const { data: mine } = await owner.client.from("whatsapp_links").select("id").single();
    const { error } = await owner.client.from("whatsapp_links").update({ phone: "5511000000000" }).eq("id", mine!.id);
    expect(error).not.toBeNull();
    const other = await onboard(stranger.user, { project_name: "Obra alheia" });
    const { error: e2 } = await owner.client.from("whatsapp_links").update({ active_project_id: other.project_id }).eq("id", mine!.id);
    expect(e2).not.toBeNull();
  });

  it("'desconectar' remove o vínculo", async () => {
    const w = await inbound(phone, { text: "desconectar" });
    await processor.runWhatsAppWorker(deps());
    expect(textOf((await repliesTo(w))[0])).toContain("desconectado");
    const { data } = await owner.client.from("whatsapp_links").select("id");
    expect(data).toEqual([]);
  });
});

describe("Confiabilidade", () => {
  it("dedupe por wamid", async () => {
    const rows = [{ wamid: "wamid.dup.1", phone: rand(), message_type: "text", body: { text: "oi" } }];
    await admin.from("whatsapp_inbound").upsert(rows, { onConflict: "wamid", ignoreDuplicates: true });
    await admin.from("whatsapp_inbound").upsert(rows, { onConflict: "wamid", ignoreDuplicates: true });
    const n = await pool.query("select count(*)::int n from public.whatsapp_inbound where wamid = 'wamid.dup.1'");
    expect(n.rows[0].n).toBe(1);
    await processor.runWhatsAppWorker(deps());
  });

  it("falha gera nova tentativa com espera e vira 'dead' após 5", async () => {
    const phone = rand();
    const { data: code } = await owner.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    await admin.rpc("consume_whatsapp_link_code", { p_phone: phone, p_code: code! });
    const w = await inbound(phone, { text: "minhas obras" });
    const failing = deps({ openSession: async () => { throw new Error("boom"); } });
    await processor.runWhatsAppWorker(failing);
    let r = await pool.query("select status, attempts, next_attempt_at > now() as later from public.whatsapp_inbound where wamid = $1", [w]);
    expect(r.rows[0]).toEqual({ status: "failed", attempts: 1, later: true });

    for (let i = 0; i < 4; i++) {
      await pool.query("update public.whatsapp_inbound set next_attempt_at = now() where wamid = $1", [w]);
      await processor.runWhatsAppWorker(failing);
    }
    r = await pool.query("select status, attempts from public.whatsapp_inbound where wamid = $1", [w]);
    expect(r.rows[0]).toEqual({ status: "dead", attempts: 5 });
    await pool.query("delete from public.whatsapp_links where phone = $1", [phone]);
  });

  it("envio: sem credenciais nada sai; com envio simulado marca como enviado ou descarta erro definitivo", async () => {
    const queued = await pool.query("select count(*)::int n from public.whatsapp_outbound where status = 'queued'");
    expect(queued.rows[0].n).toBeGreaterThan(0);

    let calls = 0;
    await processor.runWhatsAppWorker(deps({ canSend: () => true, send: async () => (calls++ === 0 ? { ok: false, retryable: false, error: "http_400:131047" } : { ok: true, id: "wamid.out" }) }));
    const st = await pool.query("select status, count(*)::int n from public.whatsapp_outbound group by status order by status");
    const by = Object.fromEntries(st.rows.map((r) => [r.status, r.n]));
    expect(by.dead).toBe(1);
    expect(by.done).toBe(calls - 1);
    expect(by.queued ?? 0).toBe(0);
  });
});

describe("Membro removido", () => {
  it("vínculo some junto com a participação no workspace", async () => {
    const member = await signedClient("membro-wa");
    await addMember(W.workspace_id, member.user, "collaborator");
    const { data: code } = await member.client.rpc("create_whatsapp_link_code", { p_workspace: W.workspace_id });
    const phone = rand();
    await admin.rpc("consume_whatsapp_link_code", { p_phone: phone, p_code: code! });
    await pool.query("delete from public.workspace_members where workspace_id = $1 and user_id = $2", [W.workspace_id, member.user.id]);
    const n = await pool.query("select count(*)::int n from public.whatsapp_links where phone = $1", [phone]);
    expect(n.rows[0].n).toBe(0);
  });
});
