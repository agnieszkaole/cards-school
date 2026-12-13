/**
 * Postflop: wyłącznie to, co da się policzyć. Trener pyta o szansę trafienia drawu,
 * pot odds i opłacalność calla przeciw all-inowi z podanym zakresem.
 * Moduł jest czysty (bez Reacta), więc łatwo go testować.
 */
import {
  ALL_HANDS, FULL_DECK, SUIT_NAMES, cardShort, handCombos, rankOf, shuffle, suitOf, type Card,
} from "./cards";
import { callEv, requiredEquity } from "./equity";
import { CATEGORY_NAMES, Category, categoryOf, describeValue, evaluate, straightTop } from "./evaluator";
import { num, pct, plural } from "./format";
import type { Factor } from "./preflopTrainer";
import { parseRange } from "./rangeParser";
import { SOURCES } from "./sources";

// ───────────────────────── TEKSTURA BOARDU ─────────────────────────

export interface BoardTexture {
  suits: "monotoniczny" | "dwukolorowy" | "tęczowy";
  paired: boolean;
  /** Ile różnych stritów da się ułożyć z dwiema kartami z ręki. */
  straights: number;
  description: string;
  /** Udział losowych rąk, które mają już dany układ dzięki własnym kartom (tylko układy ponad board). */
  made: { name: string; share: number }[];
}

const rankMask = (cards: readonly Card[]) => cards.reduce((mask, card) => mask | (1 << rankOf(card)), 0);
const bitCount = (mask: number) => mask.toString(2).replaceAll("0", "").length;
const STRAIGHT_WINDOWS = [0b1_0000_0000_1111, ...Array.from({ length: 9 }, (_, i) => 0b11111 << i)];

/** Opis flopa złożony z samych faktów: kolory, pary, możliwe strity i policzone układy. */
export function analyzeBoard(board: readonly Card[]): BoardTexture {
  const suitCounts = [0, 0, 0, 0];
  board.forEach((card) => suitCounts[suitOf(card)]++);
  const maxSuit = Math.max(...suitCounts);
  const ranks = rankMask(board);
  const paired = bitCount(ranks) < board.length;
  const straights = STRAIGHT_WINDOWS.filter((window) => bitCount(window & ranks) >= 3).length;
  const suits = maxSuit >= 3 ? "monotoniczny" : maxSuit === 2 ? "dwukolorowy" : "tęczowy";

  const parts = [
    maxSuit >= 3 ? `${maxSuit} karty w jednym kolorze (${SUIT_NAMES[suitCounts.indexOf(maxSuit)]}), więc ktoś może mieć gotowy kolor`
    : maxSuit === 2 ? "możliwe drawy do koloru"
    : "brak drawów do koloru na tym flopie",
    straights > 0
      ? `z dwiema kartami z ręki da się ułożyć ${straights} ${plural(straights, "strit", "strity", "stritów")}`
      : "nikt nie może mieć jeszcze strita",
    ...(paired ? ["board jest sparowany, więc możliwe są trójki, fulle i karety"] : []),
  ];

  const base = categoryOf(evaluate(board));
  const counts = new Map<number, number>();
  let total = 0;
  const live = FULL_DECK.filter((card) => !board.includes(card));
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const category = categoryOf(evaluate([live[i], live[j], ...board]));
      total++;
      if (category > base) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }
  const made = [...counts].sort((a, b) => b[0] - a[0])
    .map(([category, count]) => ({ name: CATEGORY_NAMES[category], share: count / total }));
  return { suits, paired, straights, description: parts.join("; ") + ".", made };
}

// ───────────────────────── DRAWY I OUTY ─────────────────────────

export type DrawType = "combo" | "flush" | "oesd" | "gutshot";
export const DRAW_LABEL: Record<DrawType, string> = {
  combo: "draw do koloru i do strita naraz",
  flush: "draw do koloru",
  oesd: "draw do strita z dwiema pasującymi rangami",
  gutshot: "gutshot (jedna ranga do strita)",
};
export interface Draw {
  draw: DrawType | null;
  /** Karty, które kończą kolor albo strita. */
  outs: Card[];
}

export function findDraw(
  hero: readonly [Card, Card], board: readonly Card[],
): Draw {
  const value = evaluate([...hero, ...board]);
  const category = categoryOf(value);
  if (board.length >= 5 || category >= Category.Flush) return { draw: null, outs: [] };

  const cards = [...hero, ...board];
  const seen = new Set(cards);
  const outs = new Set<Card>();

  let flushDraw = false;
  for (let suit = 0; suit < 4; suit++) {
    const total = cards.filter((card) => suitOf(card) === suit).length;
    if (total !== 4 || !hero.some((card) => suitOf(card) === suit)) continue;
    flushDraw = true;
    for (let card = suit; card < 52; card += 4) if (!seen.has(card)) outs.add(card);
  }

  let straightRanks = 0;
  if (category < Category.Straight) {
    const all = rankMask(cards);
    const shared = rankMask(board);
    for (let rank = 0; rank < 13; rank++) {
      const bit = 1 << rank;
      const top = straightTop(all | bit);
      // Strit leżący w całości na boardzie nie jest naszym drawem.
      if (top < 0 || top <= straightTop(shared | bit)) continue;
      straightRanks++;
      for (let suit = 0; suit < 4; suit++) {
        const card = rank * 4 + suit;
        if (!seen.has(card)) outs.add(card);
      }
    }
  }

  const draw: DrawType | null =
    flushDraw && straightRanks > 0 ? "combo"
    : flushDraw ? "flush"
    : straightRanks >= 2 ? "oesd"
    : straightRanks === 1 ? "gutshot"
    : null;
  return { draw, outs: [...outs].sort((a, b) => b - a) };
}

/** Szansa trafienia jednego z outów na najbliższej karcie. */
export const hitNext = (outs: number, boardSize: number): number => outs / (50 - boardSize);

/** Szansa trafienia do rivera. */
export function hitByRiver(outs: number, boardSize: number): number {
  let miss = 1;
  for (let cards = boardSize; cards < 5; cards++) miss *= 1 - outs / (50 - cards);
  return 1 - miss;
}

// ───────────────────────── EQUITY ─────────────────────────

/** Dokładne equity (0–1) przeciw zakresowi: wszystkie dobrania i wszystkie ręce rywala. */
export function exactEquity(
  hero: readonly [Card, Card], board: readonly Card[], range: readonly (readonly [Card, Card])[],
): number {
  const dead = new Set<Card>([...hero, ...board]);
  const live = FULL_DECK.filter((card) => !dead.has(card));
  const rivals = range.filter(([a, b]) => !dead.has(a) && !dead.has(b));
  let score = 0;
  let total = 0;
  const showdown = (cards: readonly Card[]) => {
    const value = evaluate([...hero, ...cards]);
    for (const [a, b] of rivals) {
      if (cards.includes(a) || cards.includes(b)) continue;
      const rival = evaluate([a, b, ...cards]);
      total++;
      if (value > rival) score++;
      else if (value === rival) score += 0.5;
    }
  };
  if (board.length === 5) showdown(board);
  else if (board.length === 4) live.forEach((river) => showdown([...board, river]));
  else {
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) showdown([...board, live[i], live[j]]);
    }
  }
  return total ? score / total : 0;
}

// ───────────────────────── ZADANIA ─────────────────────────

/** Zakresy rywala w zadaniach: uproszczone progi ze slajdu 31 wykładu MIT. */
export const VILLAIN_RANGES = [
  "TT+, AQ+",
  "55+, AT+",
  "22+, A2+, KQ",
];

export type TaskKind = "outs" | "potOdds" | "call";
export interface PostflopTask {
  kind: TaskKind;
  hero: [Card, Card];
  board: Card[];
  /** Pula przed zakładem rywala (BB). */
  pot: number;
  /** Zakład rywala (BB). W zadaniu „call” to jego all-in. */
  bet: number;
  /** Zadanie „outs”: czy widzimy obie karty do rivera. */
  toRiver: boolean;
  /** Zadanie „call”: zakres rywala. */
  range: string;
  options: string[];
}

export interface TaskFilters {
  kind: "all" | TaskKind;
  street: "all" | "flop" | "turn";
}

/** Zakłady jako ułamek puli; same proporcje, bez sugerowania, jak ktoś gra. */
const BET_SHARES = [0.25, 1 / 3, 0.5, 2 / 3, 1, 1.5, 2, 3];
const round = (value: number) => Math.round(value * 2) / 2;
/** Minimalny odstęp equity od progu, żeby odpowiedź była jednoznaczna. */
export const MIN_GAP = 0.03;
const percentLabel = (value: number) => pct(value * 100, 0);

/** Poprawna odpowiedź i trzy inne wartości tego samego rodzaju, rosnąco. */
function percentOptions(correct: number, others: number[], random: () => number): string[] {
  const label = percentLabel(correct);
  const decoys = [...new Set(others.map(percentLabel))].filter((item) => item !== label);
  return [label, ...shuffle(decoys, random).slice(0, 3)].sort((a, b) => parseInt(a) - parseInt(b));
}

export function randomTask(filters: TaskFilters, random: () => number = Math.random): PostflopTask {
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const kind = filters.kind === "all" ? pick(["outs", "potOdds", "call"] as const) : filters.kind;
  for (;;) {
    const size = filters.street === "turn" || (filters.street === "all" && random() < 0.4) ? 4 : 3;
    const hero = pick(handCombos(pick(ALL_HANDS)));
    const board = shuffle(FULL_DECK.filter((card) => !hero.includes(card)), random).slice(0, size);
    const { draw, outs } = findDraw(hero, board);
    const pot = 4 + Math.floor(random() * 27);
    const bet = round(pot * pick(BET_SHARES));
    const base = { kind, hero, board, pot, bet, toRiver: false, range: "", options: [] as string[] };

    if (kind === "potOdds") {
      const options = percentOptions(
        requiredEquity(pot + bet, bet),
        BET_SHARES.map((share) => share / (1 + 2 * share)).concat(bet / (pot + bet)), random,
      );
      return { ...base, options };
    }
    if (kind === "outs") {
      if (!draw) continue;
      const toRiver = size === 3 && random() < 0.5;
      const chance = toRiver ? hitByRiver : hitNext;
      const options = percentOptions(
        chance(outs.length, size), [4, 8, 9, 12, 15].flatMap((count) => [hitNext(count, size), hitByRiver(count, size)]), random,
      );
      return { ...base, toRiver, options };
    }
    const range = pick(VILLAIN_RANGES);
    // Zwykle chcemy ręki, która ma już parę albo draw.
    if (!draw && categoryOf(evaluate([...hero, ...board])) === Category.HighCard && random() < 0.8) continue;
    const equity = exactEquity(hero, board, parseRange(range).combos);
    const bets = BET_SHARES.map((share) => round(pot * share))
      .filter((size) => Math.abs(requiredEquity(pot + size, size) - equity) >= MIN_GAP);
    if (bets.length) return { ...base, range, bet: pick(bets), options: ["fold", "call"] };
  }
}

export interface TaskVerdict {
  correct: string;
  summary: string;
  factors: Factor[];
}

export function solveTask({ kind, hero, board, pot, bet, toRiver, range }: PostflopTask): TaskVerdict {
  const total = pot + bet;
  const required = requiredEquity(total, bet);
  const oddsText = `Dokładasz ${num(bet)} BB, a po callu w puli będzie ${num(total + bet)} BB. ${num(bet)} ÷ ${num(total + bet)} = ${pct(required * 100)}.`;

  if (kind === "potOdds") {
    return {
      correct: percentLabel(required),
      summary: oddsText,
      factors: [
        { title: "Wzór", text: "Wymagane equity = kwota calla ÷ (pula z zakładem rywala + kwota calla).", source: SOURCES.math },
        { title: "Co to znaczy", text: `Jeśli wygrywasz częściej niż w ${pct(required * 100)} przypadków i nie ma już dalszych zakładów, call zarabia.`, source: SOURCES.math },
      ],
    };
  }

  const { draw, outs } = findDraw(hero, board);
  const outsText = outs.length
    ? `${outs.length} ${plural(outs.length, "karta kończy", "karty kończą", "kart kończy")} draw: ${outs.map(cardShort).join(", ")}.`
    : "";
  if (kind === "outs") {
    const unseen = 52 - 2 - board.length;
    const chance = toRiver ? hitByRiver(outs.length, board.length) : hitNext(outs.length, board.length);
    const factor = toRiver ? 4 : 2;
    return {
      correct: percentLabel(chance),
      summary: toRiver
        ? `Szansa, że trafisz co najmniej raz: 1 − ${unseen - outs.length}/${unseen} × ${unseen - 1 - outs.length}/${unseen - 1} = ${pct(chance * 100)}.`
        : `${outs.length} z ${unseen} nieznanych kart kończy draw: ${outs.length} ÷ ${unseen} = ${pct(chance * 100)}.`,
      factors: [
        { title: "Outy", text: `Masz ${DRAW_LABEL[draw!]}. ${outsText}`, source: SOURCES.math },
        {
          title: `Skrót: outy razy ${factor}`,
          text: `${outs.length} × ${factor} = ${outs.length * factor}%. ${toRiver ? "Mnożenia przez 4 używaj na flopie, gdy rywal jest all-in i zobaczysz obie karty bez dopłacania." : "Mnożenie przez 2 daje szansę na jednej karcie."}`,
          source: SOURCES.walkerRule,
        },
      ],
    };
  }

  const combos = parseRange(range);
  const equity = exactEquity(hero, board, combos.combos);
  const call = equity > required;
  const factors: Factor[] = [
    { title: "Pot odds", text: oddsText, source: SOURCES.math },
    {
      title: "Equity",
      text: `Przeciw zakresowi ${range} (${pct(combos.percent)} rąk) masz ${pct(equity * 100)}. Policzono wszystkie możliwe karty i ręce rywala.`,
      source: SOURCES.equity,
    },
    { title: "Twoja ręka", text: `Masz teraz: ${describeValue(evaluate([...hero, ...board]))}. ${draw ? `Do tego ${DRAW_LABEL[draw]}. ${outsText}` : ""}`.trim(), source: SOURCES.math },
    { title: "Implied odds", text: "Rywal jest all-in, więc po trafieniu nic więcej nie wygrasz. Liczą się tylko pot odds.", source: SOURCES.walkerImplied },
  ];
  return {
    correct: call ? "call" : "fold",
    summary: `Masz ${pct(equity * 100)} equity, a potrzebujesz ${pct(required * 100)}. Call daje średnio ${num(callEv(equity, total, bet), 2)} BB na rozdanie, więc ${call ? "call" : "fold"}.`,
    factors,
  };
}
