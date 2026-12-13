/** Format plików z zakresami (data/ranges/*.json) i ich sprawdzanie. Opis dla ludzi: README. */
import { ALL_HANDS } from "./cards";
import { parseRange } from "./rangeParser";
import type { Source, SourceType } from "./sources";

export type Position = "UTG" | "UTG+1" | "UTG+2" | "LJ" | "HJ" | "CO" | "BTN" | "SB" | "BB";

/** Pozycje przy stole w kolejności działania preflop. W heads-up SB jest też buttonem. */
export const POSITIONS: Record<number, Position[]> = {
  2: ["SB", "BB"],
  3: ["BTN", "SB", "BB"],
  4: ["CO", "BTN", "SB", "BB"],
  5: ["HJ", "CO", "BTN", "SB", "BB"],
  6: ["UTG", "HJ", "CO", "BTN", "SB", "BB"],
  7: ["UTG", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
  8: ["UTG", "UTG+1", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
  9: ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"],
};

/** Pierwsze wejście do puli, odpowiedź na podbicie albo odpowiedź na all-in. */
export type Situation =
  | { type: "open" }
  | { type: "vsRaise" | "vsAllin"; raiser: Position; callers?: number };

export const PLAYED_ACTIONS = ["raise", "call", "allin"] as const;
export type PlayedAction = (typeof PLAYED_ACTIONS)[number];

export interface RangeSpot {
  players: number;
  position: Position;
  /** Stack efektywny w BB. */
  stack: number;
  situation: Situation;
  /** Zapis zakresu na każdą akcję, np. { "raise": "TT+, AQs+" }. Reszta rąk to fold. */
  actions: Partial<Record<PlayedAction, string>>;
  /** Do ilu BB podbijamy (open) albo do ilu podbił rywal (vsRaise). */
  raiseTo?: number;
  /** Zysk w BB względem foldu dla 169 rąk w kolejności ALL_HANDS (opcjonalnie). */
  ev?: number[];
}

export interface RangeFile {
  id: string;
  title: string;
  source: Source;
  /** false = w aplikacji pojawia się „Przybliżenie – niezweryfikowane”. */
  verified: boolean;
  format: { game: "cash" | "tournament"; ante: number; rake?: number };
  assumptions?: string[];
  /** Wynik zależy tylko od liczby graczy za nami, więc pasuje też do mniejszych stołów. */
  matchBySeatsBehind?: boolean;
  spots: RangeSpot[];
}

const SOURCE_TYPES: SourceType[] = ["book", "solver", "math", "user", "article"];
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** Zwraca listę problemów. Pusta lista = plik jest poprawny. */
export function validateRangeFile(input: unknown): string[] {
  if (typeof input !== "object" || input === null) return ["Plik nie zawiera obiektu JSON."];
  const file = input as Partial<RangeFile>;
  const errors: string[] = [];
  if (!isText(file.id)) errors.push("Brakuje pola id.");
  if (!isText(file.title)) errors.push("Brakuje pola title.");
  if (!isText(file.source?.author)) errors.push("Brakuje autora źródła (source.author).");
  if (!isText(file.source?.title)) errors.push("Brakuje tytułu źródła (source.title).");
  if (!file.source || !SOURCE_TYPES.includes(file.source.type)) {
    errors.push(`Pole source.type musi mieć wartość: ${SOURCE_TYPES.join(", ")}.`);
  }
  if (typeof file.verified !== "boolean") errors.push("Pole verified musi mieć wartość true albo false.");
  if (!file.format || !["cash", "tournament"].includes(file.format.game) || typeof file.format.ante !== "number") {
    errors.push("Pole format musi zawierać game (cash albo tournament) i ante (liczba).");
  }
  if (!Array.isArray(file.spots) || file.spots.length === 0) return [...errors, "Brakuje listy spots."];

  const seen = new Set<string>();
  file.spots.forEach((spot, index) => {
    const problems = validateSpot(spot);
    const key = problems.length ? "" : spotKey(spot);
    if (key && seen.has(key)) problems.push("ta sama sytuacja występuje drugi raz");
    seen.add(key);
    problems.forEach((problem) => errors.push(`Sytuacja ${index + 1}: ${problem}.`));
  });
  return errors;
}

function validateSpot(spot: RangeSpot): string[] {
  const seats = POSITIONS[spot?.players];
  if (!seats) return ["liczba graczy musi być od 2 do 9"];
  if (!seats.includes(spot.position)) return [`przy ${spot.players} graczach nie ma pozycji ${spot.position}`];
  const errors: string[] = [];
  if (!(spot.stack > 0)) errors.push("stack musi być liczbą większą od zera");

  const { situation } = spot;
  if (situation?.type === "open") {
    if (spot.position === "BB") errors.push("BB nie może wejść do puli jako pierwszy");
  } else if (situation?.type === "vsRaise" || situation?.type === "vsAllin") {
    const gap = seats.indexOf(spot.position) - seats.indexOf(situation.raiser) - 1;
    const callers = situation.callers ?? 0;
    if (!seats.includes(situation.raiser) || gap < 0) errors.push("podbijający musi siedzieć przed nami");
    else if (!Number.isInteger(callers) || callers < 0 || callers > gap) errors.push("niemożliwa liczba callerów");
  } else errors.push("situation.type musi mieć wartość open, vsRaise albo vsAllin");

  if (spot.ev && (spot.ev.length !== 169 || spot.ev.some((value) => !Number.isFinite(value)))) {
    errors.push("ev musi zawierać 169 liczb");
  }
  const taken = new Map<string, string>();
  for (const [action, text] of Object.entries(spot.actions ?? {})) {
    if (!(PLAYED_ACTIONS as readonly string[]).includes(action)) {
      errors.push(`nieznana akcja ${action}`);
      continue;
    }
    const range = parseRange(text);
    if (range.errors.length) errors.push(`niezrozumiały zapis: ${range.errors.join(", ")}`);
    for (const hand of range.hands) {
      if (taken.has(hand)) errors.push(`${hand} ma dwie akcje (${taken.get(hand)} i ${action})`);
      taken.set(hand, action);
    }
  }
  if (!spot.actions) errors.push("brakuje pola actions");
  return errors;
}

export const spotKey = ({ players, position, stack, situation }: Omit<RangeSpot, "actions">): string =>
  [players, position, stack, situation.type,
    ...(situation.type === "open" ? [] : [situation.raiser, situation.callers ?? 0])].join("|");

// ───────────────────────────── CSV ─────────────────────────────

const REQUIRED_COLUMNS = ["players", "position", "stack", "situation", "action", "hands"];
const ALL_COLUMNS = [...REQUIRED_COLUMNS, "raiser", "callers", "frequency", "raise_to"];

function splitLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (char === separator && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else cell += char;
  }
  return [...cells, cell.trim()];
}

/**
 * Zamienia CSV na listę sytuacji. Gdy ręka ma kilka akcji z częstością (strategia mieszana),
 * zostaje najczęstsza z nich; to, czego brakuje do 100%, liczymy jako fold.
 */
export function parseRangeCsv(text: string): { spots: RangeSpot[]; errors: string[] } {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return { spots: [], errors: ["Plik CSV potrzebuje nagłówka i co najmniej jednego wiersza."] };
  const separator = splitLine(lines[0], ";").length > splitLine(lines[0], ",").length ? ";" : ",";
  const header = splitLine(lines[0], separator).map((name) => name.toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((name) => !header.includes(name));
  const unknown = header.filter((name) => !ALL_COLUMNS.includes(name));
  if (missing.length) return { spots: [], errors: [`Brakuje kolumn: ${missing.join(", ")}.`] };
  if (unknown.length) return { spots: [], errors: [`Nieznane kolumny: ${unknown.join(", ")}.`] };

  const errors: string[] = [];
  const groups = new Map<string, { spot: RangeSpot; hands: Map<string, Map<string, number>> }>();
  lines.slice(1).forEach((line, index) => {
    const cells = splitLine(line, separator);
    const at = (name: string) => cells[header.indexOf(name)] ?? "";
    const number = (name: string) => Number(at(name).replace(",", "."));
    const fail = (message: string) => errors.push(`Wiersz ${index + 2}: ${message}.`);

    const type = at("situation") as Situation["type"];
    const situation: Situation =
      type === "open" ? { type } : { type, raiser: at("raiser").toUpperCase() as Position, callers: number("callers") };
    const spot: RangeSpot = {
      players: number("players"), position: at("position").toUpperCase() as Position, stack: number("stack"),
      situation, actions: {}, ...(at("raise_to") && { raiseTo: number("raise_to") }),
    };
    const problems = validateSpot(spot);
    if (problems.length) return fail(problems.join("; "));
    if (spot.raiseTo !== undefined && !(spot.raiseTo > 0)) return fail("raise_to musi być liczbą większą od zera");
    const action = at("action").toLowerCase();
    if (action !== "fold" && !(PLAYED_ACTIONS as readonly string[]).includes(action)) return fail(`nieznana akcja „${action}”`);
    const frequency = at("frequency") ? number("frequency") : 100;
    if (!(frequency >= 0 && frequency <= 100)) return fail("frequency musi być od 0 do 100");
    const range = parseRange(at("hands"));
    if (range.errors.length) return fail(`niezrozumiały zapis: ${range.errors.join(", ")}`);
    if (!range.hands.size) return fail("brakuje rąk (pojedyncze kombinacje, np. AsKs, nie są obsługiwane)");

    const key = spotKey(spot);
    const group = groups.get(key) ?? { spot, hands: new Map() };
    groups.set(key, group);
    for (const hand of range.hands) {
      const options = group.hands.get(hand) ?? new Map<string, number>();
      options.set(action, (options.get(action) ?? 0) + frequency);
      group.hands.set(hand, options);
    }
  });

  const spots = [...groups.values()].map(({ spot, hands }) => {
    const picked: Partial<Record<PlayedAction, string[]>> = {};
    for (const hand of ALL_HANDS) {
      const options = hands.get(hand);
      if (!options) continue;
      const total = [...options.values()].reduce((sum, value) => sum + value, 0);
      if (total > 100.5) errors.push(`${hand} (${spot.position}, ${spot.stack} BB): akcje sumują się do ${total}%.`);
      options.set("fold", (options.get("fold") ?? 0) + Math.max(0, 100 - total));
      const [best] = [...options].sort((a, b) => b[1] - a[1])[0];
      if (best !== "fold") (picked[best as PlayedAction] ??= []).push(hand);
    }
    const actions = Object.fromEntries(Object.entries(picked).map(([action, list]) => [action, list.join(" ")]));
    return { ...spot, actions };
  });
  return { spots, errors };
}
