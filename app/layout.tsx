import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SW } from "@/components/SW";

export const metadata: Metadata = {
  title: { default: "TECH GIRL UnDF", template: "%s · TECH GIRL UnDF" },
  description: "TECH GIRL – Códigos que Incluem: Programa de Formação Tecnológica e Protagonismo Feminino (PIBEX/UnDF 2026/2027). Ambiente restrito.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.png", apple: "/brand/techgirl-mark.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#7a1f2b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="skip" href="#conteudo">Ir para o conteúdo</a>
        {children}
        <SW />
      </body>
    </html>
  );
}
