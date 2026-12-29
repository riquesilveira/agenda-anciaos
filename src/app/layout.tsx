import type { Metadata, Viewport } from "next";
import "./globals.css";
import { VersaoNova } from "@/components/versao-nova";
import { CapturaInstalacao } from "@/components/instalar-app";

export const metadata: Metadata = {
  title: "7Líder",
  description: "Programações da Associação, do distrito e da igreja num só calendário.",
  applicationName: "7Líder",
  appleWebApp: { capable: true, title: "7Líder", statusBarStyle: "default" },
  icons: {
    // Aba do navegador: versão própria para tamanho pequeno (só o 7); 192 px para quem pede maior.
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icones/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icones/apple-touch-icon.png", sizes: "180x180" }],
  },
};

// viewportFit "cover": no iPhone, permite respeitar a barrinha inferior (safe-area).
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4f46e5", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <CapturaInstalacao />
        <VersaoNova />
        {children}
      </body>
    </html>
  );
}
