import { describe, expect, it } from "vitest";
import { diffDays, ganttLayout, isDueSoon, monthGrid } from "./timeline";

describe("cronograma", () => {
  it("calcula diferença de dias", () => {
    expect(diffDays("2026-01-30", "2026-02-09")).toBe(10);
  });
  it("posiciona barras do Gantt na janela", () => {
    const { start, end, bars } = ganttLayout([
      { id: "a", start_date: "2026-01-01", due_date: "2026-01-10" },
      { id: "b", start_date: "2026-01-11", due_date: "2026-01-20" },
      { id: "c", start_date: null, due_date: null },
    ]);
    expect([start, end]).toEqual(["2026-01-01", "2026-01-20"]);
    expect(bars.map((b) => [b.id, b.left, b.width])).toEqual([
      ["a", 0, 50],
      ["b", 50, 50],
    ]);
  });
  it("monta o calendário começando na segunda", () => {
    const g = monthGrid(2026, 12); // 1/12/2026 é terça
    expect(g[0]![0]).toBe("2026-11-30");
    expect(g.flat()).toContain("2026-12-31");
  });
  it("identifica entregas próximas", () => {
    expect(isDueSoon({ due_date: "2026-12-05", status: "in_progress" }, "2026-12-01")).toBe(true);
    expect(isDueSoon({ due_date: "2026-12-05", status: "done" }, "2026-12-01")).toBe(false);
    expect(isDueSoon({ due_date: "2026-11-30", status: "in_progress" }, "2026-12-01")).toBe(false);
  });
});
