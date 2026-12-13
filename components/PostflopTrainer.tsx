"use client";

import { useMemo } from "react";
import { num, pct } from "@/lib/format";
import { randomTask, solveTask, type PostflopTask, type TaskFilters, type TaskKind } from "@/lib/postflop";
import { parseRange } from "@/lib/rangeParser";
import { SOURCES } from "@/lib/sources";
import { useIsClient, useStored } from "@/lib/storage";
import { PlayingCard } from "./PlayingCard";
import { SourceNote } from "./SourceNote";
import { DecisionButtons, Feedback, StatsPanel } from "./TrainerParts";
import { Choice, useHotkeys } from "./ui";
import { useTrainer } from "./useTrainer";

const DEFAULT_FILTERS: TaskFilters = { kind: "all", street: "all" };
const KIND_LABEL: Record<TaskKind, string> = { outs: "Outy", potOdds: "Pot odds", call: "Call czy fold" };
const ACTION_LABEL: Record<string, string> = { fold: "Fold", call: "Call" };
const ACTION_CLASS: Record<string, string> = { fold: "bg-fold", call: "bg-call text-white" };

const GROUPS = [
  { key: "kind", title: "Według zadania", order: Object.entries(KIND_LABEL).map(([key, label]) => ({ key, label })) },
  { key: "street", title: "Według ulicy", order: [{ key: "3", label: "Flop" }, { key: "4", label: "Turn" }] },
];

export function PostflopTrainer() {
  return useIsClient() ? <Trainer /> : <div className="panel h-96 animate-pulse" aria-label="Rozdawanie kart" />;
}

function Question({ task }: { task: PostflopTask }) {
  if (task.kind === "outs") {
    return (
      <p className="text-lg">
        Masz draw. Jaka jest szansa, że skończysz go <strong>{task.toRiver ? "do rivera (dwie karty)" : "na następnej karcie"}</strong>?
      </p>
    );
  }
  const bet = `W puli było ${num(task.pot)} BB, rywal ${task.kind === "call" ? "gra all-in za" : "stawia"} ${num(task.bet)} BB.`;
  if (task.kind === "potOdds") {
    return <p className="text-lg">{bet} <strong>Ile equity potrzebujesz, żeby call wyszedł na zero?</strong></p>;
  }
  return (
    <div className="space-y-1.5">
      <p className="text-lg">
        {bet} Załóż, że ma dokładnie jedną z tych rąk: <strong>{task.range}</strong> ({pct(parseRange(task.range).percent)} wszystkich).
        Sprawdzasz?
      </p>
      <SourceNote source={SOURCES.mit} label="Źródło zakresu" />
    </div>
  );
}

function Trainer() {
  const [filters, setFilters] = useStored("holdem:postflop:filters:v2", DEFAULT_FILTERS);
  const { id, spot, answer, stats, review, next, toggleReview, redeal, submit, reset } =
    useTrainer<PostflopTask, string>("holdem:postflop:stats:v2", () => randomTask(filters));
  const verdict = useMemo(() => spot && solveTask(spot), [spot]);

  const hotkeys = spot?.kind === "call" ? ["F", "C"] : ["1", "2", "3", "4"];
  const answerWith = (option: string | undefined) => {
    if (!spot || !verdict || answer || option === undefined) return;
    submit(option, option === verdict.correct, { kind: spot.kind, street: String(spot.board.length) });
  };
  useHotkeys({
    ...Object.fromEntries(hotkeys.map((key, index) => [key.toLowerCase(), () => answerWith(spot?.options[index])])),
    space: answer ? next : undefined,
  });
  if (!spot || !verdict) return null;

  const changeFilters = (change: Partial<TaskFilters>) => {
    const updated = { ...filters, ...change };
    setFilters(updated);
    redeal(randomTask(updated));
  };
  const label = (option: string) => ACTION_LABEL[option] ?? option;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        {review && <p className="rounded-lg bg-brass px-3 py-2 font-semibold text-[#1c1503]">Powtarzasz swoje błędy</p>}
        <section key={id} className="felt rounded-[2rem] px-4 py-6 text-center sm:rounded-[4rem]" aria-label="Rozdanie">
          <h2 className="text-lg font-bold">{spot.board.length === 3 ? "Flop" : "Turn"}</h2>
          <div className="mt-2 flex justify-center gap-1.5 sm:gap-2">
            {spot.board.map((card, index) => (
              <PlayingCard key={card} card={card} size="md" dealIndex={index} className="sm:h-26 sm:w-18 sm:text-3xl" />
            ))}
          </div>
          {spot.kind !== "outs" && (
            <p className="mt-4 tabular-nums">
              <span className="text-sm text-ink/80">Pula z zakładem rywala</span>{" "}
              <strong className="font-display text-xl">{num(spot.pot + spot.bet)} BB</strong>
            </p>
          )}
          <div className="mt-4 flex justify-center gap-1.5">
            {spot.hero.map((card, index) => <PlayingCard key={card} card={card} size="lg" dealIndex={spot.board.length + index} />)}
          </div>
        </section>

        <Question task={spot} />
        <DecisionButtons
          buttons={spot.options.map((option, index) => ({
            key: option, label: label(option), hint: hotkeys[index], className: ACTION_CLASS[option] ?? "bg-panel-2",
          }))}
          answer={answer}
          best={verdict.correct}
          onPick={answerWith}
        />
        {answer && (
          <Feedback
            key={id}
            verdict={answer === verdict.correct ? "correct" : "wrong"}
            heading={`Poprawna odpowiedź: ${label(verdict.correct)}`}
            summary={verdict.summary}
            factors={verdict.factors}
            onNext={next}
            nextLabel="Następne zadanie"
          />
        )}
      </div>

      <aside className="space-y-6">
        <StatsPanel stats={stats} groups={GROUPS} review={review} onReview={toggleReview} onReset={reset} />
        <section className="panel space-y-4">
          <h2 className="text-lg font-bold">Co trenujesz</h2>
          <Choice
            legend="Zadanie"
            options={[
              { value: "all" as TaskFilters["kind"], label: "Wszystkie" },
              ...(Object.keys(KIND_LABEL) as TaskKind[]).map((value) => ({ value, label: KIND_LABEL[value] })),
            ]}
            value={filters.kind}
            onChange={(kind) => changeFilters({ kind })}
          />
          <Choice
            legend="Ulica"
            options={[{ value: "all", label: "Obie" }, { value: "flop", label: "Flop" }, { value: "turn", label: "Turn" }]}
            value={filters.street}
            onChange={(street) => changeFilters({ street })}
          />
        </section>
      </aside>
    </div>
  );
}
