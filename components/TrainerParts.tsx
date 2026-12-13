"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Factor } from "@/lib/preflopTrainer";
import { accuracy, type Tally, type TrainerStats } from "@/lib/stats";
import { SourceNote } from "./SourceNote";

export interface TrainerButton {
  key: string;
  label: string;
  hint: string;
  className: string;
}

export function DecisionButtons({
  buttons, answer, best, acceptable = [], onPick,
}: {
  buttons: TrainerButton[];
  answer: string | null;
  best: string;
  acceptable?: string[];
  onPick: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex">
      {buttons.map(({ key, label, hint, className }) => {
        const good = answer !== null && (key === best || (key === answer && acceptable.includes(key)));
        const wrong = key === answer && !good;
        return (
          <button
            key={key}
            type="button"
            disabled={answer !== null}
            onClick={() => onPick(key)}
            className={`btn min-h-13 flex-1 ${className} ${
              answer === null ? "" : good ? "opacity-100! ring-3 ring-good" : wrong ? "opacity-100! ring-3 ring-bad" : ""
            }`}
          >
            {label}
            <span aria-hidden className="kbd hidden sm:inline">{hint}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface FeedbackProps {
  verdict: "correct" | "acceptable" | "wrong";
  heading: string;
  summary: string;
  factors: Factor[];
  /** Np. ostrzeżenie o niezweryfikowanych danych. */
  badge?: ReactNode;
  onNext: () => void;
  nextLabel?: string;
}

const VERDICT = {
  correct: { title: "Dobrze!", style: "border-good text-good" },
  acceptable: { title: "Też dobrze.", style: "border-good text-good" },
  wrong: { title: "Nie tym razem.", style: "border-bad text-bad" },
};

export function Feedback({ verdict, heading, summary, factors, badge, onNext, nextLabel = "Następne rozdanie" }: FeedbackProps) {
  const next = useRef<HTMLButtonElement>(null);
  // Fokus na „Następne” pozwala grać samą klawiaturą (spacja lub Enter).
  useEffect(() => next.current?.focus({ preventScroll: true }), []);
  const { title, style } = VERDICT[verdict];
  return (
    <section className="animate-rise space-y-4" aria-live="polite">
      <div className={`rounded-lg border-l-4 bg-panel-2 px-4 py-3 ${style}`}>
        <p className="font-display text-xl font-bold">
          {title} <span className="text-ink">{heading}</span>
        </p>
        <p className="mt-1 text-ink">{summary}</p>
      </div>
      {badge}
      <button ref={next} type="button" className="btn btn-primary w-full" onClick={onNext}>
        {nextLabel} <span aria-hidden className="kbd hidden sm:inline">spacja</span>
      </button>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {factors.map((factor) => (
          <div key={factor.title}>
            <dt className="font-bold text-brass">{factor.title}</dt>
            <dd className="mt-0.5 space-y-1.5">
              <p>{factor.text}</p>
              {factor.source && <SourceNote source={factor.source} />}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface StatsPanelProps {
  stats: TrainerStats<unknown>;
  groups: { key: string; title: string; order: readonly { key: string; label: string }[] }[];
  review: boolean;
  onReview: (review: boolean) => void;
  onReset: () => void;
}

export function StatsPanel({ stats, groups, review, onReview, onReset }: StatsPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const mistakes = stats.mistakes.length;
  return (
    <section className="panel space-y-4">
      <h2 className="text-lg font-bold">Twoje wyniki</h2>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Skuteczność", stats.overall.total ? `${accuracy(stats.overall)}%` : "–"],
          ["Seria", stats.streak],
          ["Rekord", stats.bestStreak],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse rounded-lg bg-panel-2 px-1 py-2">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted tabular-nums">
        Poprawne odpowiedzi: {stats.overall.correct} z {stats.overall.total}
      </p>

      {groups.map(({ key, title, order }) => {
        const rows = order.flatMap((item) => {
          const tally: Tally | undefined = stats.groups[key]?.[item.key];
          return tally ? [{ ...item, tally }] : [];
        });
        if (!rows.length) return null;
        return (
          <div key={key}>
            <h3 className="mb-1.5 font-sans text-sm font-semibold text-muted">{title}</h3>
            <ul className="space-y-1.5 text-sm tabular-nums">
              {rows.map(({ key: rowKey, label, tally }) => (
                <li key={rowKey} className="grid grid-cols-[6rem_1fr_5.5rem] items-center gap-2">
                  <span>{label}</span>
                  <span aria-hidden className="h-2 overflow-hidden rounded-full bg-night">
                    <span className="block h-full bg-brass" style={{ width: `${accuracy(tally)}%` }} />
                  </span>
                  <span className="text-right">{accuracy(tally)}% ({tally.correct}/{tally.total})</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      <div className="space-y-2">
        <button
          type="button"
          className={`btn w-full ${review ? "btn-primary" : ""}`}
          aria-pressed={review}
          disabled={!review && mistakes === 0}
          onClick={() => onReview(!review)}
        >
          {review ? "Zakończ powtórkę" : "Powtórz moje błędy"} ({mistakes})
        </button>
        {stats.overall.total > 0 && (
          <button
            type="button"
            className="btn w-full"
            onBlur={() => setConfirming(false)}
            onClick={() => {
              if (confirming) onReset();
              setConfirming(!confirming);
            }}
          >
            {confirming ? "Na pewno? Kliknij, aby usunąć wyniki" : "Wyzeruj wyniki"}
          </button>
        )}
      </div>
    </section>
  );
}
