import { describe, expect, it } from "vitest";
import { onboardingSchema, toOnboardingPayload } from "./schema";

const base = {
  full_name: "Maria Souza",
  project_type: "residential_construction",
  situation: "in_progress",
  project_name: "Casa nova",
  stage_mode: "default",
} as const;

describe("onboarding", () => {
  it("aceita apenas os campos obrigatórios (começar sem opcionais)", () => {
    expect(onboardingSchema.safeParse(base).success).toBe(true);
  });

  it("converte orçamento para centavos sem float", () => {
    const d = onboardingSchema.parse({ ...base, budget: "250.000,50", area_m2: "85,5" });
    const p = toOnboardingPayload(d);
    expect(p.budget_cents).toBe(25_000_050);
    expect(p.area_m2).toBe("85.5");
  });

  it("valida datas e telefone", () => {
    const r = onboardingSchema.safeParse({ ...base, start_date: "2027-05-01", expected_end_date: "2027-01-01", phone: "abc" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("expected_end_date");
      expect(paths).toContain("phone");
    }
  });
});
