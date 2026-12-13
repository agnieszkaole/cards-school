import type { Metadata } from "next";
import type { ReactNode } from "react";
import { UnverifiedBadge } from "@/components/SourceNote";
import { PageHeader } from "@/components/ui";
import { LESSONS, lessonSources } from "@/lib/lessons";
import { RANGE_FILES } from "@/lib/ranges";
import { SOURCES, SOURCE_TYPE_LABEL, type Source, type SourceId } from "@/lib/sources";

export const metadata: Metadata = { title: "Źródła" };

/** Moduły poza lekcjami, które korzystają z danego źródła. */
const MODULES: Partial<Record<SourceId, string[]>> = {
  math: ["Trener preflop", "Trener postflop", "Kalkulator equity"],
  equity: ["Zakresy", "Trener preflop", "Trener postflop", "Kalkulator equity"],
  nash: ["Zakresy", "Trener preflop"],
  mit: ["Trener postflop (zakresy rywala)"],
  walkerRule: ["Trener postflop"],
  walkerImplied: ["Trener postflop"],
};

function Entry({ source, uses, children }: { source: Source; uses: string[]; children: ReactNode }) {
  return (
    <li className="py-5">
      <p className="text-sm font-semibold text-brass">{SOURCE_TYPE_LABEL[source.type]}</p>
      <h3 className="mt-0.5 text-xl font-bold">
        {source.url ? (
          <a href={source.url} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-brass">
            {source.title}
          </a>
        ) : source.title}
      </h3>
      <p className="text-muted">
        {[source.author, source.chapter, source.page && `s. ${source.page}`].filter(Boolean).join(", ")}
      </p>
      <div className="mt-2 space-y-1">{children}</div>
      <p className="mt-2 text-sm"><span className="text-muted">Gdzie używane:</span> {uses.join(", ")}</p>
    </li>
  );
}

export default function SourcesPage() {
  const entries = (Object.keys(SOURCES) as SourceId[]).map((id) => ({
    id,
    uses: [
      ...(MODULES[id] ?? []),
      ...LESSONS.filter((lesson) => lessonSources(lesson).includes(id)).map(({ title }) => `lekcja „${title}”`),
    ],
  })).filter(({ uses }) => uses.length > 0);
  const computed = entries.filter(({ id }) => SOURCES[id].type === "math");
  const published = entries.filter(({ id }) => SOURCES[id].type !== "math");
  // Wynik obliczeń jest już na liście powyżej, więc tu zostają tylko pliki wgrane przez użytkownika.
  const uploaded = RANGE_FILES.filter(({ source }) => source.type !== "math");

  return (
    <div className="max-w-3xl">
      <PageHeader title="Źródła">
        <p>
          Każda zasada i każdy zakres w aplikacji wynika z obliczeń albo z publikacji z tej listy.
          Treści z artykułów streszczamy własnymi słowami.
        </p>
      </PageHeader>

      <h2 className="text-2xl font-bold">Obliczenia</h2>
      <ul className="divide-y divide-line">
        {computed.map(({ id, uses }) => (
          <Entry key={id} source={SOURCES[id]} uses={uses}>
            <p>{SOURCES[id].covers}</p>
            {SOURCES[id].note && <p className="text-sm text-muted">{SOURCES[id].note}</p>}
          </Entry>
        ))}
      </ul>

      <h2 className="mt-8 text-2xl font-bold">Publikacje</h2>
      <ul className="divide-y divide-line">
        {published.map(({ id, uses }) => (
          <Entry key={id} source={SOURCES[id]} uses={uses}>
            <p>{SOURCES[id].covers}</p>
            {SOURCES[id].note && <p className="text-sm text-muted">{SOURCES[id].note}</p>}
          </Entry>
        ))}
      </ul>

      <h2 className="mt-8 text-2xl font-bold">Wgrane zakresy</h2>
      {uploaded.length ? (
        <ul className="divide-y divide-line">
          {uploaded.map((file) => (
            <Entry key={file.id} source={file.source} uses={["Zakresy", "Trener preflop"]}>
              <UnverifiedBadge verified={file.verified} />
              <p>{file.title}. Liczba sytuacji: {file.spots.length}.</p>
            </Entry>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">
          Nie wgrano jeszcze żadnych tabel. Dlatego aplikacja nie pokazuje zakresów powyżej 15 BB.
          Jak dodać własne z solvera lub książki, opisuje plik README.
        </p>
      )}
    </div>
  );
}
