import type { Metadata } from "next";
import { EquityCalculator } from "@/components/EquityCalculator";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Kalkulator equity" };

export default function EquityPage() {
  return (
    <>
      <PageHeader title="Kalkulator equity">
        <p>Ustaw karty, rywali i board, a symulacja policzy, jak często wygrywasz i czy call się opłaca.</p>
      </PageHeader>
      <EquityCalculator />
    </>
  );
}
