import Link from "next/link";
import type { ReactNode } from "react";
import { PlayingCard } from "@/components/PlayingCard";
import { RangeGrid } from "@/components/RangeGrid";
import { parseCards } from "@/lib/cards";
import { getRange } from "@/lib/ranges";

const FACTORS = [
  { name: "Pozycja", text: "ilu graczy zdecyduje po Tobie" },
  { name: "Liczba graczy", text: "przy stole i w samym rozdaniu" },
  { name: "Stack", text: "liczony w big blindach" },
  { name: "Karty", text: "siła ręki i układu" },
];

function Cards({ text }: { text: string }) {
  return (
    <span aria-hidden className="flex gap-1">
      {parseCards(text).map((card) => <PlayingCard key={card} card={card} size="sm" />)}
    </span>
  );
}

function Tile({ href, title, text, children }: { href: string; title: string; text: string; children?: ReactNode }) {
  return (
    <Link href={href} className="panel group flex flex-col justify-between gap-4 p-5 transition-colors hover:border-brass">
      <span>
        <span className="block font-display text-2xl font-bold group-hover:text-brass">{title}</span>
        <span className="mt-1 block text-muted">{text}</span>
      </span>
      {children}
    </Link>
  );
}

export default function HomePage() {
  const buttonRange = getRange({ players: 9, position: "BTN", stack: 10, situation: { type: "open" } });
  return (
    <>
      <section className="felt rounded-[2rem] px-5 py-8 md:rounded-[5rem] md:px-16 md:py-12">
        <div className="flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h1 className="text-4xl font-bold md:text-5xl">Masz KJo. Grasz czy pasujesz?</h1>
            <p className="mt-4 text-lg">
              Przy 10 BB i pełnym stole: z UTG fold, z buttona all-in. Tutaj nauczysz się, od czego to
              zależy, a przy każdej odpowiedzi sprawdzisz jej źródło.
            </p>
            <Link href="/trener" className="btn btn-primary mt-6">Zagraj pierwsze rozdanie</Link>
          </div>
          <div className="flex">
            {parseCards("Ks Jh").map((card, index) => (
              <PlayingCard
                key={card}
                card={card}
                size="lg"
                dealIndex={index}
                className={index === 0 ? "-rotate-6" : "-ml-4 translate-y-1 rotate-6"}
              />
            ))}
          </div>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ink/20 pt-6 md:grid-cols-4">
          {FACTORS.map(({ name, text }) => (
            <div key={name}>
              <dt className="font-display text-lg font-bold text-brass">{name}</dt>
              <dd className="text-sm">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav aria-label="Moduły" className="mt-8 grid gap-4 md:grid-cols-3">
        <Tile href="/lekcje" title="Lekcje" text="Sześć krótkich tematów z przykładami i quizem. Dobry początek.">
          <span className="text-sm text-ink">Pozycja, stack, pule wieloosobowe, pot odds, SPR, tekstury boardu</span>
        </Tile>
        <div className="md:row-span-2 md:[&>a]:h-full grid">
          <Tile href="/zakresy" title="Zakresy" text="All-in albo fold do 15 BB: co grać każdą z 169 rąk.">
            {buttonRange && <RangeGrid range={buttonRange} compact label="Przykład: zakres all-in z buttona przy 10 BB" />}
          </Tile>
        </div>
        <Tile href="/trener" title="Trener preflop" text="Krótki stack, natychmiastowa ocena i powtórka błędów.">
          <Cards text="Ah Qd" />
        </Tile>
        <Tile href="/equity" title="Kalkulator equity" text="Twoja ręka przeciw zakresom rywali i opłacalność calla.">
          <Cards text="Qs Qc" />
        </Tile>
        <Tile href="/postflop" title="Trener postflop" text="Outy, pot odds i call przeciw all-inowi. Wszystko da się policzyć.">
          <Cards text="9h 8h 7s" />
        </Tile>
      </nav>
    </>
  );
}
