import { describe, expect, it } from "vitest";
import { isValidCNPJ, isValidCPF, isValidCpfCnpj } from "./document";
import { verifyWebhookToken } from "./webhook";

describe("CPF/CNPJ", () => {
  it("valida dígitos verificadores", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("529.982.247-24")).toBe(false);
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(isValidCNPJ("11.222.333/0001-81")).toBe(true);
    expect(isValidCNPJ("11.222.333/0001-80")).toBe(false);
    expect(isValidCpfCnpj("12345")).toBe(false);
  });
});

describe("token do webhook", () => {
  it("compara em tempo constante e exige token configurado", () => {
    expect(verifyWebhookToken("abc123456789xyz0", "abc123456789xyz0")).toBe(true);
    expect(verifyWebhookToken("abc123456789xyz1", "abc123456789xyz0")).toBe(false);
    expect(verifyWebhookToken(null, "abc123456789xyz0")).toBe(false);
    expect(verifyWebhookToken("", "")).toBe(false);
  });
});
