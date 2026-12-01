import { describe, expect, it } from "vitest";
import { importFingerprint, mapRows, parseCSV, parseDateBR } from "./import";

describe("parseCSV", () => {
  it("lê CSV com ponto e vírgula, aspas e BOM", () => {
    const t = '﻿Data;Descrição;Valor\n01/11/2026;"Cimento; 10 sacos";"1.234,50"\r\n02/11/2026;Areia;300\n';
    expect(parseCSV(t)).toEqual([
      ["Data", "Descrição", "Valor"],
      ["01/11/2026", "Cimento; 10 sacos", "1.234,50"],
      ["02/11/2026", "Areia", "300"],
    ]);
  });
  it("detecta vírgula como separador e aspas escapadas", () => {
    expect(parseCSV('a,b\n"x ""y""",2')).toEqual([["a", "b"], ['x "y"', "2"]]);
  });
});

describe("parseDateBR", () => {
  it.each([
    ["31/12/2026", "2026-12-31"],
    ["1/2/26", "2026-02-01"],
    ["2026-03-05", "2026-03-05"],
    ["31/02/2026", null],
    ["ontem", null],
  ])("%s → %s", (i, o) => expect(parseDateBR(i)).toBe(o));
});

describe("mapRows", () => {
  it("mapeia colunas por nome e valida linhas", () => {
    const { rows, missing } = mapRows([
      ["Data", "Histórico", "Valor (R$)", "Categoria", "Loja", "Pago?"],
      ["10/11/2026", "Tijolos", "-2.500,00", "Materiais", "Depósito X", "não"],
      ["xx", "", "abc", "", "", ""],
    ]);
    expect(missing).toEqual([]);
    expect(rows[0]).toMatchObject({ date: "2026-11-10", description: "Tijolos", amount_cents: 250_000, category: "Materiais", supplier: "Depósito X", paid: false, errors: [] });
    expect(rows[1]!.errors).toEqual(["Data inválida", "Descrição vazia", "Valor inválido"]);
  });
  it("informa colunas obrigatórias ausentes", () => {
    expect(mapRows([["Nome", "Quantidade"]]).missing).toEqual(["data", "descrição", "valor"]);
  });
  it("gera a mesma impressão digital para linhas equivalentes", () => {
    const a = importFingerprint("p", { date: "2026-01-01", amount_cents: 100, description: "Cimento  CP II" });
    const b = importFingerprint("p", { date: "2026-01-01", amount_cents: 100, description: "cimento cp ii" });
    expect(a).toBe(b);
  });
});
