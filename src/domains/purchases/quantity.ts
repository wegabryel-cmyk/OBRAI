/** Quantidades com até 3 casas decimais, tratadas como texto (sem ponto flutuante). Ex.: "10", "2,5", "0,125". */
export function parseQty(input: string | null | undefined): string | null {
  const s = (input ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,11}(\.\d{1,3})?$/.test(s)) return null;
  if (/^0+(\.0+)?$/.test(s)) return null;
  return s.replace(/^0+(?=\d)/, "");
}

export function formatQty(q: number | string | null | undefined): string {
  if (q === null || q === undefined) return "—";
  const s = String(q);
  const [i, d = ""] = s.split(".");
  const dec = d.replace(/0+$/, "");
  return dec ? `${i},${dec}` : (i ?? "0");
}

/** Total de uma linha em centavos: round(quantidade × preço unitário), igual ao banco. Usa aritmética inteira (milésimos). */
const K = BigInt(1000);

export function lineTotalCents(qty: string, unitCents: number): number {
  const [i, d = ""] = qty.split(".");
  const milli = BigInt(i ?? "0") * K + BigInt((d + "000").slice(0, 3));
  const prod = milli * BigInt(unitCents); // centavos × 1000
  const q = prod / K;
  const r = prod % K;
  return Number(r >= BigInt(500) ? q + BigInt(1) : q);
}

export const UNITS = ["un", "sc", "m", "m²", "m³", "kg", "t", "l", "cx", "pç", "rolo", "lata", "barra", "milheiro", "diária"] as const;

export const SHOPPING_STATUS = {
  pending: "Pendente",
  quoting: "Em cotação",
  approved: "Aprovado",
  purchased: "Comprado",
  partially_received: "Recebido em parte",
  received: "Recebido",
  cancelled: "Cancelado",
} as const;

export const PRIORITY = { low: "Baixa", normal: "Normal", high: "Alta", urgent: "Urgente" } as const;

export const PO_STATUS = { open: "Aguardando entrega", partially_received: "Entregue em parte", received: "Entregue", cancelled: "Cancelado" } as const;

/** O PostgREST aceita numeric como texto (precisão exata). Os tipos gerados dizem number; este cast documenta a escolha. */
export function numericParam(q: string): number {
  return q as unknown as number;
}
