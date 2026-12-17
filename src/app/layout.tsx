import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OfertaFalada — Vídeos de ofertas narrados para o seu comércio",
  description:
    "Envie o folheto pronto e receba um vídeo de ofertas de 10 segundos com locutor de IA, pronto para o Status do WhatsApp e Instagram Reels.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-[var(--bg)] text-[var(--text)] antialiased">{children}</body>
    </html>
  );
}
