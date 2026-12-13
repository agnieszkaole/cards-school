import { describe, expect, it } from "vitest";
import { ALL_HANDS, handFromCards, parseCards } from "@/lib/cards";
import { createRandom, requiredEquity, simulateEquity } from "@/lib/equity";
import {
  MIN_GAP, VILLAIN_RANGES, analyzeBoard, exactEquity, findDraw, hitByRiver, randomTask, solveTask,
} from "@/lib/postflop";
import { CLOSE_EV, explainSpot, hasSpots, randomSpot, requiredVsAllin, tableView, type PreflopFilters } from "@/lib/preflopTrainer";
import { equityVsRange } from "@/lib/preflopEquity";
import { parseRangeCsv, validateRangeFile, type RangeFile } from "@/lib/rangeData";
import { parseRange } from "@/lib/rangeParser";
import { ALL_POSITIONS, POSITIONS, QUERIES, RANGE_FILES, STACKS, getRange, playedHands, type Position } from "@/lib/ranges";
import { emptyStats, recordAnswer } from "@/lib/stats";

const pair = (text: string) => parseCards(text) as [number, number];
const open = (players: number, position: Position, stack: number) =>
  getRange({ players, position, stack, situation: { type: "open" } })!;
const call = (players: number, position: Position, raiser: Position, stack: number) =>
  getRange({ players, position, stack, situation: { type: "vsAllin", raiser } })!;

describe("zakresy", () => {
  it("każdy plik jest poprawny i ma źródło", () =>
    RANGE_FILES.forEach((file) => expect(validateRangeFile(file)).toEqual([])));
  it("każda sytuacja daje komplet akcji i sumę 100%", () => {
    for (const query of QUERIES) {
      const range = getRange(query)!;
      expect(Object.keys(range.actions)).toHaveLength(169);
      expect(Object.values(range.percent).reduce((a, b) => a + b)).toBeCloseTo(100);
      expect(Object.values(range.actions).every((action) => range.available.includes(action))).toBe(true);
    }
  });
  it("nie zmyśla: bez danych zwraca null", () => expect(open(9, "BTN", 73)).toBeNull());

  // Dokładne rozwiązanie heads-up policzone osobno, pełną macierzą 169×169.
  it.each([[5, 70.6, 62], [10, 57.8, 37.3], [15, 45.5, 28.4]])("Nash heads-up przy %i BB", (stack, push, reply) => {
    expect(Math.abs(open(2, "SB", stack).percent.allin - push)).toBeLessThan(1);
    expect(Math.abs(call(2, "BB", "SB", stack).percent.call - reply)).toBeLessThan(1);
  });
  it("zakres all-in rośnie z pozycją i maleje ze stackiem", () => {
    const widths = POSITIONS[9].slice(0, -1).map((position) => open(9, position, 10).playedPercent);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(open(9, "BTN", 5).playedPercent).toBeGreaterThan(open(9, "BTN", 15).playedPercent);
  });
  it("mniejszy stół korzysta z wyniku dla tej samej liczby graczy za nami", () =>
    expect(open(6, "UTG", 10).actions).toEqual(open(9, "LJ", 10).actions));
  it("akcja zgadza się ze znakiem EV", () => {
    for (const query of QUERIES) {
      const range = getRange(query)!;
      if (!range.ev) continue;
      for (const hand of ALL_HANDS) {
        if (range.ev[hand] >= 0.01) expect(range.actions[hand]).not.toBe("fold");
        if (range.ev[hand] <= -0.01) expect(range.actions[hand]).toBe("fold");
      }
    }
  });
  it("heads-up call jest wart tyle, ile wynika z equity i pot odds", () => {
    const query = { players: 2, position: "BB", stack: 10, situation: { type: "vsAllin", raiser: "SB" } } as const;
    const range = getRange(query)!;
    const pushed = playedHands(open(2, "SB", 10));
    for (const hand of ALL_HANDS) {
      const ev = equityVsRange(hand, pushed)! * 20 - 9;
      expect(Math.abs(ev - range.ev![hand])).toBeLessThan(0.15);
    }
    expect(requiredVsAllin(query)).toBeCloseTo(0.45);
  });
});

describe("import zakresów", () => {
  const header = "players,position,stack,situation,raiser,callers,action,hands,frequency,raise_to";
  it("czyta CSV i wybiera najczęstszą akcję", () => {
    const { spots, errors } = parseRangeCsv([
      header,
      '9,BTN,100,vsRaise,CO,0,raise,"QQ+, AKs",100,2.5',
      "9,BTN,100,vsRaise,CO,0,raise,JJ,40,2.5",
      "9,BTN,100,vsRaise,CO,0,call,JJ,60,2.5",
      "9,BTN,100,vsRaise,CO,0,call,55,30,2.5",
    ].join("\n"));
    expect(errors).toEqual([]);
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ players: 9, raiseTo: 2.5, situation: { type: "vsRaise", raiser: "CO" } });
    expect(parseRange(spots[0].actions.raise!).hands).toEqual(new Set(["AA", "KK", "QQ", "AKs"]));
    expect(spots[0].actions.call).toBe("JJ");
  });
  it("czyta średnik i przecinek dziesiętny z polskiego Excela", () => {
    const { spots, errors } = parseRangeCsv("players;position;stack;situation;action;hands;raise_to\r\n9;UTG;100;open;raise;TT+, AQ+;2,5\r\n");
    expect(errors).toEqual([]);
    expect(spots[0].raiseTo).toBe(2.5);
  });
  it.each([
    ["9,BB,100,open,,,raise,AA,,", /BB nie może/],
    ["9,UTG,100,vsRaise,BTN,0,call,AA,,", /przed nami/],
    ["9,UTG,100,open,,,raise,XX,,", /niezrozumiały/],
    ["12,UTG,100,open,,,raise,AA,,", /od 2 do 9/],
    ["9,UTG,100,open,,,limp,AA,,", /nieznana akcja/],
  ])("zgłasza błąd w wierszu %s", (row, message) =>
    expect(parseRangeCsv(`${header}\n${row}`).errors.join()).toMatch(message));
  it("wymaga źródła i wykrywa rękę z dwiema akcjami", () => {
    const file: RangeFile = {
      id: "x", title: "x", verified: false, source: { author: "", title: "x", type: "user" },
      format: { game: "cash", ante: 0 },
      spots: [{ players: 9, position: "UTG", stack: 100, situation: { type: "open" }, actions: { raise: "AA", call: "AA" } }],
    };
    const errors = validateRangeFile(file).join();
    expect(errors).toMatch(/autora/);
    expect(errors).toMatch(/dwie akcje/);
  });
});

describe("trener preflop", () => {
  const all: PreflopFilters = { positions: ALL_POSITIONS, minStack: STACKS[0], maxStack: STACKS[STACKS.length - 1], mode: "all" };
  it("losuje tylko sytuacje z danymi i wyjaśnia je ze źródłem", () => {
    const random = createRandom(3);
    const filters: PreflopFilters = { ...all, positions: ["BTN", "BB"], minStack: 8, maxStack: 12 };
    for (let i = 0; i < 1000; i++) {
      const spot = randomSpot(filters, random)!;
      expect(["BTN", "BB"]).toContain(spot.position);
      expect(spot.stack).toBeGreaterThanOrEqual(8);
      expect(spot.stack).toBeLessThanOrEqual(12);
      const verdict = explainSpot(spot);
      expect(verdict.range.available).toContain(verdict.action);
      for (const factor of verdict.factors) {
        expect(factor.source).toBeDefined();
        expect(factor.text).not.toMatch(/NaN|undefined|null/);
      }
      const ev = verdict.range.ev![handFromCards(...spot.cards)];
      expect(verdict.acceptable.length).toBe(Math.abs(ev) < CLOSE_EV ? 1 : 0);
      expect(tableView(spot).seats.filter((seat) => seat.status === "hero")).toHaveLength(1);
    }
  });
  it("wykrywa filtry bez żadnej sytuacji", () => {
    expect(hasSpots({ ...all, positions: ["BB"], mode: "open" })).toBe(false);
    expect(hasSpots({ ...all, positions: [] })).toBe(false);
    expect(hasSpots(all)).toBe(true);
  });
});

it("statystyki liczą serię i usuwają błąd po poprawnej powtórce", () => {
  let stats = emptyStats<{ id: number }>();
  stats = recordAnswer(stats, { id: 1 }, true, { position: "BTN" });
  stats = recordAnswer(stats, { id: 2 }, false, { position: "BTN" });
  expect(stats).toMatchObject({
    streak: 0, bestStreak: 1, overall: { correct: 1, total: 2 }, mistakes: [{ id: 2 }],
  });
  expect(stats.groups.position.BTN).toEqual({ correct: 1, total: 2 });
  stats = recordAnswer(stats, { id: 2 }, true, { position: "BTN" });
  expect(stats.mistakes).toEqual([]);
});

describe("postflop", () => {
  it.each([
    ["AhJh", "Kh 7h 2d", "flush", 9],
    ["9c8d", "7h 6s 2d", "oesd", 8],
    ["AcKd", "Qh Js 2d", "gutshot", 4],
    ["9h8h", "7h 6h 2d", "combo", 15],
    ["7c7d", "Kh 7s 2d", null, 0],
    ["2c2d", "9h 8h 7h 6h", null, 0],
    ["AhJh", "Kh 7h 2d 3c 4s", null, 0],
  ])("%s na %s: %s, outy %i", (hero, board, draw, count) => {
    const result = findDraw(pair(hero), parseCards(board));
    expect(result.draw).toBe(draw);
    expect(result.outs).toHaveLength(count);
  });
  it("szansa do rivera zgadza się z kombinatoryką", () =>
    expect(hitByRiver(9, 3)).toBeCloseTo(1 - (38 * 37) / (47 * 46), 10));
  it("liczy układy na flopie", () => {
    const texture = analyzeBoard(parseCards("Qh Qd 5s"));
    expect(texture.paired).toBe(true);
    const trips = texture.made.filter(({ name }) => ["trójka", "full", "kareta"].includes(name));
    // Dama w ręce (8,1%) albo para piątek.
    expect(trips.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(95 / 1176 + 3 / 1176, 6);
  });
  it("dokładne equity zgadza się z niezależną symulacją", () => {
    const hero = pair("AhJh");
    const board = parseCards("Kh 7h 2d");
    const { combos } = parseRange(VILLAIN_RANGES[1]);
    const simulated = simulateEquity(
      { players: [{ type: "hand", cards: hero }, { type: "range", combos }], board, iterations: 100_000 },
      undefined, createRandom(5),
    ).players[0].equity;
    expect(Math.abs(exactEquity(hero, board, combos) - simulated)).toBeLessThan(0.008);
  });
  it.each(["outs", "potOdds", "call"] as const)("zadania %s mają jedną poprawną odpowiedź", (kind) => {
    const random = createRandom(11);
    for (let i = 0; i < (kind === "call" ? 25 : 300); i++) {
      const task = randomTask({ kind, street: "all" }, random);
      const verdict = solveTask(task);
      expect(task.options.filter((option) => option === verdict.correct)).toHaveLength(1);
      expect(new Set(task.options).size).toBe(task.options.length);
      if (kind !== "call") expect(task.options).toHaveLength(4);
      for (const factor of verdict.factors) expect(factor.source).toBeDefined();
      if (kind === "call") {
        const equity = exactEquity(task.hero, task.board, parseRange(task.range).combos);
        expect(Math.abs(equity - requiredEquity(task.pot + task.bet, task.bet))).toBeGreaterThanOrEqual(MIN_GAP);
      }
    }
  });
});
