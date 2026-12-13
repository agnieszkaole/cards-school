import type { Metadata } from "next";
import { PreflopTrainer } from "@/components/PreflopTrainer";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Trener preflop" };

export default function TrainerPage() {
  return (
    <>
      <PageHeader title="Trener preflop">
        <p>Krótki stack, all-in albo fold. Podejmij decyzję, a potem sprawdź, ile jest warta i skąd to wiadomo.</p>
      </PageHeader>
      <PreflopTrainer />
    </>
  );
}
