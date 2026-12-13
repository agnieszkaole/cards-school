import { describe, expect, it } from "vitest";
import {
  ALL_HANDS, HAND_GRID, TOTAL_COMBOS, cardToString, comboCount, handCombos, parseCard, parseCards,
} from "@/lib/cards";
import { callEv, createRandom, requiredEquity, simulateEquity, type PlayerSpec } from "@/lib/equity";
import { parseRange } from "@/lib/rangeParser";

describe("karty", () => {
  it("koduje i dekoduje 52 karty", () => {
    for (let card = 0; card < 52; card++) expect(parseCard(cardToString(card))).toBe(card);
    expect(parseCard("1s")).toBeNull();
  });
  it("siatka ma 169 rąk i 1326 kombinacji", () => {
    expect(new Set(ALL_HANDS).size).toBe(169);
    expect(ALL_HANDS.reduce((sum, hand) => sum + comboCount(hand), 0)).toBe(TOTAL_COMBOS);
    expect(HAND_GRID[0][1]).toBe("AKs");
    expect(HAND_GRID[1][0]).toBe("AKo");
  });
  it("liczba wygenerowanych kombinacji zgadza się z comboCount", () =>
    ALL_HANDS.forEach((hand) => expect(handCombos(hand)).toHaveLength(comboCount(hand))));
});

describe("parser zakresów", () => {
  it.each([
    ["TT+", "AA KK QQ JJ TT"],
    ["A2s+", "A2s A3s A4s A5s A6s A7s A8s A9s ATs AJs AQs AKs"],
    ["KQo", "KQo"],
    ["76s-54s", "54s 65s 76s"],
    ["54s - 76s", "54s 65s 76s"],
    ["A5s-A2s", "A2s A3s A4s A5s"],
    ["TT-88", "88 99 TT"],
    ["ak", "AKo AKs"],
    ["T9s+", "T9s"],
  ])("%s", (text, expected) =>
    expect(parseRange(text).hands).toEqual(new Set(expected.split(" "))));

  it("liczy kombinacje i usuwa powtórzenia", () => {
    expect(parseRange("TT+, AQs+, AKo").combos).toHaveLength(30 + 8 + 12);
    expect(parseRange("AKs, AsKs, AK").combos).toHaveLength(16);
    expect(parseRange("100%").combos).toHaveLength(TOTAL_COMBOS);
  });
  it("zgłasza błędy, zachowując poprawną część", () => {
    const range = parseRange("QQ+, XYs, AAs, 76s-A2o");
    expect(range.errors).toEqual(["XYs", "AAs", "76s-A2o"]);
    expect(range.hands.size).toBe(3);
  });
});

describe("equity", () => {
  const hand = (text: string): PlayerSpec => ({ type: "hand", cards: parseCards(text) as [number, number] });
  const range = (text: string): PlayerSpec => ({ type: "range", combos: parseRange(text).combos });
  const run = (players: PlayerSpec[], board = "") =>
    simulateEquity({ players, board: parseCards(board), iterations: 60_000 }, undefined, createRandom(1)).players;

  it.each([
    ["AsAh", "KdKc", 0.82],
    ["AsKs", "QdQh", 0.46],
    ["AsKd", "7h2c", 0.67],
  ])("%s vs %s ≈ %f", (a, b, expected) =>
    expect(Math.abs(run([hand(a), hand(b)])[0].equity - expected)).toBeLessThan(0.012));

  it("suma equity wynosi 1 także z zakresami i ośmioma rywalami", () => {
    const rivals = Array.from({ length: 7 }, (): PlayerSpec => ({ type: "random" }));
    const result = run([hand("AsKs"), range("TT+"), ...rivals]);
    expect(result.reduce((sum, player) => sum + player.equity, 0)).toBeCloseTo(1, 6);
  });
  it("uwzględnia blokery: AA kontra zakres AA to głównie remisy", () =>
    expect(run([hand("AsAh"), range("AA")])[0].equity).toBeCloseTo(0.5, 1));
  it("pełny board daje wynik pewny, a wspólny układ oznacza podział", () => {
    expect(run([hand("AsAh"), hand("KdKc")], "2c 7d 9h Js 3c")[0].win).toBe(1);
    expect(run([hand("2s3h"), hand("2d3c")], "As Ks Qs Js Ts")[0]).toEqual({ win: 0, tie: 1, equity: 0.5 });
  });
  it("zgłasza konflikt kart i niemożliwe zakresy", () => {
    expect(() => run([hand("AsAh"), hand("AsKc")])).toThrow(/dwa razy/);
    expect(() => run([range("AA"), range("AA"), range("AA")])).toThrow(/wykluczają/);
    expect(() => run([hand("AsAh"), hand("AcAd"), range("AA")])).toThrow(/żadnej/);
  });
  it("pot odds", () => {
    expect(requiredEquity(150, 50)).toBe(0.25);
    expect(callEv(0.25, 150, 50)).toBeCloseTo(0);
  });
});
