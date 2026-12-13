import type { Metadata } from "next";
import { PostflopTrainer } from "@/components/PostflopTrainer";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Trener postflop" };

export default function PostflopPage() {
  return (
    <>
      <PageHeader title="Trener postflop">
        <p>
          Outy, pot odds i call przeciw all-inowi. Każda odpowiedź wynika z rachunku, więc zawsze
          wiadomo, dlaczego jest poprawna.
        </p>
      </PageHeader>
      <PostflopTrainer />
    </>
  );
}
