import { expect, it } from "vitest";
import { ALL_HANDS, comboCount } from "@/lib/cards";
import { LESSONS, lessonSources } from "@/lib/lessons";
import { equityVsHand, equityVsRange } from "@/lib/preflopEquity";
import { getRange, playedHands, type Position } from "@/lib/ranges";
import { SOURCES } from "@/lib/sources";

it.each(LESSONS.map((lesson) => [lesson.title, lesson] as const))("lekcja ma źródła i quiz: %s", (_, lesson) => {
  for (const block of lesson.body) if (!("h" in block)) expect(block.src.length).toBeGreaterThan(0);
  for (const { options, answer, src } of lesson.quiz) {
    expect(options[answer]).toBeDefined();
    expect(src.length).toBeGreaterThan(0);
  }
  for (const id of lessonSources(lesson)) expect(SOURCES[id]).toBeDefined();
  expect(lesson.quiz.length).toBeGreaterThanOrEqual(3);
  expect(lesson.quiz.length).toBeLessThanOrEqual(5);
});

const range = (position: Position, stack: number, players = 9, raiser?: Position) =>
  getRange({ players, position, stack, situation: raiser ? { type: "vsAllin", raiser } : { type: "open" } })!;

it("twierdzenia wpisane w tekst zgadzają się z danymi", () => {
  // Strona główna: KJo przy 10 BB.
  expect(range("UTG", 10).actions.KJo).toBe("fold");
  expect(range("BTN", 10).actions.KJo).toBe("allin");
  // Lekcja o stacku: 76s i Q3o heads-up przy 10 BB.
  const push = range("SB", 10, 2);
  expect(push.actions["76s"]).toBe("allin");
  expect(push.actions.Q3o).toBe("fold");
  const callers = playedHands(range("BB", 10, 2, "SB"));
  expect(equityVsRange("76s", callers)!).toBeGreaterThan(equityVsRange("Q3o", callers)!);
  expect(equityVsRange("76s", ALL_HANDS)!).toBeLessThan(equityVsRange("Q3o", ALL_HANDS)!);
});

it("liczby z kombinatoryki podane w lekcjach", () => {
  const strong = ["AA", "KK", "QQ"].reduce((sum, hand) => sum + comboCount(hand), 0) / 1326;
  expect(1 - (1 - strong) ** 8).toBeCloseTo(0.1, 1);
  expect(1 - (1 - strong) ** 2).toBeLessThan(0.03);
  const flops = (52 * 51 * 50) / 6;
  expect((4 * 286) / flops).toBeCloseTo(0.052, 3);
  expect((4 * 13 ** 3) / flops).toBeCloseTo(0.398, 3);
  expect((13 * 6 * 48) / flops).toBeCloseTo(0.169, 3);
  expect(1 - (47 * 46) / (49 * 48)).toBeCloseTo(0.081, 3);
});

it("equity ręka na rękę zgadza się ze znanymi wartościami", () => {
  expect(equityVsHand("AA", "KK")).toBeCloseTo(0.82, 2);
  expect(equityVsHand("KK", "AA") + equityVsHand("AA", "KK")).toBeCloseTo(1);
  expect(equityVsRange("AA", ALL_HANDS)!).toBeCloseTo(0.852, 2);
});
