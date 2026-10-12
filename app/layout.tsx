import type { Metadata } from "next";
import "./globals.css";
import "./activation.css";

export const metadata: Metadata = {
  title: "Sabor da Casa — Peça online",
  description: "Cardápio e pedidos online do Sabor da Casa.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
