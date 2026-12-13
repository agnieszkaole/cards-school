import { describe, expect, it } from "vitest";
import { FULL_DECK, parseCards, rankOf, shuffle, suitOf, type Card } from "@/lib/cards";
import { createRandom } from "@/lib/equity";
import { categoryName, categoryOf, describeValue, evaluate } from "@/lib/evaluator";

const value = (text: string) => evaluate(parseCards(text));
const name = (text: string) => categoryName(value(text));

describe("kategorie układów", () => {
  it.each([
    ["As Kd 9h 7c 5s 3d 2h", "wysoka karta"],
    ["As Ad 9h 7c 5s 3d 2h", "para"],
    ["As Ad 9h 9c 5s 3d 2h", "dwie pary"],
    ["As Ad Ah 9c 5s 3d 2h", "trójka"],
    ["9s 8d 7h 6c 5s Ad Ah", "strit"],
    ["As Js 9s 4s 2s Kd Kh", "kolor"],
    ["As Ad Ah Kc Ks 3d 2h", "full"],
    ["As Ad Ah Ac Ks Kd Kh", "kareta"],
    ["9s 8s 7s 6s 5s Ad Ah", "poker"],
  ])("%s → %s", (cards, expected) => expect(name(cards)).toBe(expected));

  it("porządkuje kategorie od najsłabszej do najsilniejszej", () => {
    const values = [
      "As Kd 9h 7c 5s 3d 2h", "2s 2d 9h 7c 5s Kd Ah", "2s 2d 3h 3c 5s 9d Jh",
      "2s 2d 2h 9c 5s Jd Kh", "As 2d 3h 4c 5s 9d Jh", "7s 5s 4s 3s 2s Kd Qh",
      "2s 2d 2h 3c 3s Kd Qh", "2s 2d 2h 2c 3s Kd Qh", "As 2s 3s 4s 5s Kd Qh",
    ].map(value);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
    expect(new Set(values.map(categoryOf)).size).toBe(9);
  });
});

describe("strity", () => {
  it("rozpoznaje wheel jako najniższego strita", () => {
    expect(describeValue(value("As 2d 3h 4c 5s 9d 9h"))).toBe("strit do piątki");
    expect(value("As 2d 3h 4c 5s Kd Qh")).toBeLessThan(value("2d 3h 4c 5s 6s Kd Qh"));
  });
  it("przy 6-5-4-3-2-A wybiera strita do szóstki", () =>
    expect(describeValue(value("As 2d 3h 4c 5s 6d Kh"))).toBe("strit do szóstki"));
  it("nie zawija strita przez asa (Q-K-A-2-3)", () =>
    expect(name("Qs Kd Ah 2c 3s 8d 7h")).toBe("wysoka karta"));
  it("broadway to najwyższy strit", () =>
    expect(value("As Kd Qh Jc Ts 2d 2h")).toBeGreaterThan(value("9d Kd Qh Jc Ts 2d 2h")));
});

describe("strit w kolorze a kolor", () => {
  it("strit i kolor z różnych kart to nie poker", () =>
    expect(name("9s 8s 7s 6s 5d As 2h")).toBe("kolor"));
  it("niski poker bije karetę", () => {
    expect(value("6s 5s 4s 3s 2s Kd Ad")).toBeGreaterThan(value("As Ad Ah Ac Ks Kd 2h"));
    expect(describeValue(value("6s 5s 4s 3s 2s Kd Ad"))).toBe("poker do szóstki");
  });
  it("w siedmiu kartach jednego koloru wybiera pokera, nie kolor z asem", () =>
    expect(describeValue(value("As Qs 8s 7s 6s 5s 4s"))).toBe("poker do ósemki"));
  it("steel wheel (A-5 w kolorze)", () =>
    expect(describeValue(value("As 2s 3s 4s 5s 6d 7h"))).toBe("poker do piątki"));
  it("poker królewski", () =>
    expect(describeValue(value("As Ks Qs Js Ts 2d 2h"))).toBe("poker królewski"));
});

describe("kickery i remisy", () => {
  it("para: decyduje kicker", () =>
    expect(value("As Kd Ah 9c 7s 3d 2h")).toBeGreaterThan(value("Ac Qd Ah 9c 7s 3d 2h")));
  it("para: kicker spoza najlepszej piątki nie ma znaczenia", () =>
    expect(value("As 4d Ah Kc Qs Jd 2h")).toBe(value("Ac 3d Ah Kc Qs Jd 2h")));
  it("dwie pary: z trzech par liczą się dwie najwyższe", () => {
    expect(describeValue(value("As Ad Kh Kc Qs Qd 2h"))).toBe("dwie pary (asów i króli)");
    expect(value("As Ad Kh Kc Qs Qd 2h")).toBe(value("As Ad Kh Kc Qs 7d 2h"));
  });
  it("trójka: liczą się dwa kickery", () =>
    expect(value("9s 9d 9h Ac 5s 3d 2h")).toBeGreaterThan(value("9s 9d 9h Ac 4s 3d 2h")));
  it("kareta: decyduje kicker", () =>
    expect(value("9s 9d 9h 9c As 2d 3h")).toBeGreaterThan(value("9s 9d 9h 9c Ks Kd 3h")));
  it("kolor: porównuje kolejne karty", () =>
    expect(value("As Js 9s 4s 3s Kd Kh")).toBeGreaterThan(value("As Js 9s 4s 2s Kd Kh")));
  it("kolor z siedmiu kart bierze pięć najwyższych", () =>
    expect(value("As Ks Qs 9s 7s 4s 2s")).toBe(value("As Ks Qs 9s 7s 3d 2h")));
});

describe("fulle", () => {
  it("z dwóch trójek powstaje full z wyższą trójką", () =>
    expect(describeValue(value("As Ad Ah Kc Ks Kd 2h"))).toBe("full (trójka asów, para króli)"));
  it("przy trójce i dwóch parach wybiera wyższą parę", () =>
    expect(describeValue(value("5s 5d 5h Kc Ks 9d 9h"))).toBe("full (trójka piątek, para króli)"));
  it("wyższa trójka jest ważniejsza od pary", () =>
    expect(value("3s 3d 3h 2c 2s 9d 8h")).toBeGreaterThan(value("2s 2d 2h Ac As 9d 8h")));
});

/** Wolna, oczywista implementacja: najlepsza z 21 piątek. Służy za wzorzec. */
function slowFive(cards: Card[]): number[] {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const groups = [...new Set(ranks)]
    .map((rank) => ({ rank, count: ranks.filter((other) => other === rank).length }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);
  const flush = new Set(cards.map(suitOf)).size === 1;
  const wheel = ranks.join() === "12,3,2,1,0";
  const straight = groups.length === 5 && (ranks[0] - ranks[4] === 4 || wheel);
  const order = wheel ? [3] : straight ? [ranks[0]] : groups.map((group) => group.rank);
  const shape = groups.map((group) => group.count).join("");
  const byShape: Record<string, number> = { "41": 7, "32": 6, "311": 3, "221": 2, "2111": 1 };
  const category = straight && flush ? 8 : flush ? 5 : straight ? 4 : (byShape[shape] ?? 0);
  return [category, ...order];
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? -1) - (b[i] ?? -1);
    if (diff) return Math.sign(diff);
  }
  return 0;
}

function slowSeven(cards: Card[]): number[] {
  let best = [-1];
  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 7; j++) {
      const score = slowFive(cards.filter((_, k) => k !== i && k !== j));
      if (compare(score, best) > 0) best = score;
    }
  }
  return best;
}

it("zgadza się z wolnym ewaluatorem na 5000 losowych par rąk", () => {
  const random = createRandom(7);
  for (let i = 0; i < 5000; i++) {
    const deck = shuffle(FULL_DECK, random);
    const a = deck.slice(0, 7);
    const b = [...deck.slice(0, 5), deck[7], deck[8]];
    expect(categoryOf(evaluate(a))).toBe(slowSeven(a)[0]);
    expect(Math.sign(evaluate(a) - evaluate(b))).toBe(compare(slowSeven(a), slowSeven(b)));
  }
});
