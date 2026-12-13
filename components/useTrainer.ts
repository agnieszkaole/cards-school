"use client";

import { useState } from "react";
import { emptyStats, recordAnswer, type TrainerStats } from "@/lib/stats";
import { useStored } from "@/lib/storage";

const EMPTY = emptyStats<never>();

/**
 * Wspólny przebieg obu trenerów: losowanie, odpowiedź, statystyki, powtórka błędów.
 * Wywołuj tylko w komponencie renderowanym po stronie klienta (losuje przy starcie).
 */
export function useTrainer<Spot, Answer extends string>(storageKey: string, deal: () => Spot | null) {
  const [stats, setStats] = useStored<TrainerStats<Spot>>(storageKey, EMPTY);
  const [round, setRound] = useState(() => ({ id: 0, spot: deal(), answer: null as Answer | null }));
  const [review, setReview] = useState(false);

  const show = (spot: Spot | null) => setRound(({ id }) => ({ id: id + 1, spot, answer: null }));

  const pickMistake = (): Spot | undefined => {
    const current = JSON.stringify(round.spot);
    const others = stats.mistakes.filter((item) => JSON.stringify(item) !== current);
    const pool = others.length ? others : stats.mistakes;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  return {
    ...round,
    stats,
    review,
    next: () => {
      const mistake = review ? pickMistake() : undefined;
      if (!mistake) setReview(false);
      show(mistake ?? deal());
    },
    toggleReview: (on: boolean) => {
      const mistake = on ? pickMistake() : undefined;
      setReview(Boolean(mistake));
      show(mistake ?? deal());
    },
    /** Nowe rozdanie po zmianie filtrów. */
    redeal: (spot: Spot | null) => {
      setReview(false);
      show(spot);
    },
    submit: (answer: Answer, correct: boolean, keys: Record<string, string>) => {
      if (round.answer !== null || round.spot === null) return;
      const { spot } = round;
      setRound({ ...round, answer });
      setStats((current) => recordAnswer(current, spot, correct, keys));
    },
    reset: () => setStats(EMPTY),
  };
}
