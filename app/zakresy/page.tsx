import type { Metadata } from "next";
import { RangeExplorer } from "@/components/RangeExplorer";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Zakresy preflop" };

export default function RangesPage() {
  return (
    <>
      <PageHeader title="Zakresy preflop">
        <p>
          Wybierz stół, pozycję, stack i sytuację, a siatka pokaże, co zagrać każdą z 169 rąk.
          Zakresy do 15 BB są obliczone: to równowaga Nasha w grze all-in albo fold.
        </p>
      </PageHeader>
      <RangeExplorer />
    </>
  );
}
