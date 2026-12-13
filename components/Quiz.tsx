"use client";

import { useState } from "react";
import { NO_PROGRESS, PROGRESS_KEY, type LessonProgress, type QuizQuestion } from "@/lib/lessons";
import { useStored } from "@/lib/storage";
import { SourceNotes } from "./SourceNote";

export function Quiz({ slug, questions }: { slug: string; questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [progress, setProgress] = useStored<LessonProgress>(PROGRESS_KEY, NO_PROGRESS);
  const score = questions.filter((item, index) => answers[index] === item.answer).length;
  const complete = Object.keys(answers).length === questions.length;
  const best = progress[slug];

  const check = () => {
    setChecked(true);
    setProgress((current) => ({
      ...current,
      [slug]: { score: Math.max(score, current[slug]?.score ?? 0), total: questions.length },
    }));
  };

  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">Quiz</h2>
        {best && <p className="text-sm text-muted">Najlepszy wynik: {best.score}/{best.total}</p>}
      </div>
      {questions.map((item, index) => (
        <fieldset key={item.question}>
          <legend className="font-semibold">{index + 1}. {item.question}</legend>
          <div className="mt-2 space-y-1.5">
            {item.options.map((option, optionIndex) => {
              const chosen = answers[index] === optionIndex;
              const good = checked && optionIndex === item.answer;
              const wrong = checked && chosen && !good;
              return (
                <label
                  key={option}
                  className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 has-focus-visible:outline-3 has-focus-visible:outline-brass ${
                    good ? "border-good" : wrong ? "border-bad" : chosen ? "border-brass" : "border-line"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${slug}-${index}`}
                    className="size-4 accent-brass"
                    checked={chosen}
                    disabled={checked}
                    onChange={() => setAnswers({ ...answers, [index]: optionIndex })}
                  />
                  <span className="flex-1">{option}</span>
                  {good && <span className="text-sm font-bold text-good">Poprawna</span>}
                  {wrong && <span className="text-sm font-bold text-bad">Twoja</span>}
                </label>
              );
            })}
          </div>
          {checked && (
            <div className="mt-2 space-y-1.5 text-sm text-muted">
              <p>{item.explanation}</p>
              <SourceNotes ids={item.src} />
            </div>
          )}
        </fieldset>
      ))}
      {checked ? (
        <div className="flex flex-wrap items-center justify-between gap-3" role="status">
          <p className="font-display text-xl font-bold">Wynik: {score} z {questions.length}</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setAnswers({});
              setChecked(false);
            }}
          >
            Rozwiąż jeszcze raz
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={!complete} onClick={check}>
          Sprawdź odpowiedzi
        </button>
      )}
    </section>
  );
}
