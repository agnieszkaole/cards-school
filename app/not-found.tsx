import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Nie ma takiej strony" };

export default function NotFound() {
  return (
    <PageHeader title="Nie ma takiej strony">
      <p>Adres jest niepoprawny albo strona została przeniesiona.</p>
      <Link href="/" className="btn btn-primary mt-4 text-[#1c1503]">Wróć na stronę główną</Link>
    </PageHeader>
  );
}
