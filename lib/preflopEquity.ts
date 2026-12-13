/** Equity all-in przed flopem: ręka przeciw zakresowi, z uwzględnieniem blokerów. */
import { ALL_HANDS, handCombos } from "./cards";
import matrix from "./data/preflopEquity.json";

const N = ALL_HANDS.length;
const INDEX = new Map(ALL_HANDS.map((hand, index) => [hand, index]));
/** Equity w promilach dla par i < j, wiersz po wierszu (scripts/generate-nash.mts). */
const TABLE = matrix as number[];
const offset = (i: number, j: number) => (i * (2 * N - i - 1)) / 2 + (j - i - 1);

/** Equity (0–1) ręki przeciw innej ręce z siatki 169. */
export function equityVsHand(hand: string, rival: string): number {
  const i = INDEX.get(hand)!;
  const j = INDEX.get(rival)!;
  if (i === j) return 0.5;
  return i < j ? TABLE[offset(i, j)] / 1000 : 1 - TABLE[offset(j, i)] / 1000;
}

/** Equity (0–1) ręki przeciw zakresowi. Null, gdy zakres jest pusty. */
export function equityVsRange(hand: string, range: Iterable<string>): number | null {
  const [a, b] = handCombos(hand)[0];
  let sum = 0;
  let total = 0;
  for (const rival of range) {
    const live = handCombos(rival).filter(([c, d]) => c !== a && c !== b && d !== a && d !== b).length;
    total += live;
    sum += live * equityVsHand(hand, rival);
  }
  return total ? sum / total : null;
}
