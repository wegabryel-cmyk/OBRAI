export const DOCUMENT_CATEGORIES = {
  architectural: "Projeto arquitetônico",
  structural: "Projeto estrutural",
  electrical: "Projeto elétrico",
  plumbing: "Projeto hidráulico",
  contract: "Contrato",
  permit: "Alvará",
  art_rrt: "ART / RRT",
  invoice: "Nota fiscal",
  receipt: "Recibo",
  quote: "Orçamento",
  proof: "Comprovante",
  photo: "Fotografia",
  warranty: "Garantia",
  manual: "Manual",
  video: "Vídeo",
  audio: "Áudio",
  other: "Outros",
} as const;
export type DocumentCategory = keyof typeof DOCUMENT_CATEGORIES;

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} GB`;
}
