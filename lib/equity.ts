import type { Card } from "./cards";
import { evaluateMasks } from "./evaluator";

export type PlayerSpec =
  | { type: "hand"; cards: [Card, Card] }
  | { type: "range"; combos: [Card, Card][] }
  | { type: "random" };

export interface PlayerResult {
  /** Udział rozdań wygranych samodzielnie (0–1). */
  win: number;
  /** Udział rozdań zakończonych podziałem puli z udziałem gracza. */
  tie: number;
  /** Oczekiwany udział w puli. */
  equity: number;
}

export interface EquityResult {
  iterations: number;
  players: PlayerResult[];
}

export interface EquityRequest {
  players: PlayerSpec[];
  board: Card[];
  iterations: number;
}

/** Komunikaty Web Workera → strona. */
export type EquityMessage =
  | { type: "progress"; done: number; total: number }
  | { type: "result"; result: EquityResult }
  | { type: "error"; message: string };

/** Szybki generator liczb pseudolosowych (xorshift32). */
export function createRandom(seed: number): () => number {
  let state = seed | 0 || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

const MAX_ATTEMPTS = 20_000;

/**
 * Monte Carlo. Układy rąk z zakresów losujemy niezależnie i przy konflikcie
 * odrzucamy cały zestaw, dzięki czemu wynik nie jest obciążony kolejnością graczy.
 */
export function simulateEquity(
  { players, board, iterations }: EquityRequest,
  onProgress?: (done: number) => void,
  random: () => number = createRandom((Math.random() * 2 ** 32) | 0),
): EquityResult {
  const count = players.length;
  if (count < 2) throw new Error("Potrzeba co najmniej dwóch graczy.");

  const baseUsed = new Uint8Array(52);
  const take = (card: Card) => {
    if (baseUsed[card]) throw new Error("Ta sama karta została użyta dwa razy.");
    baseUsed[card] = 1;
  };
  board.forEach(take);
  players.forEach((player) => player.type === "hand" && player.cards.forEach(take));

  const ranges: { index: number; combos: [Card, Card][] }[] = [];
  players.forEach((player, index) => {
    if (player.type !== "range") return;
    const combos = player.combos.filter(([a, b]) => !baseUsed[a] && !baseUsed[b]);
    if (combos.length === 0) {
      throw new Error("Zakres jednego z graczy nie zawiera żadnej możliwej kombinacji.");
    }
    ranges.push({ index, combos });
  });

  const hole = new Int32Array(count * 2);
  players.forEach((player, index) => {
    if (player.type === "hand") {
      hole[index * 2] = player.cards[0];
      hole[index * 2 + 1] = player.cards[1];
    }
  });
  const randomPlayers = players.flatMap((player, index) => (player.type === "random" ? [index] : []));

  const boardBase = [0, 0, 0, 0];
  for (const card of board) boardBase[card & 3] |= 1 << (card >> 2);
  const missing = 5 - board.length;

  const wins = new Float64Array(count);
  const ties = new Float64Array(count);
  const shares = new Float64Array(count);
  const values = new Int32Array(count);
  const used = new Uint8Array(52);
  const masks = new Int32Array(4);

  const draw = (): Card => {
    let card: number;
    do card = (random() * 52) | 0;
    while (used[card]);
    used[card] = 1;
    return card;
  };

  const progressStep = Math.max(1, Math.floor(iterations / 50));

  for (let iteration = 0; iteration < iterations; iteration++) {
    for (let attempt = 0; ; attempt++) {
      if (attempt >= MAX_ATTEMPTS) {
        throw new Error("Podane zakresy wykluczają się nawzajem (brakuje kart w talii).");
      }
      used.set(baseUsed);
      let conflict = false;
      for (const { index, combos } of ranges) {
        const [a, b] = combos[(random() * combos.length) | 0];
        if (used[a] || used[b]) {
          conflict = true;
          break;
        }
        used[a] = used[b] = 1;
        hole[index * 2] = a;
        hole[index * 2 + 1] = b;
      }
      if (!conflict) break;
    }
    for (const index of randomPlayers) {
      hole[index * 2] = draw();
      hole[index * 2 + 1] = draw();
    }

    for (let suit = 0; suit < 4; suit++) masks[suit] = boardBase[suit];
    for (let i = 0; i < missing; i++) {
      const card = draw();
      masks[card & 3] |= 1 << (card >> 2);
    }

    let best = -1;
    let winners = 0;
    for (let p = 0; p < count; p++) {
      const a = hole[p * 2];
      const b = hole[p * 2 + 1];
      const bitA = 1 << (a >> 2);
      const bitB = 1 << (b >> 2);
      const suitA = a & 3;
      const suitB = b & 3;
      const value = evaluateMasks(
        masks[0] | (suitA === 0 ? bitA : 0) | (suitB === 0 ? bitB : 0),
        masks[1] | (suitA === 1 ? bitA : 0) | (suitB === 1 ? bitB : 0),
        masks[2] | (suitA === 2 ? bitA : 0) | (suitB === 2 ? bitB : 0),
        masks[3] | (suitA === 3 ? bitA : 0) | (suitB === 3 ? bitB : 0),
      );
      values[p] = value;
      if (value > best) {
        best = value;
        winners = 1;
      } else if (value === best) winners++;
    }
    for (let p = 0; p < count; p++) {
      if (values[p] !== best) continue;
      if (winners === 1) wins[p]++;
      else ties[p]++;
      shares[p] += 1 / winners;
    }
    if (onProgress && (iteration + 1) % progressStep === 0) onProgress(iteration + 1);
  }

  return {
    iterations,
    players: players.map((_, p) => ({
      win: wins[p] / iterations,
      tie: ties[p] / iterations,
      equity: shares[p] / iterations,
    })),
  };
}

/** Wymagane equity do opłacalnego sprawdzenia. Pula zawiera już zakład rywala. */
export const requiredEquity = (pot: number, toCall: number): number =>
  toCall <= 0 ? 0 : toCall / (pot + toCall);

/** Wartość oczekiwana sprawdzenia (bez dalszej licytacji). */
export const callEv = (equity: number, pot: number, toCall: number): number =>
  equity * (pot + toCall) - toCall;
