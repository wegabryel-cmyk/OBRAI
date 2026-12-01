/** Funções puras do cronograma (sem dependência de framework). Datas no formato YYYY-MM-DD. */

export const TASK_STATUS = {
  not_started: "Não iniciada",
  in_progress: "Em andamento",
  blocked: "Bloqueada",
  done: "Concluída",
  cancelled: "Cancelada",
} as const;
export type TaskStatus = keyof typeof TASK_STATUS;

const DAY = 86_400_000;
export const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);
export const diffDays = (a: string, b: string) => toDay(b) - toDay(a);

export type Barable = { id: string; start_date: string | null; due_date: string | null };

/** Posição das barras do Gantt simplificado (em % da janela). Tarefas sem datas ficam de fora. */
export function ganttLayout<T extends Barable>(tasks: T[]) {
  const dated = tasks.filter((t) => t.start_date || t.due_date);
  if (!dated.length) return { start: null, end: null, bars: [] as (T & { left: number; width: number })[] };
  const s = Math.min(...dated.map((t) => toDay((t.start_date ?? t.due_date)!)));
  const e = Math.max(...dated.map((t) => toDay((t.due_date ?? t.start_date)!)));
  const span = Math.max(e - s + 1, 1);
  const bars = dated.map((t) => {
    const a = toDay((t.start_date ?? t.due_date)!);
    const b = toDay((t.due_date ?? t.start_date)!);
    return { ...t, left: ((a - s) / span) * 100, width: Math.max(((b - a + 1) / span) * 100, 1) };
  });
  return { start: fromDay(s), end: fromDay(e), bars };
}

/** Grade do calendário mensal (semanas começando na segunda). */
export function monthGrid(year: number, month: number): string[][] {
  const first = toDay(`${year}-${String(month).padStart(2, "0")}-01`);
  const dow = (new Date(first * DAY).getUTCDay() + 6) % 7;
  const start = first - dow;
  const weeks: string[][] = [];
  for (let w = 0; w < 6; w++) {
    const week = Array.from({ length: 7 }, (_, i) => fromDay(start + w * 7 + i));
    if (w > 3 && !week.some((d) => d.slice(5, 7) === String(month).padStart(2, "0"))) break;
    weeks.push(week);
  }
  return weeks;
}

/** Entregas próximas: prazo nos próximos N dias e ainda abertas. */
export function isDueSoon(t: { due_date: string | null; status: string }, today: string, days = 7) {
  if (!t.due_date || t.status === "done" || t.status === "cancelled") return false;
  const d = diffDays(today, t.due_date);
  return d >= 0 && d <= days;
}
