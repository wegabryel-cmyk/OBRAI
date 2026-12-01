import { describe, expect, it } from "vitest";
import { formatQty, lineTotalCents, parseQty } from "./quantity";

describe("quantidades", () => {
  it.each([
    ["10", "10"],
    ["2,5", "2.5"],
    ["0,125", "0.125"],
    ["007", "7"],
    ["0", null],
    ["-1", null],
    ["1,2345", null],
    ["abc", null],
  ])("parseQty(%s) = %s", (i, o) => expect(parseQty(i)).toBe(o));
  it("formata no padrão brasileiro", () => {
    expect(formatQty("2.500")).toBe("2,5");
    expect(formatQty(10)).toBe("10");
  });
  it("calcula total da linha sem ponto flutuante, arredondando como o banco", () => {
    expect(lineTotalCents("10", 3_890)).toBe(38_900);
    expect(lineTotalCents("2.5", 1_999)).toBe(4_998); // 4997,5 → 4998
    expect(lineTotalCents("0.333", 100)).toBe(33);
  });
});
