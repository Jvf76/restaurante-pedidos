import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gestor — Sabor da Casa",
  description: "Aplicativo de gestão do restaurante.",
  manifest: "/gestor/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Sabor Gestor", statusBarStyle: "black-translucent" },
};

export default function GestorLayout({children}:{children:React.ReactNode}){return children}
