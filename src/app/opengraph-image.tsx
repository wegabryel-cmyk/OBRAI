import { ImageResponse } from "next/og";

export const alt = "Obraí — Você constrói. A gente organiza.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#103d32", color: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 28, background: "#146B50", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56 }}>⌂</div>
          <div style={{ fontSize: 72, fontWeight: 700 }}>Obraí</div>
        </div>
        <div style={{ marginTop: 40, fontSize: 56, fontWeight: 600, lineHeight: 1.15 }}>Você constrói. A gente organiza.</div>
        <div style={{ marginTop: 24, fontSize: 30, color: "#cfe9df" }}>Gastos, compras, equipe e cronograma da sua obra, sem planilhas.</div>
      </div>
    ),
    { ...size },
  );
}
