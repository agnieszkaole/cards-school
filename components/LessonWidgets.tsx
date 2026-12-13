"use client";

import { useMemo, useState } from "react";
import { FULL_DECK, parseCards, shuffle } from "@/lib/cards";
import { createRandom, requiredEquity, simulateEquity, type PlayerSpec } from "@/lib/equity";
import { num, pct, plural } from "@/lib/format";
import { sprZone, type WidgetName } from "@/lib/lessons";
import { analyzeBoard, hitByRiver, hitNext } from "@/lib/postflop";
import { POSITIONS, STACKS, getRange, playersBehind, type RangeQuery } from "@/lib/ranges";
import { PlayingCard } from "./PlayingCard";
import { RangeGrid, RangeLegend } from "./RangeGrid";
import { SourceNote, SourceNotes, UnverifiedBadge } from "./SourceNote";
import { Choice, NumberField, toNumber } from "./ui";

function MiniRange({ query, label }: { query: RangeQuery; label: string }) {
  const range = getRange(query);
  if (!range) return <p className="mt-4 text-muted">Brak danych dla tej sytuacji.</p>;
  return (
    <div className="mt-4 space-y-3">
      <RangeLegend range={range} />
      <UnverifiedBadge verified={range.file.verified} />
      <div className="max-w-md">
        <RangeGrid range={range} compact label={label} />
      </div>
      <SourceNote source={range.file.source} />
    </div>
  );
}

const LESSON_STACK = 10;

function PositionWidget() {
  const seats = POSITIONS[9].slice(0, -1);
  const [index, setIndex] = useState(0);
  const position = seats[index];
  const behind = playersBehind(9, position);
  return (
    <>
      <label className="block font-semibold">
        Pozycja przy stole 9-osobowym: <span className="text-brass">{position}</span>
        <input
          type="range"
          className="mt-2 block h-8 w-full max-w-md"
          min={0}
          max={seats.length - 1}
          value={index}
          aria-valuetext={position}
          onChange={(event) => setIndex(Number(event.target.value))}
        />
      </label>
      <p className="text-sm text-muted">
        Za Tobą {plural(behind, "jest", "są", "jest")} jeszcze {behind} {plural(behind, "osoba", "osoby", "osób")}, stack {LESSON_STACK} BB, all-in albo fold.
      </p>
      <MiniRange
        query={{ players: 9, position, stack: LESSON_STACK, situation: { type: "open" } }}
        label={`Zakres all-in z pozycji ${position}`}
      />
    </>
  );
}

function StackWidget() {
  const [stack, setStack] = useState(LESSON_STACK);
  const options = STACKS.filter((value) => getRange({ players: 9, position: "BTN", stack: value, situation: { type: "open" } }));
  return (
    <>
      <Choice<number>
        legend="Stack na buttonie (BB)"
        options={options.map((value) => ({ value, label: String(value) }))}
        value={stack}
        onChange={setStack}
      />
      <MiniRange
        query={{ players: 9, position: "BTN", stack, situation: { type: "open" } }}
        label={`Zakres z buttona przy ${stack} BB`}
      />
    </>
  );
}

const SAMPLE_HANDS = { AA: "As Ah", AKs: "As Ks", JJ: "Js Jh", KTo: "Ks Th", "76s": "7s 6s" };

function MultiwayWidget() {
  const [hand, setHand] = useState<keyof typeof SAMPLE_HANDS>("AA");
  const [rivals, setRivals] = useState(1);
  const [fold, setFold] = useState(60);
  const equity = useMemo(() => {
    const hero: PlayerSpec = { type: "hand", cards: parseCards(SAMPLE_HANDS[hand]) as [number, number] };
    const others = Array.from({ length: rivals }, (): PlayerSpec => ({ type: "random" }));
    return simulateEquity({ players: [hero, ...others], board: [], iterations: 20_000 }, undefined, createRandom(7)).players[0].equity;
  }, [hand, rivals]);
  return (
    <div className="space-y-4">
      <Choice
        legend="Twoja ręka"
        options={(Object.keys(SAMPLE_HANDS) as (keyof typeof SAMPLE_HANDS)[]).map((value) => ({ value, label: value }))}
        value={hand}
        onChange={setHand}
      />
      <Choice
        legend="Ilu rywali z losowymi kartami?"
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((value) => ({ value, label: String(value) }))}
        value={rivals}
        onChange={setRivals}
      />
      <label className="block font-semibold">
        Jak często pasuje każdy z nich: <span className="text-brass">{fold}%</span>
        <input
          type="range" className="mt-2 block h-8 w-full max-w-md" min={10} max={95} step={5} value={fold}
          onChange={(event) => setFold(Number(event.target.value))}
        />
      </label>
      <ul className="space-y-1" aria-live="polite">
        <li>Equity {hand}: <strong>ok. {pct(equity * 100, 0)}</strong></li>
        <li>Szansa, że spasują wszyscy: <strong>{pct((fold / 100) ** rivals * 100)}</strong></li>
      </ul>
      <SourceNotes ids={["equity", "math"]} />
    </div>
  );
}

function PotOddsWidget() {
  const [pot, setPot] = useState("100");
  const [bet, setBet] = useState("50");
  const [outs, setOuts] = useState(9);
  const potValue = toNumber(pot);
  const betValue = toNumber(bet);
  const required = requiredEquity(potValue + betValue, betValue);
  const next = hitNext(outs, 3);
  // Ile trzeba średnio dograć po trafieniu: szansa × (pula + zakład + x) = (1 − szansa) × zakład.
  const missing = Math.max(0, ((1 - next) * betValue) / next - potValue - betValue);
  return (
    <div className="space-y-4">
      <div className="grid max-w-md grid-cols-2 gap-3">
        <NumberField label="Pula przed zakładem" value={pot} onChange={setPot} />
        <NumberField label="Zakład rywala" value={bet} onChange={setBet} />
      </div>
      <label className="block font-semibold">
        Outy: <span className="text-brass">{outs}</span>
        <input
          type="range" className="mt-2 block h-8 w-full max-w-md" min={1} max={20} value={outs}
          onChange={(event) => setOuts(Number(event.target.value))}
        />
      </label>
      {betValue > 0 && (
        <ul className="space-y-1" aria-live="polite">
          <li>Wymagane equity: <strong>{pct(required * 100)}</strong></li>
          <li>Szansa trafienia na turnie: <strong>{pct(next * 100)}</strong></li>
          <li>Szansa trafienia do rivera: <strong>{pct(hitByRiver(outs, 3) * 100)}</strong></li>
          <li className={missing === 0 ? "text-good" : "text-brass"}>
            {missing === 0
              ? "Call opłaca się od razu, nawet bez implied odds."
              : `Same pot odds nie wystarczą. Po trafieniu musisz średnio dograć jeszcze ${num(missing)}.`}
          </li>
        </ul>
      )}
    </div>
  );
}

function SprWidget() {
  const [pot, setPot] = useState("6");
  const [stack, setStack] = useState("97");
  const potValue = toNumber(pot);
  const stackValue = toNumber(stack);
  const spr = potValue > 0 ? stackValue / potValue : 0;
  let bets = 0;
  for (let size = potValue, left = stackValue; potValue > 0 && left > 0.01 && bets < 20; bets++) {
    const bet = Math.min(left, (size * 2) / 3);
    left -= bet;
    size += 2 * bet;
  }
  return (
    <div className="space-y-4">
      <div className="grid max-w-md grid-cols-2 gap-3">
        <NumberField label="Pula na flopie (BB)" value={pot} onChange={setPot} />
        <NumberField label="Stack efektywny (BB)" value={stack} onChange={setStack} />
      </div>
      {spr > 0 ? (
        <div aria-live="polite">
          <p>{sprZone(spr)}</p>
          <p className="text-sm text-muted">
            Do all-inu {plural(bets, "prowadzi", "prowadzą", "prowadzi")} {bets}{" "}
            {plural(bets, "sprawdzony zakład", "sprawdzone zakłady", "sprawdzonych zakładów")} po 2/3 puli.
          </p>
          <SourceNotes ids={["walkerSpr", "math"]} />
        </div>
      ) : (
        <p className="text-sm text-muted">Wpisz pulę i stack większe od zera.</p>
      )}
    </div>
  );
}

function TextureWidget() {
  const [board, setBoard] = useState(() => parseCards("9h 8h 7s"));
  const [revealed, setRevealed] = useState(false);
  const texture = analyzeBoard(board);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {board.map((card, index) => <PlayingCard key={card} card={card} dealIndex={index} />)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={revealed} onClick={() => setRevealed(true)}>
          Pokaż analizę
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setBoard(shuffle(FULL_DECK).slice(0, 3));
            setRevealed(false);
          }}
        >
          Losuj inny flop
        </button>
      </div>
      <div aria-live="polite">
        {revealed && (
          <div className="animate-rise space-y-2">
            <p>
              Board <strong className="text-brass">{texture.suits}{texture.paired && ", sparowany"}</strong>: {texture.description}
            </p>
            <p>Tyle losowych rąk ma już na tym flopie:</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {texture.made.map(({ name, share }) => (
                <li key={name}>{name}: <strong className="tabular-nums">{pct(share * 100)}</strong></li>
              ))}
            </ul>
            <SourceNotes ids={["math"]} />
          </div>
        )}
      </div>
    </div>
  );
}

const WIDGETS: Record<WidgetName, () => React.ReactNode> = {
  position: PositionWidget,
  stack: StackWidget,
  multiway: MultiwayWidget,
  potOdds: PotOddsWidget,
  spr: SprWidget,
  texture: TextureWidget,
};

export function LessonWidget({ name }: { name: WidgetName }) {
  const Widget = WIDGETS[name];
  return (
    <section className="panel">
      <h2 className="mb-3 text-xl font-bold">Sprawdź w praktyce</h2>
      <Widget />
    </section>
  );
}
