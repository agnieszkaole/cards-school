"use client";

import Link from "next/link";
import { LESSONS, NO_PROGRESS, PROGRESS_KEY, type LessonProgress } from "@/lib/lessons";
import { useStored } from "@/lib/storage";

export function LessonList() {
  const [progress] = useStored<LessonProgress>(PROGRESS_KEY, NO_PROGRESS);
  const done = LESSONS.filter(({ slug }) => progress[slug]).length;
  return (
    <>
      <p className="mb-2 text-sm text-muted">Ukończone lekcje: {done} z {LESSONS.length}</p>
      <progress className="mb-6 h-2 w-full max-w-md accent-brass" value={done} max={LESSONS.length} aria-label="Ukończone lekcje" />
      <ol className="divide-y divide-line border-y border-line">
        {LESSONS.map((lesson, index) => {
          const result = progress[lesson.slug];
          return (
            <li key={lesson.slug}>
              <Link href={`/lekcje/${lesson.slug}`} className="group flex items-center gap-4 py-4 sm:gap-6">
                <span aria-hidden className="w-8 shrink-0 text-center font-display text-3xl font-bold text-brass">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-bold group-hover:underline">{lesson.title}</span>
                  <span className="text-muted">{lesson.lead}</span>
                </span>
                <span className={`shrink-0 text-sm font-semibold ${result ? "text-good" : "text-muted"}`}>
                  {result ? `✓ ${result.score}/${result.total}` : "Do zrobienia"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
