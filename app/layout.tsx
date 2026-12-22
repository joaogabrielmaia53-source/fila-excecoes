import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "Fila de exceções", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header>
          <strong>Fila de exceções</strong>
          <nav><Link href="/">Hoje</Link><Link href="/causas">Causas</Link></nav>
          <span className="ref">Data de referência: 30/09/2026 · dados sintéticos</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
