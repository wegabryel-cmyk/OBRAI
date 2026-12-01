import { describe, expect, it } from "vitest";
import { signForTest, verifyMetaSignature } from "./signature";
import { parseWebhookPayload } from "./parse";
import { cancelButtonId, confirmButtonId, parseButtonId, parseCommand, pickProject } from "./commands";

const SECRET = "segredo-de-teste";

describe("assinatura da Meta", () => {
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  it("aceita a assinatura correta", () => {
    expect(verifyMetaSignature(body, signForTest(body, SECRET), SECRET)).toBe(true);
  });
  it("rejeita corpo alterado, segredo errado, cabeçalho ausente ou malformado", () => {
    const sig = signForTest(body, SECRET);
    expect(verifyMetaSignature(body + " ", sig, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sig, "outro")).toBe(false);
    expect(verifyMetaSignature(body, null, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, "sha1=abc", SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sig, "")).toBe(false);
  });
});

const wrap = (messages: unknown[]) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", messages } }] }],
});

describe("payload do webhook", () => {
  it("extrai texto, botões e mídia", () => {
    const msgs = parseWebhookPayload(
      wrap([
        { id: "wamid.1", from: "5511999990000", type: "text", text: { body: "Paguei 350 de areia" } },
        { id: "wamid.2", from: "5511999990000", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "cancel:x", title: "Cancelar" } } },
        { id: "wamid.3", from: "5511999990000", type: "audio", audio: { id: "m1" } },
        { id: "wamid.4", from: "abc", type: "text", text: { body: "inválido" } },
      ]),
    );
    expect(msgs).toEqual([
      { wamid: "wamid.1", phone: "5511999990000", type: "text", text: "Paguei 350 de areia" },
      { wamid: "wamid.2", phone: "5511999990000", type: "button", buttonId: "cancel:x" },
      { wamid: "wamid.3", phone: "5511999990000", type: "media", mediaType: "audio" },
    ]);
  });
  it("ignora status de entrega e payloads de outros produtos", () => {
    expect(parseWebhookPayload({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { statuses: [{ id: "x" }] } }] }] })).toEqual([]);
    expect(parseWebhookPayload({ object: "page", entry: [] })).toEqual([]);
    expect(parseWebhookPayload(null)).toEqual([]);
  });
});

describe("comandos", () => {
  it("reconhece código de vínculo", () => {
    expect(parseCommand("Conectar 123456", true)).toEqual({ kind: "link", code: "123456" });
    expect(parseCommand("123456", false)).toEqual({ kind: "link", code: "123456" });
    // número vinculado: 6 dígitos soltos vão para o assistente (pode ser um valor)
    expect(parseCommand("150000", true)).toEqual({ kind: "free", text: "150000" });
  });
  it("reconhece comandos com acentos e maiúsculas", () => {
    expect(parseCommand("MENU", true).kind).toBe("menu");
    expect(parseCommand("Minhas obras", true).kind).toBe("projects");
    expect(parseCommand("obra atual?", true).kind).toBe("current");
    expect(parseCommand("Trocar obra 2", true)).toEqual({ kind: "switch", arg: "2" });
    expect(parseCommand("Não", true).kind).toBe("cancel");
    expect(parseCommand("confirmar", true).kind).toBe("confirm");
    expect(parseCommand("desconectar", true).kind).toBe("disconnect");
    expect(parseCommand("Paguei 200 de cimento", true)).toEqual({ kind: "free", text: "Paguei 200 de cimento" });
  });
  it("escolhe obra por número ou nome único", () => {
    const ps = [{ id: "a", name: "Casa da Praia" }, { id: "b", name: "Reforma Cozinha" }, { id: "c", name: "Casa do Campo" }];
    expect(pickProject(ps, "2")?.id).toBe("b");
    expect(pickProject(ps, "cozinha")?.id).toBe("b");
    expect(pickProject(ps, "casa")).toBeNull();
    expect(pickProject(ps, "9")).toBeNull();
  });
  it("botões carregam id e hash da versão exibida", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const hash = "0123456789abcdef0123456789abcdef";
    expect(parseButtonId(confirmButtonId(id, hash))).toEqual({ action: "confirm", id, hash });
    expect(parseButtonId(cancelButtonId(id))).toEqual({ action: "cancel", id });
    expect(parseButtonId("confirm:x:y")).toBeNull();
  });
});
