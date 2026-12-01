import { parseBRL } from "@/domains/money/money";

/**
 * Importação de planilhas (CSV exportado do Excel/Google Planilhas).
 * Funções puras: usadas no navegador (prévia) e revalidadas no servidor.
 */

export const IMPORT_MAX_ROWS = 500;

export type ImportRow = {
  line: number;
  date: string | null; // YYYY-MM-DD
  description: string;
  amount_cents: number | null;
  category: string;
  supplier: string;
  paid: boolean;
  due_date: string | null;
  errors: string[];
};

/** Lê CSV com separador ; ou , (detectado na 1ª linha), aspas e quebras de linha dentro de aspas. */
export function parseCSV(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

const HEADERS: Record<keyof Omit<ImportRow, "line" | "errors" | "amount_cents"> | "amount", string[]> = {
  date: ["data", "date", "data da compra", "data do gasto", "competencia"],
  description: ["descricao", "historico", "item", "o que foi", "description", "produto"],
  amount: ["valor", "valor (r$)", "valor r$", "total", "amount", "preco"],
  category: ["categoria", "tipo de gasto", "category", "grupo"],
  supplier: ["fornecedor", "loja", "onde", "supplier", "favorecido"],
  paid: ["pago", "situacao", "status", "pago?"],
  due_date: ["vencimento", "data de vencimento", "due date"],
};

export type ColumnMap = Partial<Record<keyof typeof HEADERS, number>>;

export function detectColumns(header: string[]): ColumnMap {
  const map: ColumnMap = {};
  header.forEach((h, i) => {
    const n = normalize(h);
    for (const [key, names] of Object.entries(HEADERS) as [keyof typeof HEADERS, string[]][]) {
      if (map[key] === undefined && names.includes(n)) map[key] = i;
    }
  });
  return map;
}

/** Aceita 31/12/2026, 31/12/26, 2026-12-31 e 31-12-2026. */
export function parseDateBR(input: string): string | null {
  const s = input.trim();
  let y: number, m: number, d: number;
  let mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (mt) [y, m, d] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  else if ((mt = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) {
    [d, m, y] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
    if (y < 100) y += 2000;
  } else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (y < 2000 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parsePaid(v: string | undefined): boolean {
  if (v === undefined) return true; // planilhas de gastos normalmente registram o que já foi pago
  const n = normalize(v);
  if (!n) return true;
  return ["sim", "s", "pago", "paga", "yes", "x", "ok", "quitado"].includes(n);
}

export function mapRows(table: string[][]): { rows: ImportRow[]; missing: string[] } {
  const [header, ...body] = table;
  if (!header) return { rows: [], missing: ["data", "descrição", "valor"] };
  const cols = detectColumns(header);
  const missing = [
    cols.date === undefined && "data",
    cols.description === undefined && "descrição",
    cols.amount === undefined && "valor",
  ].filter(Boolean) as string[];
  if (missing.length) return { rows: [], missing };
  const get = (r: string[], k: keyof ColumnMap) => (cols[k] === undefined ? undefined : (r[cols[k]!] ?? "").trim());
  const rows = body.slice(0, IMPORT_MAX_ROWS).map((r, i) => {
    const errors: string[] = [];
    const date = parseDateBR(get(r, "date") ?? "");
    if (!date) errors.push("Data inválida");
    const description = (get(r, "description") ?? "").slice(0, 200);
    if (description.length < 2) errors.push("Descrição vazia");
    const raw = parseBRL(get(r, "amount") ?? "");
    const amount_cents = raw === null ? null : Math.abs(raw);
    if (!amount_cents) errors.push("Valor inválido");
    const dueRaw = get(r, "due_date");
    const due_date = dueRaw ? parseDateBR(dueRaw) : null;
    if (dueRaw && !due_date) errors.push("Vencimento inválido");
    return {
      line: i + 2,
      date,
      description,
      amount_cents,
      category: (get(r, "category") ?? "").slice(0, 60),
      supplier: (get(r, "supplier") ?? "").slice(0, 120),
      paid: parsePaid(get(r, "paid")),
      due_date,
      errors,
    };
  });
  return { rows, missing };
}

/** Chave estável de deduplicação: mesma obra + data + valor + descrição = mesma linha. */
export function importFingerprint(projectId: string, r: Pick<ImportRow, "date" | "amount_cents" | "description">) {
  return [projectId, r.date, r.amount_cents, normalize(r.description).replace(/\s+/g, " ")].join("|");
}
