/**
 * ZAKRESY PREFLOP: wyszukiwanie w danych z data/ranges/*.json.
 * Ten plik nie zawiera żadnych liczb strategicznych. Gdy brakuje danych, getRange zwraca null.
 */
import { ALL_HANDS, TOTAL_COMBOS, comboCount } from "./cards";
import files from "./data/ranges.generated.json";
import {
  PLAYED_ACTIONS, POSITIONS, spotKey, type PlayedAction, type Position, type RangeFile, type RangeSpot,
  type Situation,
} from "./rangeData";
import { parseRange } from "./rangeParser";
import type { SourceType } from "./sources";

export { POSITIONS, type Position, type Situation };
export type Action = PlayedAction | "fold";

export interface RangeQuery {
  players: number;
  position: Position;
  stack: number;
  situation: Situation;
}

export interface RangeResult {
  actions: Record<string, Action>;
  /** Procent wszystkich kombinacji na każdą akcję. */
  percent: Record<Action, number>;
  /** Suma akcji innych niż fold. */
  playedPercent: number;
  /** Akcje możliwe w tej sytuacji (dla przycisków i legendy). */
  available: Action[];
  /** Zysk w BB względem foldu, jeśli plik go podaje. */
  ev: Record<string, number> | null;
  raiseTo: number | null;
  /** Plik, z którego pochodzi zakres. */
  file: Omit<RangeFile, "spots">;
}

export const RANGE_FILES = files as unknown as RangeFile[];
export const ALL_POSITIONS: Position[] = POSITIONS[9];

/** Gdy kilka plików opisuje tę samą sytuację, wygrywa pierwszy typ z tej listy. */
const PRIORITY: SourceType[] = ["user", "solver", "book", "article", "math"];

interface Entry {
  file: RangeFile;
  spot: RangeSpot;
}

/** Ta sama sytuacja przy mniejszym stole: liczy się, ilu graczy jest za nami. */
function* smallerTables(spot: RangeSpot): Generator<RangeSpot> {
  const from = POSITIONS[spot.players];
  for (let players = 2; players < spot.players; players++) {
    const move = (position: Position): Position | undefined =>
      POSITIONS[players][from.indexOf(position) - (spot.players - players)];
    const position = move(spot.position);
    if (!position) continue;
    if (spot.situation.type === "open") yield { ...spot, players, position };
    else {
      const raiser = move(spot.situation.raiser);
      if (raiser) yield { ...spot, players, position, situation: { ...spot.situation, raiser } };
    }
  }
}

const INDEX = new Map<string, Entry>();
/** Każda sytuacja, dla której mamy dane. */
export const QUERIES: RangeQuery[] = [];

function add(file: RangeFile, spot: RangeSpot) {
  const key = spotKey(spot);
  if (INDEX.has(key)) return;
  INDEX.set(key, { file, spot });
  const { players, position, stack, situation } = spot;
  QUERIES.push({ players, position, stack, situation });
}
const ordered = [...RANGE_FILES].sort((a, b) => PRIORITY.indexOf(a.source.type) - PRIORITY.indexOf(b.source.type));
for (const file of ordered) {
  for (const spot of file.spots) {
    add(file, spot);
    if (file.matchBySeatsBehind) for (const smaller of smallerTables(spot)) add(file, smaller);
  }
}

/** Stacki, dla których istnieją jakiekolwiek dane. */
export const STACKS: number[] = [...new Set(QUERIES.map(({ stack }) => stack))].sort((a, b) => a - b);

const cache = new Map<string, RangeResult>();

/** Zakres dla danej sytuacji albo null, gdy nie mamy dla niej danych ze źródłem. */
export function getRange(query: RangeQuery): RangeResult | null {
  const key = spotKey(query);
  const entry = INDEX.get(key);
  if (!entry) return null;
  const known = cache.get(key);
  if (known) return known;

  const { spot, file } = entry;
  const actions: Record<string, Action> = Object.fromEntries(ALL_HANDS.map((hand) => [hand, "fold"]));
  const available: Action[] = ["fold"];
  for (const action of PLAYED_ACTIONS) {
    const text = spot.actions[action];
    if (text === undefined) continue;
    available.push(action);
    for (const hand of parseRange(text).hands) actions[hand] = action;
  }
  const percent: Record<Action, number> = { raise: 0, call: 0, allin: 0, fold: 0 };
  for (const hand of ALL_HANDS) percent[actions[hand]] += (comboCount(hand) / TOTAL_COMBOS) * 100;
  const { spots: _spots, ...meta } = file;
  void _spots;
  const result: RangeResult = {
    actions, percent, available, file: meta,
    playedPercent: 100 - percent.fold,
    ev: spot.ev ? Object.fromEntries(ALL_HANDS.map((hand, index) => [hand, spot.ev![index]])) : null,
    raiseTo: spot.raiseTo ?? null,
  };
  cache.set(key, result);
  return result;
}

export const playedHands = (range: RangeResult): string[] =>
  ALL_HANDS.filter((hand) => range.actions[hand] !== "fold");

/** Zakres, z którym zagrał przeciwnik przed nami (jeśli go znamy). */
export function raiserRange({ players, stack, situation }: RangeQuery): RangeResult | null {
  if (situation.type === "open") return null;
  const range = getRange({ players, position: situation.raiser, stack, situation: { type: "open" } });
  const action = situation.type === "vsAllin" ? "allin" : "raise";
  return range && range.percent[action] > 0 ? range : null;
}

export const playersBehind = (players: number, position: Position): number =>
  players - 1 - POSITIONS[players].indexOf(position);

/** Nazwa akcji zależna od sytuacji (np. „3-bet” zamiast „raise”). */
export function actionName(action: Action, situation: Situation): string {
  if (action === "raise") {
    return situation.type === "open" ? "Raise" : (situation.callers ?? 0) > 0 ? "Squeeze (3-bet)" : "3-bet";
  }
  if (action === "call") return situation.type === "vsAllin" ? "Call all-in" : "Call";
  return action === "allin" ? "All-in" : "Fold";
}
