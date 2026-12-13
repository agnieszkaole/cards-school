import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonWidget } from "@/components/LessonWidgets";
import { Quiz } from "@/components/Quiz";
import { SourceNotes, UnverifiedBadge } from "@/components/SourceNote";
import { PageHeader } from "@/components/ui";
import { LESSONS, lessonBySlug } from "@/lib/lessons";

interface LessonPageProps {
  params: Promise<{ slug: string }>;
}

export const generateStaticParams = () => LESSONS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  return { title: lessonBySlug((await params).slug)?.title };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const lesson = lessonBySlug((await params).slug);
  if (!lesson) notFound();
  const index = LESSONS.indexOf(lesson);
  const next = LESSONS[index + 1];

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link href="/lekcje" className="inline-block py-2 text-sm font-semibold text-muted hover:text-ink">
          ← Wszystkie lekcje
        </Link>
        <PageHeader title={`${index + 1}. ${lesson.title}`}>
          <p className="text-lg">{lesson.lead}</p>
          <UnverifiedBadge verified={lesson.verified} />
        </PageHeader>
        <div className="space-y-4 text-lg leading-relaxed">
          {lesson.body.map((block, i) =>
            "h" in block ? (
              <h2 key={i} className="pt-3 text-2xl font-bold">{block.h}</h2>
            ) : "p" in block ? (
              <div key={i}>
                <p>{block.p}</p>
                <SourceNotes ids={block.src} />
              </div>
            ) : (
              <div key={i}>
                <ul className="mb-1.5 list-disc space-y-1.5 pl-6 marker:text-brass">
                  {block.ul.map((item) => <li key={item}>{item}</li>)}
                </ul>
                <SourceNotes ids={block.src} />
              </div>
            ),
          )}
        </div>
      </div>
      <LessonWidget name={lesson.widget} />
      <Quiz slug={lesson.slug} questions={lesson.quiz} />
      <Link href={next ? `/lekcje/${next.slug}` : "/trener"} className="btn w-full">
        {next ? `Następna lekcja: ${next.title}` : "Przejdź do trenera preflop"} →
      </Link>
    </article>
  );
}
