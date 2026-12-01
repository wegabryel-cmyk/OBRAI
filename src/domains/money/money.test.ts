import { describe, expect, it } from "vitest";
import { centsToInput, formatBRL, parseBRL, percent, splitInstallments } from "./money";

describe("parseBRL (cenário 20)", () => {
  it.each([
    ["1.234,56", 123456],
    ["1234,56", 123456],
    ["R$ 1.234,56", 123456],
    ["1234.56", 123456],
    ["1,234.56", 123456],
    ["1.234", 123400],
    ["1.234.567", 123456700],
    ["0,5", 50],
    [",99", 99],
    ["10", 1000],
    ["0,1", 10],
    ["-50,00", -5000],
    ["  250  ", 25000],
  ])("%s -> %d", (input, cents) => {
    expect(parseBRL(input)).toBe(cents);
  });

  it.each(["", "abc", "1,234,56", "12,345", "1.2.3,4,5", "10,999", "R$"])("rejeita %s", (input) => {
    expect(parseBRL(input)).toBeNull();
  });

  it("não sofre com erros de ponto flutuante", () => {
    // 0,1 + 0,2 em float = 0.30000000000000004
    expect((parseBRL("0,10") ?? 0) + (parseBRL("0,20") ?? 0)).toBe(30);
    expect(parseBRL("1.000.000,07")).toBe(100000007);
  });
});

describe("formatBRL", () => {
  it("formata centavos", () => {
    expect(formatBRL(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(formatBRL(5).replace(/\s/g, " ")).toBe("R$ 0,05");
    expect(formatBRL(-1000).replace(/\s/g, " ")).toBe("-R$ 10,00");
    expect(formatBRL("99").replace(/\s/g, " ")).toBe("R$ 0,99");
  });
  it("centsToInput", () => {
    expect(centsToInput(123456)).toBe("1234,56");
    expect(centsToInput(7)).toBe("0,07");
  });
});

describe("splitInstallments (cenário 8)", () => {
  it("soma sempre igual ao total", () => {
    for (const [t, n] of [
      [100000, 3],
      [1, 2],
      [999999, 7],
      [12345678, 12],
    ] as const) {
      const parts = splitInstallments(t, n);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(t);
    }
    expect(splitInstallments(100000, 3)).toEqual([33334, 33333, 33333]);
  });
});

describe("percent", () => {
  it("calcula sem float", () => {
    expect(percent(7500, 10000)).toBe(75);
    expect(percent(1, 3)).toBe(33);
    expect(percent(5, 0)).toBeNull();
  });
});
