import type { Card } from "./cards";

/**
 * Ewaluator 5–7 kart na maskach bitowych (13 bitów rang na kolor).
 * Wynik: kategoria << 20 | do pięciu rang po 4 bity (od najważniejszej).
 * Wyższa liczba = lepszy układ, równe liczby = podział puli.
 */
export const CATEGORY_NAMES = [
  "wysoka karta", "para", "dwie pary", "trójka", "strit",
  "kolor", "full", "kareta", "poker",
] as const;

export const Category = {
  HighCard: 0, Pair: 1, TwoPair: 2, Trips: 3, Straight: 4,
  Flush: 5, FullHouse: 6, Quads: 7, StraightFlush: 8,
} as const;

const SIZE = 1 << 13;
const POPCOUNT = new Uint8Array(SIZE);
/** Najwyższa ranga w masce. */
const TOP = new Uint8Array(SIZE);
/** Najwyższa karta strita + 1 (0 = brak strita). Wheel A2345 daje piątkę. */
const STRAIGHT = new Uint8Array(SIZE);
/** Pięć najwyższych rang upakowanych po 4 bity. */
const TOP5 = new Uint32Array(SIZE);

const WHEEL = 0b1_0000_0000_1111;

for (let mask = 1; mask < SIZE; mask++) {
  POPCOUNT[mask] = POPCOUNT[mask >> 1] + (mask & 1);
  TOP[mask] = 31 - Math.clz32(mask);
  for (let high = 12; high >= 4; high--) {
    const run = 0b11111 << (high - 4);
    if ((mask & run) === run) {
      STRAIGHT[mask] = high + 1;
      break;
    }
  }
  if (!STRAIGHT[mask] && (mask & WHEEL) === WHEEL) STRAIGHT[mask] = 4;
  let packed = 0;
  let taken = 0;
  for (let rank = 12; rank >= 0 && taken < 5; rank--) {
    if (mask & (1 << rank)) {
      packed |= rank << (16 - 4 * taken);
      taken++;
    }
  }
  TOP5[mask] = packed;
}

const kickers = (mask: number, count: number): number => TOP5[mask] >>> (20 - 4 * count);

/** Ocenia układ na podstawie masek rang w czterech kolorach. */
export function evaluateMasks(c: number, d: number, h: number, s: number): number {
  const flush =
    POPCOUNT[c] >= 5 ? c : POPCOUNT[d] >= 5 ? d : POPCOUNT[h] >= 5 ? h : POPCOUNT[s] >= 5 ? s : 0;
  if (flush && STRAIGHT[flush]) return (8 << 20) | ((STRAIGHT[flush] - 1) << 16);

  const all = c | d | h | s;
  const quads = c & d & h & s;
  if (quads) {
    const rank = TOP[quads];
    return (7 << 20) | (rank << 16) | (TOP[all & ~(1 << rank)] << 12);
  }

  const cd = c & d;
  const hs = h & s;
  const trips = (cd & (h | s)) | (hs & (c | d));
  const multi = cd | hs | ((c | d) & (h | s));

  if (trips) {
    const rank = TOP[trips];
    const rest = multi & ~(1 << rank);
    if (rest) return (6 << 20) | (rank << 16) | (TOP[rest] << 12);
  }
  if (flush) return (5 << 20) | TOP5[flush];
  if (STRAIGHT[all]) return (4 << 20) | ((STRAIGHT[all] - 1) << 16);
  if (trips) {
    const rank = TOP[trips];
    return (3 << 20) | (rank << 16) | (kickers(all & ~(1 << rank), 2) << 8);
  }
  if (multi) {
    const first = TOP[multi];
    const rest = multi & ~(1 << first);
    if (rest) {
      const second = TOP[rest];
      const kicker = TOP[all & ~(1 << first) & ~(1 << second)];
      return (2 << 20) | (first << 16) | (second << 12) | (kicker << 8);
    }
    return (1 << 20) | (first << 16) | (kickers(all & ~(1 << first), 3) << 4);
  }
  return TOP5[all];
}

/** Ocenia układ z 5–7 kart. */
export function evaluate(cards: ArrayLike<Card>): number {
  let c = 0, d = 0, h = 0, s = 0;
  for (let i = 0; i < cards.length; i++) {
    const bit = 1 << (cards[i] >> 2);
    switch (cards[i] & 3) {
      case 0: c |= bit; break;
      case 1: d |= bit; break;
      case 2: h |= bit; break;
      default: s |= bit;
    }
  }
  return evaluateMasks(c, d, h, s);
}

export const categoryOf = (value: number): number => value >>> 20;
export const categoryName = (value: number): string => CATEGORY_NAMES[categoryOf(value)];
/** n-ta ranga zapisana w wyniku (0 = najważniejsza). */
export const rankAt = (value: number, index: number): number => (value >>> (16 - 4 * index)) & 15;

const PLURAL = [
  "dwójek", "trójek", "czwórek", "piątek", "szóstek", "siódemek", "ósemek",
  "dziewiątek", "dziesiątek", "waletów", "dam", "króli", "asów",
];
const GENITIVE = [
  "dwójki", "trójki", "czwórki", "piątki", "szóstki", "siódemki", "ósemki",
  "dziewiątki", "dziesiątki", "waleta", "damy", "króla", "asa",
];

/** Dokładny opis po polsku, np. "full (trójka asów, para króli)". */
export function describeValue(value: number): string {
  const a = rankAt(value, 0);
  const b = rankAt(value, 1);
  switch (categoryOf(value)) {
    case 8: return a === 12 ? "poker królewski" : `poker do ${GENITIVE[a]}`;
    case 7: return `kareta ${PLURAL[a]}`;
    case 6: return `full (trójka ${PLURAL[a]}, para ${PLURAL[b]})`;
    case 5: return `kolor do ${GENITIVE[a]}`;
    case 4: return `strit do ${GENITIVE[a]}`;
    case 3: return `trójka ${PLURAL[a]}`;
    case 2: return `dwie pary (${PLURAL[a]} i ${PLURAL[b]})`;
    case 1: return `para ${PLURAL[a]}`;
    default: return `wysoka karta do ${GENITIVE[a]}`;
  }
}

/** Wygodna postać: liczba porównywalna i polska nazwa układu. */
export function evaluateHand(cards: ArrayLike<Card>) {
  const value = evaluate(cards);
  return { value, category: categoryOf(value), name: categoryName(value) };
}

export const straightTop = (rankMask: number): number => STRAIGHT[rankMask] - 1;
