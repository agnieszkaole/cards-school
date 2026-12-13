"use client";

import { useEffect, useRef, useState } from "react";
import { RANKS, SUIT_SYMBOLS, cardLabel, isRed, makeCard, type Card } from "@/lib/cards";
import {
  callEv, requiredEquity, type EquityMessage, type EquityRequest, type EquityResult, type PlayerSpec,
} from "@/lib/equity";
import { num, pct, plural } from "@/lib/format";
import { parseRange } from "@/lib/rangeParser";
import { PlayingCard } from "./PlayingCard";
import { Choice, NumberField, toNumber } from "./ui";

type Mode = "random" | "range" | "hand";
interface Opponent {
  id: number;
  mode: Mode;
  range: string;
}

const MAX_OPPONENTS = 8;
const ITERATIONS = [10_000, 50_000, 200_000, 1_000_000];
const BOARD_SLOTS = [0, 1, 2, 3, 4].map((index) => `board-${index}`);
const HERO_SLOTS = ["hero-0", "hero-1"];
const opponentSlots = (id: number) => [`opponent${id}-0`, `opponent${id}-1`];

const SLOT_NAMES: Record<string, string> = {
  "board-0": "flop 1", "board-1": "flop 2", "board-2": "flop 3", "board-3": "turn", "board-4": "river",
};

type Status =
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "done"; result: EquityResult }
  | { phase: "error"; message: string };

const IDLE: Status = { phase: "idle" };

export function EquityCalculator() {
  const [opponents, setOpponents] = useState<Opponent[]>([{ id: 1, mode: "range", range: "TT+, AQs+, AKo" }]);
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [activeSlot, setActiveSlot] = useState("hero-0");
  const [iterations, setIterations] = useState(50_000);
  const [status, setStatus] = useState<Status>(IDLE);
  const [pot, setPot] = useState("100");
  const [toCall, setToCall] = useState("50");
  const worker = useRef<Worker | null>(null);

  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
  };
  useEffect(() => stop, []);

  /** Każda zmiana danych unieważnia poprzedni wynik. */
  const invalidate = () => {
    stop();
    setStatus(IDLE);
  };

  const slots = [
    ...HERO_SLOTS,
    ...opponents.flatMap(({ id, mode }) => (mode === "hand" ? opponentSlots(id) : [])),
    ...BOARD_SLOTS,
  ];
  const active = slots.includes(activeSlot) ? activeSlot : slots[0];
  const used = new Set(slots.flatMap((slot) => (slot in cards ? [cards[slot]] : [])));

  const pickCard = (card: Card) => {
    const next = { ...cards, [active]: card };
    setCards(next);
    const start = slots.indexOf(active);
    const order = [...slots.slice(start + 1), ...slots.slice(0, start)];
    setActiveSlot(order.find((slot) => !(slot in next)) ?? active);
    invalidate();
  };
  const pressSlot = (slot: string) => {
    setActiveSlot(slot);
    if (!(slot in cards)) return;
    setCards(Object.fromEntries(Object.entries(cards).filter(([key]) => key !== slot)));
    invalidate();
  };
  const updateOpponent = (id: number, change: Partial<Opponent>) => {
    setOpponents(opponents.map((item) => (item.id === id ? { ...item, ...change } : item)));
    if (change.mode && change.mode !== "hand") {
      setCards(Object.fromEntries(Object.entries(cards).filter(([slot]) => !opponentSlots(id).includes(slot))));
    }
    if (change.mode === "hand") setActiveSlot(opponentSlots(id)[0]);
    invalidate();
  };
  const addOpponent = () => {
    const id = Math.max(0, ...opponents.map((item) => item.id)) + 1;
    setOpponents([...opponents, { id, mode: "random", range: "22+, A2s+, KTs+, QTs+, JTs, ATo+, KQo" }]);
    invalidate();
  };
  const removeOpponent = (id: number) => {
    setOpponents(opponents.filter((item) => item.id !== id));
    setCards(Object.fromEntries(Object.entries(cards).filter(([slot]) => !opponentSlots(id).includes(slot))));
    invalidate();
  };

  const handAt = (pair: string[]): [Card, Card] | null =>
    pair[0] in cards && pair[1] in cards ? [cards[pair[0]], cards[pair[1]]] : null;

  const buildRequest = (): EquityRequest | string => {
    const hero = handAt(HERO_SLOTS);
    if (!hero) return "Wybierz dwie swoje karty.";
    const players: PlayerSpec[] = [{ type: "hand", cards: hero }];
    for (const [index, { id, mode, range }] of opponents.entries()) {
      if (mode === "random") players.push({ type: "random" });
      else if (mode === "hand") {
        const hand = handAt(opponentSlots(id));
        if (!hand) return `Wybierz dwie karty rywala ${index + 1}.`;
        players.push({ type: "hand", cards: hand });
      } else {
        const parsed = parseRange(range);
        if (parsed.errors.length || !parsed.combos.length) return `Popraw zakres rywala ${index + 1}.`;
        players.push({ type: "range", combos: parsed.combos });
      }
    }
    const board = BOARD_SLOTS.flatMap((slot) => (slot in cards ? [cards[slot]] : []));
    if (board.length === 1 || board.length === 2) return "Flop składa się z trzech kart. Uzupełnij go albo wyczyść board.";
    return { players, board, iterations };
  };
  const request = buildRequest();

  const run = () => {
    if (typeof request === "string") return;
    stop();
    const next = new Worker(new URL("../lib/equity.worker.ts", import.meta.url), { type: "module" });
    worker.current = next;
    setStatus({ phase: "running", done: 0, total: iterations });
    next.onmessage = ({ data }: MessageEvent<EquityMessage>) => {
      if (data.type === "progress") {
        setStatus({ phase: "running", done: data.done, total: data.total });
        return;
      }
      setStatus(data.type === "result" ? { phase: "done", result: data.result } : { phase: "error", message: data.message });
      stop();
    };
    next.onerror = () => {
      setStatus({ phase: "error", message: "Nie udało się uruchomić symulacji. Odśwież stronę i spróbuj ponownie." });
      stop();
    };
    next.postMessage(request);
  };

  const renderSlot = (slot: string, label: string) => {
    const card = cards[slot];
    const selected = slot === active;
    return (
      <button
        key={slot}
        type="button"
        onClick={() => pressSlot(slot)}
        aria-pressed={selected}
        aria-label={card === undefined ? `${label}: puste miejsce` : `${label}: ${cardLabel(card)}, usuń`}
        className={`rounded-lg ${selected ? "ring-3 ring-brass" : ""}`}
      >
        {card === undefined ? (
          <span className="grid h-17 w-12 place-items-center sm:h-20 sm:w-14 rounded-lg border-2 border-dashed border-ink/40 text-2xl text-ink/70">+</span>
        ) : (
          <PlayingCard card={card} dealIndex={0} />
        )}
      </button>
    );
  };

  const heroEquity = status.phase === "done" ? status.result.players[0].equity : null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-6">
        <section className="felt rounded-2xl p-3 sm:p-4">
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <div>
              <h2 className="mb-2 text-lg font-bold">Twoje karty</h2>
              <div className="flex gap-2">{HERO_SLOTS.map((slot, i) => renderSlot(slot, `Twoja karta ${i + 1}`))}</div>
            </div>
            <div>
              <h2 className="mb-2 text-lg font-bold">Board (opcjonalnie)</h2>
              <div className="flex gap-1.5 sm:gap-2">
                {BOARD_SLOTS.map((slot) => renderSlot(slot, SLOT_NAMES[slot]))}
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Talia</h2>
            <button
              type="button"
              className="btn"
              disabled={used.size === 0}
              onClick={() => {
                setCards({});
                setActiveSlot("hero-0");
                invalidate();
              }}
            >
              Wyczyść karty
            </button>
          </div>
          <div className="space-y-1">
            {[3, 2, 1, 0].map((suit) => (
              <div key={suit} className="grid grid-cols-13 gap-0.5 sm:gap-1">
                {Array.from({ length: 13 }, (_, i) => makeCard(12 - i, suit)).map((card) => (
                  <button
                    key={card}
                    type="button"
                    disabled={used.has(card)}
                    onClick={() => pickCard(card)}
                    aria-label={cardLabel(card)}
                    className={`flex h-11 flex-col items-center justify-center rounded bg-card font-display text-sm leading-none font-bold transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-20 sm:text-base ${
                      isRed(card) ? "text-card-red" : "text-card-black"
                    }`}
                  >
                    <span>{RANKS[card >> 2]}</span>
                    <span>{SUIT_SYMBOLS[suit]}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            Karta trafia w podświetlone miejsce. Kliknij miejsce z kartą, aby ją usunąć.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Rywale</h2>
          {opponents.map((opponent, index) => {
            const parsed = opponent.mode === "range" ? parseRange(opponent.range) : null;
            const errorId = `zakres-${opponent.id}`;
            return (
              <div key={opponent.id} className="panel space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Choice<Mode>
                    legend={`Rywal ${index + 1}`}
                    options={[
                      { value: "random", label: "Losowe karty" },
                      { value: "range", label: "Zakres" },
                      { value: "hand", label: "Konkretna ręka" },
                    ]}
                    value={opponent.mode}
                    onChange={(mode) => updateOpponent(opponent.id, { mode })}
                  />
                  {opponents.length > 1 && (
                    <button
                      type="button"
                      className="btn px-3"
                      aria-label={`Usuń rywala ${index + 1}`}
                      onClick={() => removeOpponent(opponent.id)}
                    >
                      ✕
                    </button>
                  )}
                </div>
                {parsed && (
                  <div>
                    <input
                      className="w-full"
                      aria-label={`Zakres rywala ${index + 1}`}
                      aria-describedby={errorId}
                      aria-invalid={parsed.errors.length > 0}
                      spellCheck={false}
                      placeholder="np. TT+, A2s+, KQo, 76s-54s"
                      value={opponent.range}
                      onChange={(event) => updateOpponent(opponent.id, { range: event.target.value })}
                    />
                    <p id={errorId} className={`mt-1.5 text-sm ${parsed.errors.length ? "text-bad" : "text-muted"}`}>
                      {parsed.errors.length
                        ? `Nie rozumiem: ${parsed.errors.join(", ")}. Przykład: TT+, A2s+, KQo, 76s-54s.`
                        : `${parsed.combos.length} ${plural(parsed.combos.length, "kombinacja", "kombinacje", "kombinacji")}, ${pct(parsed.percent)} rąk`}
                    </p>
                  </div>
                )}
                {opponent.mode === "hand" && (
                  <div className="flex gap-2">
                    {opponentSlots(opponent.id).map((slot, i) => renderSlot(slot, `Rywal ${index + 1}, karta ${i + 1}`))}
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" className="btn w-full" disabled={opponents.length >= MAX_OPPONENTS} onClick={addOpponent}>
            Dodaj rywala ({opponents.length}/{MAX_OPPONENTS})
          </button>
        </section>
      </div>

      <div className="min-w-0 space-y-6 lg:sticky lg:top-4">
        <section className="panel space-y-4">
          <h2 className="text-lg font-bold">Symulacja</h2>
          <Choice
            legend="Liczba rozdań"
            options={ITERATIONS.map((value) => ({ value, label: value.toLocaleString("pl-PL") }))}
            value={iterations}
            onChange={(value) => {
              setIterations(value);
              invalidate();
            }}
          />
          {status.phase === "running" ? (
            <>
              <progress
                className="h-3 w-full accent-brass"
                max={status.total}
                value={status.done}
                aria-label="Postęp symulacji"
              />
              <button type="button" className="btn w-full" onClick={invalidate}>Przerwij</button>
            </>
          ) : (
            <button type="button" className="btn btn-primary w-full" disabled={typeof request === "string"} onClick={run}>
              Policz equity
            </button>
          )}
          {typeof request === "string" && <p className="text-sm text-muted">{request}</p>}
          <div aria-live="polite">
            {status.phase === "error" && <p className="text-sm text-bad">{status.message}</p>}
            {status.phase === "done" && <Results result={status.result} />}
          </div>
        </section>
        <PotOdds pot={pot} toCall={toCall} setPot={setPot} setToCall={setToCall} equity={heroEquity} />
      </div>
    </div>
  );
}

function Results({ result }: { result: EquityResult }) {
  const margin = 196 * Math.sqrt(0.25 / result.iterations);
  return (
    <>
      <table className="w-full animate-rise text-sm tabular-nums">
        <thead className="text-left text-muted">
          <tr>
            <th className="py-1 font-semibold">Gracz</th>
            <th className="py-1 text-right font-semibold">Wygrane</th>
            <th className="py-1 text-right font-semibold">Remisy</th>
            <th className="py-1 text-right font-semibold">Equity</th>
          </tr>
        </thead>
        <tbody>
          {result.players.map((player, index) => (
            <tr key={index} className="border-t border-line">
              <th scope="row" className="py-2 text-left font-semibold">
                {index === 0 ? "Ty" : `Rywal ${index}`}
                <span className="mt-1 block h-1.5 rounded-full bg-night">
                  <span
                    className={`block h-full rounded-full ${index === 0 ? "bg-brass" : "bg-call"}`}
                    style={{ width: `${player.equity * 100}%` }}
                  />
                </span>
              </th>
              <td className="py-2 pl-3 text-right">{pct(player.win * 100)}</td>
              <td className="py-2 pl-3 text-right">{pct(player.tie * 100)}</td>
              <td className="py-2 pl-3 text-right text-base font-bold">{pct(player.equity * 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-muted">
        {result.iterations.toLocaleString("pl-PL")} rozdań, dokładność do ok. ±{num(margin, 2)} pkt proc.
      </p>
    </>
  );
}

interface PotOddsProps {
  pot: string;
  toCall: string;
  setPot: (value: string) => void;
  setToCall: (value: string) => void;
  equity: number | null;
}

function PotOdds({ pot, toCall, setPot, setToCall, equity }: PotOddsProps) {
  const potValue = toNumber(pot);
  const callValue = toNumber(toCall);
  const required = requiredEquity(potValue, callValue);
  const ready = potValue > 0 && callValue > 0;
  const ev = equity === null ? 0 : callEv(equity, potValue, callValue);

  return (
    <section className="panel space-y-4">
      <h2 className="text-lg font-bold">Pot odds</h2>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Pula z zakładem rywala" value={pot} onChange={setPot} />
        <NumberField label="Do sprawdzenia" value={toCall} onChange={setToCall} />
      </div>
      {!ready ? (
        <p className="text-sm text-muted">Wpisz pulę i stawkę większe od zera.</p>
      ) : (
        <div aria-live="polite" className="space-y-2">
          <p>
            Wymagane equity: <strong className="font-display text-2xl">{pct(required * 100)}</strong>
          </p>
          {equity === null ? (
            <p className="text-sm text-muted">Policz equity powyżej, aby sprawdzić, czy call się opłaca.</p>
          ) : (
            <p className={`rounded-lg border px-3 py-2 ${ev >= 0 ? "border-good text-good" : "border-bad text-bad"}`}>
              <strong>{ev >= 0 ? "Call się opłaca." : "Call się nie opłaca."}</strong> Masz {pct(equity * 100)} equity,
              więc średnio {ev >= 0 ? "zyskujesz" : "tracisz"} {num(Math.abs(ev))} na każdym sprawdzeniu.
            </p>
          )}
          <p className="text-sm text-muted">
            Wynik zakłada, że po sprawdzeniu nie ma już dalszej licytacji.
          </p>
        </div>
      )}
    </section>
  );
}
