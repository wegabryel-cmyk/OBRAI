/**
 * Dinheiro em centavos inteiros. Nunca use ponto flutuante para valores financeiros.
 * Conversões de texto são feitas por manipulação de string, sem parseFloat.
 */
export type Cents = number;

const MAX_CENTS = 99_999_999_999_99; // R$ 99 bilhões — limite de sanidade (cabe em Number com segurança)

/**
 * Converte texto digitado pelo usuário em centavos.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 1.234", "0,5". Retorna null se inválido.
 */
export function parseBRL(input: string | number | null | undefined): Cents | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isInteger(input)) return null; // números com casas decimais devem vir como texto
    return input * 100;
  }
  let s = input.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!s) return null;
  let negative = false;
  if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  if (!/^[\d.,]+$/.test(s)) return null;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart: string;
  let decPart = "";
  if (lastComma > -1 && lastComma > lastDot) {
    // vírgula é o separador decimal (padrão brasileiro)
    intPart = s.slice(0, lastComma).replace(/\./g, "");
    decPart = s.slice(lastComma + 1);
  } else if (lastDot > -1 && lastComma === -1) {
    // somente pontos: "1234.56" (decimal) ou "1.234" / "1.234.567" (milhar)
    const parts = s.split(".");
    const tail = parts[parts.length - 1] ?? "";
    if (parts.length === 2 && tail.length !== 3) {
      intPart = parts[0] ?? "";
      decPart = tail;
    } else {
      intPart = parts.join("");
    }
  } else if (lastDot > lastComma && lastComma > -1) {
    // formato "1,234.56"
    intPart = s.slice(0, lastDot).replace(/,/g, "");
    decPart = s.slice(lastDot + 1);
  } else {
    intPart = s;
  }
  if (intPart.includes(",") || intPart.includes(".")) return null;
  if (decPart.length > 2 || /[^\d]/.test(decPart)) return null;
  if (intPart === "") intPart = "0";
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null;
  return negative ? -cents : cents;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: Cents | bigint | string | null | undefined): string {
  if (cents === null || cents === undefined) return brl.format(0);
  const n = typeof cents === "number" ? cents : Number(cents);
  // Formata a partir de reais inteiros + centavos para evitar erros de arredondamento
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const reais = Math.trunc(abs / 100);
  const cent = abs % 100;
  const formatted = brl.format(reais).replace(/,00$/, "," + String(cent).padStart(2, "0"));
  return sign + formatted;
}

/** Valor para preencher um campo de formulário ("1234,56"). */
export function centsToInput(cents: Cents | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  const abs = Math.abs(cents);
  return `${cents < 0 ? "-" : ""}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/** Percentual inteiro (0-100+) de part/total, arredondado para baixo. Retorna null se total = 0. */
export function percent(part: Cents, total: Cents): number | null {
  if (!total) return null;
  return Math.floor((part * 100) / total);
}

/** Divide um total em N parcelas exatas; o resto vai para a primeira (igual ao banco). */
export function splitInstallments(total: Cents, n: number): Cents[] {
  if (!Number.isInteger(total) || !Number.isInteger(n) || n < 1) throw new Error("parâmetros inválidos");
  const base = Math.trunc(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i === 0 ? rest : 0));
}
