import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const pages: [string, number][] = [["/", 1], ["/funcionalidades", 0.8], ["/planos", 0.8], ["/sobre", 0.5], ["/ajuda", 0.6], ["/contato", 0.4], ["/termos", 0.3], ["/privacidade", 0.3], ["/cadastro", 0.7]];
  return pages.map(([path, priority]) => ({ url: `${base}${path}`, changeFrequency: "monthly", priority }));
}
