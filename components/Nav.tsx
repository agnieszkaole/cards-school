"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/lekcje", label: "Lekcje" },
  { href: "/zakresy", label: "Zakresy" },
  { href: "/trener", label: "Trener" },
  { href: "/postflop", label: "Postflop" },
  { href: "/equity", label: "Equity" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-line bg-panel">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3">
        <Link href="/" className="font-display text-xl font-bold whitespace-nowrap">
          <span aria-hidden className="mr-2 text-brass">♠</span>
          Szkoła Hold&apos;em
        </Link>
        {/* Na telefonie ten sam pasek jest przypięty do dołu ekranu. */}
        <nav
          aria-label="Główna nawigacja"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:pb-0"
        >
          <ul className="flex md:gap-1">
            {LINKS.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <li key={href} className="flex-1">
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-14 items-center justify-center border-t-2 px-1 text-sm font-semibold md:min-h-10 md:border-t-0 md:border-b-2 md:px-4 md:text-base ${
                      active ? "border-brass text-brass" : "border-transparent text-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
