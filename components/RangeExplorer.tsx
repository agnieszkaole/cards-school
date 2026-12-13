"use client";

import { useState } from "react";
import { ALL_HANDS, comboCount } from "@/lib/cards";
import { num, pct, plural } from "@/lib/format";
import { equityVsRange } from "@/lib/preflopEquity";
import { CLOSE_EV, requiredVsAllin } from "@/lib/preflopTrainer";
import {
  POSITIONS, QUERIES, STACKS, actionName, getRange, playedHands, raiserRange,
  type Action, type Position, type RangeQuery, type Situation,
} from "@/lib/ranges";
import { RangeGrid, RangeLegend } from "./RangeGrid";
import { SourceNote, UnverifiedBadge } from "./SourceNote";
import { ACTION_STYLE, Choice } from "./ui";

const KIND_LABEL: Record<Situation["type"], string> = {
  open: "Pierwsze wejście", vsRaise: "Ktoś podbił", vsAllin: "Ktoś gra all-in",
};
const KINDS = Object.keys(KIND_LABEL) as Situation["type"][];
const raiserOf = ({ situation }: RangeQuery) => (situation.type === "open" ? null : situation.raiser);
const callersOf = ({ situation }: RangeQuery) => (situation.type === "open" ? 0 : situation.callers ?? 0);

/** Wybrana wartość, a gdy nie ma jej w danych, pierwsza dostępna. */
const valid = <T,>(chosen: T, options: T[]): T => (options.includes(chosen) ? chosen : options[0]);
const unique = <T,>(items: T[]): T[] => [...new Set(items)];

export function RangeExplorer() {
  const [players, setPlayers] = useState(9);
  const [chosenPosition, setPosition] = useState<Position>("CO");
  const [chosenStack, setStack] = useState(10);
  const [chosenKind, setKind] = useState<Situation["type"]>("open");
  const [chosenRaiser, setRaiser] = useState<Position | null>("UTG");
  const [chosenCallers, setCallers] = useState(0);
  const [hand, setHand] = useState("KJo");

  // Kolejne wybory zawężają listę sytuacji, dla których naprawdę mamy dane.
  const positions = POSITIONS[players];
  const position = valid(chosenPosition, positions);
  const atSeat = QUERIES.filter((query) => query.players === players && query.position === position);
  const stacks = unique(atSeat.map(({ stack }) => stack));
  const stack = valid(chosenStack, stacks);
  const atStack = atSeat.filter((query) => query.stack === stack);
  const kinds = unique(atStack.map(({ situation }) => situation.type));
  const kind = valid(chosenKind, kinds);
  const ofKind = atStack.filter(({ situation }) => situation.type === kind);
  const raisers = unique(ofKind.map(raiserOf));
  const raiser = valid(chosenRaiser, raisers);
  const ofRaiser = ofKind.filter((query) => raiserOf(query) === raiser);
  const callerCounts = unique(ofRaiser.map(callersOf));
  const callers = valid(chosenCallers, callerCounts);
  const query = ofRaiser.find((item) => callersOf(item) === callers);
  const range = query && getRange(query);

  const settings = (
    <section aria-label="Ustawienia" className="panel space-y-5">
      <Choice
        legend="Liczba graczy przy stole"
        options={[2, 3, 4, 5, 6, 7, 8, 9].map((value) => ({ value, label: String(value) }))}
        value={players}
        onChange={setPlayers}
      />
      <Choice
        legend="Twoja pozycja"
        options={positions.map((value) => ({ value, label: value }))}
        value={position}
        onChange={setPosition}
      />
      <Choice<number>
        legend="Stack (BB)"
        options={STACKS.map((value) => ({ value, label: String(value), disabled: !stacks.includes(value) }))}
        value={stack}
        onChange={setStack}
      />
      <Choice
        legend="Sytuacja"
        options={KINDS.filter((value) => QUERIES.some(({ situation }) => situation.type === value))
          .map((value) => ({ value, label: KIND_LABEL[value], disabled: !kinds.includes(value) }))}
        value={kind}
        onChange={setKind}
      />
      {kind !== "open" && (
        <Choice
          legend={kind === "vsAllin" ? "All-in z pozycji" : "Podbicie z pozycji"}
          options={raisers.flatMap((value) => (value ? [{ value, label: value }] : []))}
          value={raiser as Position}
          onChange={setRaiser}
        />
      )}
      {callerCounts.length > 1 && (
        <Choice
          legend="Ilu graczy już sprawdziło"
          options={callerCounts.map((value) => ({ value, label: String(value) }))}
          value={callers}
          onChange={setCallers}
        />
      )}
      {Math.max(...STACKS) <= 15 && (
        <p className="border-t border-line pt-4 text-sm text-muted">
          Zakresów powyżej 15 BB tu nie ma, bo nie mamy dla nich sprawdzonego źródła. Własne tabele
          z solvera lub książki możesz wgrać. Opis formatu jest w pliku README.
        </p>
      )}
    </section>
  );
  if (!range) return settings;

  const { situation } = query;
  const names = Object.fromEntries(
    (["raise", "call", "allin", "fold"] as const).map((action) => [action, actionName(action, situation)]),
  ) as Record<Action, string>;
  const action = range.actions[hand];
  const ev = range.ev?.[hand];
  const rival = situation.type === "vsAllin" ? raiserRange(query) : null;
  const equity = rival && equityVsRange(hand, playedHands(rival));
  const main = names[range.available.find((item) => item !== "fold") ?? "allin"];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {settings}
      <section aria-label="Zakres" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <p>
            <strong className="font-display text-3xl tabular-nums">{pct(range.playedPercent)}</strong>{" "}
            <span className="text-muted">rąk w zakresie</span>
          </p>
          <RangeLegend range={range} names={names} />
        </div>
        <UnverifiedBadge verified={range.file.verified} />
        <div className="felt mt-1 rounded-xl p-1.5 sm:p-2.5">
          <RangeGrid
            range={range}
            names={names}
            selected={hand}
            onSelect={setHand}
            label="Siatka 169 rąk startowych. Strzałkami zmieniasz wybraną rękę."
          />
        </div>
        <p className="mt-2 text-sm text-muted">
          Nad przekątną ręce w kolorze (s), pod nią w różnych kolorach (o), na przekątnej pary.
        </p>

        <div className="panel mt-4 grid gap-4 sm:grid-cols-[auto_1fr]" aria-live="polite">
          <div className="flex items-center gap-3 sm:flex-col sm:items-start">
            <span className="font-display text-3xl font-bold">{hand}</span>
            <span className={`rounded-md px-2.5 py-1 text-sm font-bold ${ACTION_STYLE[action]}`}>{names[action]}</span>
          </div>
          <div className="space-y-1 text-sm">
            {ev !== undefined && (
              <p>
                {main} daje średnio <strong>{ev > 0 ? "+" : ev < 0 ? "−" : ""}{num(Math.abs(ev), 2)} BB</strong> względem foldu.
                {Math.abs(ev) < CLOSE_EV && " To granica zakresu: oba zagrania są praktycznie równe."}
              </p>
            )}
            {rival && equity !== null && raiser && (
              <p>
                {raiser} gra all-in z {pct(rival.playedPercent)} rąk. {hand} ma przeciw nim {pct(equity * 100)} equity,
                a cena calla wymaga {pct(requiredVsAllin(query) * 100)}.
              </p>
            )}
            <p className="text-muted">
              {comboCount(hand)} {plural(comboCount(hand), "kombinacja", "kombinacje", "kombinacji")},{" "}
              {pct((equityVsRange(hand, ALL_HANDS) ?? 0) * 100)} equity przeciw losowej ręce.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-sm">
          <p className="font-semibold">{range.file.title}</p>
          <SourceNote source={range.file.source} />
          {range.file.assumptions && (
            <ul className="list-disc space-y-1 pl-5 text-muted marker:text-brass">
              {range.file.assumptions.map((text) => <li key={text}>{text}</li>)}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
