/** Statystyki treningu zapisywane w localStorage (wspólne dla obu trenerów). */
export interface Tally {
  correct: number;
  total: number;
}

export interface TrainerStats<Spot> {
  overall: Tally;
  streak: number;
  bestStreak: number;
  /** Rozbicie: nazwa grupy → klucz → wynik, np. position → BTN → 8/10. */
  groups: Record<string, Record<string, Tally>>;
  mistakes: Spot[];
}

const MAX_MISTAKES = 50;

export const emptyStats = <Spot>(): TrainerStats<Spot> => ({
  overall: { correct: 0, total: 0 },
  streak: 0,
  bestStreak: 0,
  groups: {},
  mistakes: [],
});

const bump = (tally: Tally | undefined, correct: boolean): Tally => ({
  correct: (tally?.correct ?? 0) + (correct ? 1 : 0),
  total: (tally?.total ?? 0) + 1,
});

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function recordAnswer<Spot>(
  stats: TrainerStats<Spot>,
  spot: Spot,
  correct: boolean,
  keys: Record<string, string>,
): TrainerStats<Spot> {
  const groups = { ...stats.groups };
  for (const [group, key] of Object.entries(keys)) {
    groups[group] = { ...groups[group], [key]: bump(groups[group]?.[key], correct) };
  }
  const streak = correct ? stats.streak + 1 : 0;
  const others = stats.mistakes.filter((item) => !same(item, spot));
  return {
    overall: bump(stats.overall, correct),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    groups,
    mistakes: correct ? others : [...others, spot].slice(-MAX_MISTAKES),
  };
}

export const accuracy = ({ correct, total }: Tally): number =>
  total === 0 ? 0 : Math.round((correct / total) * 100);
