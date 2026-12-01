import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  openGraph: { type: "website", locale: "pt_BR", siteName: "Obraí" },
  twitter: { card: "summary_large_image" },
  title: { default: "Obraí — Você constrói. A gente organiza.", template: "%s · Obraí" },
  description:
    "Gestão inteligente de obras para quem está à frente da própria construção: gastos, orçamento, compras, equipe e assistente no WhatsApp.",
  applicationName: "Obraí",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Obraí", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#146B50" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1311" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
