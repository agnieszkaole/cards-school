"use client";

import { useMemo } from "react";
import { num, plural } from "@/lib/format";
import {
  explainSpot, hasSpots, raiseSize, randomSpot, tableView, type PreflopFilters, type PreflopSpot,
} from "@/lib/preflopTrainer";
import { ALL_POSITIONS, STACKS, actionName, type Action } from "@/lib/ranges";
import { useIsClient, useStored } from "@/lib/storage";
import { PlayingCard } from "./PlayingCard";
import { PokerTable } from "./PokerTable";
import { UnverifiedBadge } from "./SourceNote";
import { DecisionButtons, Feedback, StatsPanel } from "./TrainerParts";
import { ACTION_STYLE, Choice, useHotkeys } from "./ui";
import { useTrainer } from "./useTrainer";

const DEFAULT_FILTERS: PreflopFilters = {
  positions: ALL_POSITIONS, minStack: STACKS[0], maxStack: STACKS[STACKS.length - 1], mode: "all",
};
const HOTKEY: Record<Action, string> = { fold: "F", call: "C", raise: "R", allin: "A" };
const STACK_OPTIONS = STACKS.map((stack) => ({ key: String(stack), label: `${stack} BB` }));
const POSITION_OPTIONS = ALL_POSITIONS.map((position) => ({ key: position, label: position }));

export function PreflopTrainer() {
  // Losowanie i localStorage istnieją tylko w przeglądarce.
  return useIsClient() ? <Trainer /> : <div className="panel h-96 animate-pulse" aria-label="Rozdawanie kart" />;
}

function describeAction(spot: PreflopSpot): string {
  const { situation, stack, position } = spot;
  if (situation.type === "open") {
    return position === "SB" ? "Wszyscy przed Tobą spasowali. Został tylko BB." : "Nikt jeszcze nie wszedł do gry.";
  }
  const { raiser, callers = 0 } = situation;
  const size = raiseSize(spot);
  const raise = situation.type === "vsAllin"
    ? `${raiser} gra all-in za ${num(stack)} BB`
    : `${raiser} podbija${size === null ? "" : ` do ${num(size)} BB`}`;
  return callers
    ? `${raise}, ${callers} ${plural(callers, "gracz sprawdza", "gracze sprawdzają", "graczy sprawdza")}.`
    : `${raise}.`;
}

function Trainer() {
  const [filters, setFilters] = useStored("holdem:preflop:filters:v2", DEFAULT_FILTERS);
  const { id, spot, answer, stats, review, next, toggleReview, redeal, submit, reset } =
    useTrainer<PreflopSpot, Action>("holdem:preflop:stats:v2", () => randomSpot(filters));
  const verdict = useMemo(() => spot && explainSpot(spot), [spot]);
  const table = useMemo(() => spot && tableView(spot), [spot]);

  const changeFilters = (change: Partial<PreflopFilters>) => {
    const updated = { ...filters, ...change };
    setFilters(updated);
    redeal(randomSpot(updated));
  };

  const available = verdict?.range.available ?? [];
  const shove = spot?.situation.type === "vsAllin";
  const answerWith = (action: Action) => {
    if (!spot || !verdict || answer || !available.includes(action)) return;
    submit(action, action === verdict.action || verdict.acceptable.includes(action), { position: spot.position, stack: String(spot.stack) });
  };
  useHotkeys({
    f: () => answerWith("fold"),
    c: () => answerWith("call"),
    r: () => answerWith("raise"),
    a: () => answerWith("allin"),
    space: answer ? next : undefined,
  });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        {review && <p className="rounded-lg bg-brass px-3 py-2 font-semibold text-[#1c1503]">Powtarzasz swoje błędy</p>}
        {!spot || !verdict || !table ? (
          <p className="panel">
            Przy tych filtrach nie ma żadnej sytuacji. {hasSpots({ ...filters, mode: "all" }) ? "Zmień rodzaj sytuacji: BB nie otwiera, a UTG nie ma przed kim się bronić." : "Zaznacz co najmniej jedną pozycję."}
          </p>
        ) : (
          <>
            <PokerTable seats={table.seats} pot={table.pot} shove={shove} />
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="flex gap-1.5" key={id}>
                {spot.cards.map((card, index) => <PlayingCard key={card} card={card} size="lg" dealIndex={index} />)}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted">
                  {spot.players} {plural(spot.players, "gracz", "graczy", "graczy")} przy stole
                </p>
                <h2 className="text-2xl font-bold">{spot.position}, {spot.stack} BB</h2>
                <p>{describeAction(spot)}</p>
              </div>
            </div>
            <DecisionButtons
              buttons={available.map((action) => ({
                key: action,
                label: actionName(action, spot.situation),
                hint: HOTKEY[action],
                className: ACTION_STYLE[action].replace("text-muted", "text-ink"),
              }))}
              answer={answer}
              best={verdict.action}
              acceptable={verdict.acceptable}
              onPick={(key) => answerWith(key as Action)}
            />
            {answer && (
              <Feedback
                key={id}
                verdict={answer === verdict.action ? "correct" : verdict.acceptable.includes(answer) ? "acceptable" : "wrong"}
                heading={`Poprawna akcja: ${verdict.actionLabel}`}
                badge={<UnverifiedBadge verified={verdict.range.file.verified} />}
                summary={verdict.summary}
                factors={verdict.factors}
                onNext={next}
              />
            )}
          </>
        )}
      </div>

      <aside className="space-y-6">
        <StatsPanel
          stats={stats}
          groups={[
            { key: "position", title: "Według pozycji", order: POSITION_OPTIONS },
            { key: "stack", title: "Według stacka", order: STACK_OPTIONS },
          ]}
          review={review}
          onReview={toggleReview}
          onReset={reset}
        />
        <section className="panel space-y-4">
          <h2 className="text-lg font-bold">Co trenujesz</h2>
          <Choice
            legend="Sytuacje"
            options={[
              { value: "all", label: "Wszystkie" },
              { value: "open", label: "Pierwsze wejście" },
              { value: "defense", label: "Odpowiedź na zagranie" },
            ]}
            value={filters.mode}
            onChange={(mode) => changeFilters({ mode })}
          />
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-muted">Pozycje</legend>
            <div className="grid grid-cols-3 gap-x-2">
              {ALL_POSITIONS.map((position) => (
                <label key={position} className="flex min-h-10 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={filters.positions.includes(position)}
                    onChange={(event) =>
                      changeFilters({
                        positions: ALL_POSITIONS.filter((item) =>
                          item === position ? event.target.checked : filters.positions.includes(item),
                        ),
                      })
                    }
                  />
                  {position}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <StackSelect
              label="Stack od"
              value={filters.minStack}
              onChange={(minStack) => changeFilters({ minStack, maxStack: Math.max(minStack, filters.maxStack) })}
            />
            <StackSelect
              label="Stack do"
              value={filters.maxStack}
              onChange={(maxStack) => changeFilters({ maxStack, minStack: Math.min(maxStack, filters.minStack) })}
            />
          </div>
        </section>
      </aside>
    </div>
  );
}

function StackSelect({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="text-sm font-semibold text-muted">
      {label}
      <select className="mt-1 w-full text-base font-normal" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {STACKS.map((stack) => <option key={stack} value={stack}>{stack} BB</option>)}
      </select>
    </label>
  );
}
