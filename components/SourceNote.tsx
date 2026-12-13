import { SOURCES, citation, type Source, type SourceId } from "@/lib/sources";

/** Rozwijana notka „Źródło”. Działa na dotyk, myszą i klawiaturą (natywne details). */
export function SourceNote({ source, label = "Źródło" }: { source: Source | Source[]; label?: string }) {
  const list = Array.isArray(source) ? source : [source];
  return (
    <details className="group inline-block max-w-full align-baseline text-sm">
      <summary className="inline-flex min-h-7 cursor-pointer list-none items-center rounded border border-line px-2 text-xs font-semibold text-muted hover:border-brass hover:text-brass [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <ul className="mt-1.5 space-y-1 rounded-lg border border-line bg-panel-2 px-3 py-2 text-ink">
        {list.map((item) => (
          <li key={item.author + item.title}>
            {item.url ? (
              <a href={item.url} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:text-brass">
                {citation(item)}
              </a>
            ) : citation(item)}
          </li>
        ))}
      </ul>
    </details>
  );
}

export const SourceNotes = ({ ids }: { ids: SourceId[] }) => <SourceNote source={ids.map((id) => SOURCES[id])} />;

/** Widoczne ostrzeżenie przy danych z verified: false. */
export function UnverifiedBadge({ verified }: { verified: boolean }) {
  if (verified) return null;
  return (
    <p className="inline-block rounded-md border border-bad px-2.5 py-1 text-sm font-bold text-bad">
      Przybliżenie – niezweryfikowane
    </p>
  );
}
