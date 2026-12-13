import {
  ALL_HANDS, RANKS, TOTAL_COMBOS, comboCount, handCombos, handName, parseCard, type Card,
} from "./cards";

export interface ParsedRange {
  /** Ręce z siatki 169, które weszły w całości. */
  hands: Set<string>;
  /** Konkretne pary kart (bez powtórzeń). */
  combos: [Card, Card][];
  percent: number;
  errors: string[];
}

interface HandShape {
  high: number;
  low: number;
  /** "s", "o" albo "" (oba warianty / para) */
  kind: "" | "s" | "o";
}

function parseShape(text: string): HandShape | null {
  const match = /^([2-9TJQKA])([2-9TJQKA])([SO]?)$/.exec(text);
  if (!match) return null;
  const a = RANKS.indexOf(match[1]);
  const b = RANKS.indexOf(match[2]);
  if (a === b && match[3]) return null;
  return {
    high: Math.max(a, b),
    low: Math.min(a, b),
    kind: match[3].toLowerCase() as HandShape["kind"],
  };
}

function expand(high: number, low: number, kind: HandShape["kind"]): string[] {
  if (high === low) return [handName(high, low, false)];
  if (kind) return [handName(high, low, kind === "s")];
  return [handName(high, low, true), handName(high, low, false)];
}

function expandPlus({ high, low, kind }: HandShape): string[] {
  const hands: string[] = [];
  if (high === low) {
    for (let rank = high; rank <= 12; rank++) hands.push(...expand(rank, rank, ""));
  } else {
    for (let kicker = low; kicker < high; kicker++) hands.push(...expand(high, kicker, kind));
  }
  return hands;
}

function expandSpan(from: HandShape, to: HandShape): string[] | null {
  if (from.kind !== to.kind) return null;
  const [top, bottom] =
    from.high > to.high || (from.high === to.high && from.low >= to.low) ? [from, to] : [to, from];
  const hands: string[] = [];
  const topGap = top.high - top.low;
  const bottomGap = bottom.high - bottom.low;
  if (topGap === bottomGap) {
    // Pary (TT-77) oraz łączniki o tym samym odstępie (76s-54s).
    for (let shift = 0; shift <= top.high - bottom.high; shift++) {
      hands.push(...expand(top.high - shift, top.low - shift, top.kind));
    }
    return hands;
  }
  if (top.high === bottom.high && topGap > 0 && bottomGap > 0) {
    // Ta sama wysoka karta (A5s-A2s).
    for (let kicker = bottom.low; kicker <= top.low; kicker++) {
      hands.push(...expand(top.high, kicker, top.kind));
    }
    return hands;
  }
  return null;
}

/** Rozwija pojedynczy element zapisu. Null = niepoprawny zapis. */
function expandToken(token: string): string[] | null {
  if (token.endsWith("+")) {
    const shape = parseShape(token.slice(0, -1));
    return shape && expandPlus(shape);
  }
  if (token.includes("-")) {
    const parts = token.split("-");
    if (parts.length !== 2) return null;
    const from = parseShape(parts[0]);
    const to = parseShape(parts[1]);
    return from && to && expandSpan(from, to);
  }
  const shape = parseShape(token);
  return shape && expand(shape.high, shape.low, shape.kind);
}

/**
 * Parser notacji zakresów: "TT+, A2s+, KQo, 76s-54s, A5s-A2s, AK, AsKs, 100%".
 * Plus podnosi kicker (A2s+ = A2s…AKs) albo parę (TT+ = TT…AA).
 */
export function parseRange(text: string): ParsedRange {
  const hands = new Set<string>();
  const exact = new Map<number, [Card, Card]>();
  const errors: string[] = [];
  const tokens = text.replace(/\s*-\s*/g, "-").replace(/\s+\+/g, "+").split(/[\s,;]+/).filter(Boolean);

  for (const raw of tokens) {
    if (raw === "100%" || raw === "*") {
      ALL_HANDS.forEach((hand) => hands.add(hand));
      continue;
    }
    if (raw.length === 4 && !/[-+]/.test(raw)) {
      const a = parseCard(raw.slice(0, 2));
      const b = parseCard(raw.slice(2));
      if (a !== null && b !== null && a !== b) {
        exact.set(comboKey(a, b), [a, b]);
        continue;
      }
    }
    const expanded = expandToken(raw.toUpperCase());
    if (expanded) expanded.forEach((hand) => hands.add(hand));
    else errors.push(raw);
  }

  const combos = new Map<number, [Card, Card]>();
  for (const hand of hands) {
    for (const combo of handCombos(hand)) combos.set(comboKey(combo[0], combo[1]), combo);
  }
  for (const [key, combo] of exact) combos.set(key, combo);

  return {
    hands,
    combos: [...combos.values()],
    percent: (combos.size / TOTAL_COMBOS) * 100,
    errors,
  };
}

const comboKey = (a: Card, b: Card): number => Math.min(a, b) * 52 + Math.max(a, b);

/** Procent wszystkich kombinacji, jaki zajmuje zbiór rąk. */
export function handsPercent(hands: Iterable<string>): number {
  let combos = 0;
  for (const hand of hands) combos += comboCount(hand);
  return (combos / TOTAL_COMBOS) * 100;
}
