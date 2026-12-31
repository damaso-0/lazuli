import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = { title: "Lazuli no Next.js" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <nav>
          <Link href="/">Exemplo</Link>
          <Link href="/servidor" prefetch={false}>Servidor</Link>
          <Link href="/navegador">Navegador</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
