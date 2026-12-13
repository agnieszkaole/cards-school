import type { Metadata } from "next";
import { LessonList } from "@/components/LessonList";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Lekcje" };

export default function LessonsPage() {
  return (
    <>
      <PageHeader title="Lekcje">
        <p>Sześć krótkich lekcji z przykładem i quizem. Przy każdym akapicie sprawdzisz jego źródło.</p>
      </PageHeader>
      <LessonList />
    </>
  );
}
