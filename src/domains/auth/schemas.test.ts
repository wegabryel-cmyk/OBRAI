import { describe, expect, it } from "vitest";
import { safeNext, signUpSchema } from "./schemas";

describe("safeNext (open redirect)", () => {
  it.each([
    ["/obras", "/obras"],
    ["//evil.com", "/inicio"],
    ["https://evil.com", "/inicio"],
    ["/\\evil.com", "/inicio"],
    [null, "/inicio"],
  ])("%s -> %s", (input, out) => expect(safeNext(input)).toBe(out));
});

describe("signUpSchema", () => {
  it("exige aceite dos termos e senha forte", () => {
    const r = signUpSchema.safeParse({ full_name: "Ana", email: "a@b.com", password: "abc" });
    expect(r.success).toBe(false);
    const ok = signUpSchema.safeParse({ full_name: "Ana", email: "A@B.com ", password: "senha123", accept_terms: "on" });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.email).toBe("a@b.com");
  });
});
