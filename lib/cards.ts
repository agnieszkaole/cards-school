/**
 * Karty i ręce startowe.
 * Karta to liczba 0–51: ranga * 4 + kolor, gdzie ranga 0 = dwójka … 12 = as.
 */
export type Card = number;

export const RANKS = "23456789TJQKA";
export const SUITS = "cdhs";
export const SUIT_SYMBOLS = ["♣", "♦", "♥", "♠"] as const;
export const SUIT_NAMES = ["trefl", "karo", "kier", "pik"] as const;
export const RANK_NAMES = [
  "dwójka", "trójka", "czwórka", "piątka", "szóstka", "siódemka", "ósemka",
  "dziewiątka", "dziesiątka", "walet", "dama", "król", "as",
] as const;

export const rankOf = (card: Card): number => card >> 2;
export const suitOf = (card: Card): number => card & 3;
export const makeCard = (rank: number, suit: number): Card => rank * 4 + suit;
export const isRed = (card: Card): boolean => suitOf(card) === 1 || suitOf(card) === 2;

/** "As" → 51. Zwraca null dla niepoprawnego zapisu. */
export function parseCard(text: string): Card | null {
  if (text.length !== 2) return null;
  const rank = RANKS.indexOf(text[0].toUpperCase());
  const suit = SUITS.indexOf(text[1].toLowerCase());
  return rank < 0 || suit < 0 ? null : makeCard(rank, suit);
}

/** "As Td 2c" lub "AsTd2c" → tablica kart. Rzuca błąd przy niepoprawnym zapisie. */
export function parseCards(text: string): Card[] {
  const compact = text.replace(/[\s,]+/g, "");
  if (compact.length % 2 !== 0) throw new Error(`Niepoprawny zapis kart: ${text}`);
  const cards: Card[] = [];
  for (let i = 0; i < compact.length; i += 2) {
    const card = parseCard(compact.slice(i, i + 2));
    if (card === null) throw new Error(`Nieznana karta: ${compact.slice(i, i + 2)}`);
    cards.push(card);
  }
  return cards;
}

export const cardToString = (card: Card): string => RANKS[rankOf(card)] + SUITS[suitOf(card)];

export const cardLabel = (card: Card): string =>
  `${RANK_NAMES[rankOf(card)]} ${SUIT_NAMES[suitOf(card)]}`;

/** Zapis skrócony, np. „A♥”. */
export const cardShort = (card: Card): string => `${RANKS[rankOf(card)]}${SUIT_SYMBOLS[suitOf(card)]}`;

export const FULL_DECK: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);

/** Nazwa ręki z dwóch rang, np. (12, 11, true) → "AKs". */
export function handName(rankA: number, rankB: number, suited: boolean): string {
  const high = Math.max(rankA, rankB);
  const low = Math.min(rankA, rankB);
  if (high === low) return RANKS[high] + RANKS[low];
  return RANKS[high] + RANKS[low] + (suited ? "s" : "o");
}

export const handFromCards = (a: Card, b: Card): string =>
  handName(rankOf(a), rankOf(b), suitOf(a) === suitOf(b));

/** Siatka 13×13: asy w lewym górnym rogu, suited nad przekątną, offsuit pod nią. */
export const HAND_GRID: readonly (readonly string[])[] = Array.from({ length: 13 }, (_, row) =>
  Array.from({ length: 13 }, (_, col) => handName(12 - row, 12 - col, col > row)),
);

/** Wszystkie 169 rąk startowych w kolejności siatki. */
export const ALL_HANDS: readonly string[] = HAND_GRID.flat();

/** Liczba kombinacji ręki: para 6, suited 4, offsuit 12. */
export function comboCount(hand: string): number {
  if (hand.length === 2) return 6;
  return hand[2] === "s" ? 4 : 12;
}

export const TOTAL_COMBOS = 1326;

/** Wszystkie konkretne pary kart dla ręki, np. "AKs" → 4 pary. */
export function handCombos(hand: string): [Card, Card][] {
  const high = RANKS.indexOf(hand[0]);
  const low = RANKS.indexOf(hand[1]);
  const combos: [Card, Card][] = [];
  for (let s1 = 0; s1 < 4; s1++) {
    for (let s2 = 0; s2 < 4; s2++) {
      if (high === low ? s2 <= s1 : (hand[2] === "s") !== (s1 === s2)) continue;
      combos.push([makeCard(high, s1), makeCard(low, s2)]);
    }
  }
  return combos;
}

/** Tasowanie Fishera-Yatesa na kopii. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
