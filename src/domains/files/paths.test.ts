import { describe, expect, it } from "vitest";
import { buildPath, isValidPath } from "./paths";

const ws = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";

describe("caminhos de arquivos", () => {
  it("monta e valida caminho do próprio workspace", () => {
    const p = buildPath(ws, null, "receipts", "image/jpeg", id);
    expect(() => buildPath(ws, null, "receipts", "application/x-msdownload", id)).toThrow();
    expect(p).toBe(`${ws}/_/receipts/${id}.jpg`);
    expect(isValidPath(p, ws, "receipts")).toBe(true);
  });
  it("rejeita outro workspace, path traversal e tipo errado", () => {
    expect(isValidPath(`${other}/_/receipts/${id}.jpg`, ws)).toBe(false);
    expect(isValidPath(`${ws}/../${other}/receipts/${id}.jpg`, ws)).toBe(false);
    expect(isValidPath(`${ws}/_/covers/${id}.jpg`, ws, "receipts")).toBe(false);
    expect(isValidPath(`${ws}/_/receipts/${id}.exe`, ws)).toBe(false);
  });
});
