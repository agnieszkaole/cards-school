import type { Metadata, Viewport } from "next";
import { Figtree, Zilla_Slab } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin", "latin-ext"] });
const zilla = Zilla_Slab({
  variable: "--font-zilla",
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: { default: "Szkoła Hold'em", template: "%s | Szkoła Hold'em" },
  description:
    "Nauka strategii No-Limit Texas Hold'em: zakresy preflop, trenerzy decyzji, kalkulator equity i lekcje.",
  appleWebApp: { capable: true, title: "Hold'em", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0a1410" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pl" className={`${figtree.variable} ${zilla.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col pb-16 font-sans md:pb-0">
        <a href="#tresc" className="btn btn-primary sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
          Przejdź do treści
        </a>
        <Nav />
        <main id="tresc" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:py-10">
          {children}
        </main>
        <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
          <p className="mx-auto max-w-2xl">
            Aplikacja edukacyjna. Nie używaj podczas gry online (RTA).
          </p>
          <Link href="/zrodla" className="mt-2 inline-block py-1 font-semibold underline underline-offset-4 hover:text-ink">
            Źródła i obliczenia
          </Link>
        </footer>
        <ServiceWorker />
      </body>
    </html>
  );
}
