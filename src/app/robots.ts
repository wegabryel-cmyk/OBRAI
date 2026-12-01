import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  // Área logada, painel e APIs não devem ser indexados
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/inicio", "/obras", "/financeiro", "/mais", "/assistente", "/notificacoes", "/onboarding", "/convite", "/auth"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
