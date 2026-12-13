/** Trener preflop: losuje wyłącznie sytuacje, dla których mamy dane, i wyjaśnia je liczbami z tych danych. */
import { ALL_HANDS, HAND_GRID, comboCount, handCombos, handFromCards, type Card } from "./cards";
import { num, pct, plural } from "./format";
import { equityVsRange } from "./preflopEquity";
import {
  POSITIONS, QUERIES, actionName, getRange, playedHands, playersBehind, raiserRange,
  type Action, type Position, type RangeQuery, type RangeResult,
} from "./ranges";
import { SOURCES, type Source } from "./sources";

export interface PreflopSpot extends RangeQuery {
  cards: [Card, Card];
}

export interface PreflopFilters {
  positions: Position[];
  minStack: number;
  maxStack: number;
  mode: "all" | "open" | "defense";
}

/** Poniżej tej różnicy (w BB) uznajemy oba zagrania, bo wynik mieści się w błędzie symulacji. */
export const CLOSE_EV = 0.03;

const pick = <T,>(items: readonly T[], random: () => number): T =>
  items[Math.floor(random() * items.length)];

const matching = ({ positions, minStack, maxStack, mode }: PreflopFilters) =>
  QUERIES.filter(({ position, stack, situation }) =>
    positions.includes(position) && stack >= minStack && stack <= maxStack &&
    (mode === "all" || (mode === "open") === (situation.type === "open")));

/** Czy przy takich filtrach da się wylosować jakąkolwiek sytuację. */
export const hasSpots = (filters: PreflopFilters): boolean => matching(filters).length > 0;

export function randomSpot(
  filters: PreflopFilters,
  random: () => number = Math.random,
): PreflopSpot | null {
  let queries = matching(filters);
  if (!queries.length) return null;
  // Losujemy cechy po kolei; inaczej dominowałyby sytuacje, których jest najwięcej.
  const features: ((query: RangeQuery) => unknown)[] = [
    ({ situation }) => situation.type,
    ({ position }) => position,
    ({ stack }) => stack,
    ({ players }) => players,
  ];
  for (const feature of features) {
    const chosen = pick([...new Set(queries.map(feature))], random);
    queries = queries.filter((query) => feature(query) === chosen);
  }
  const query = pick(queries, random);
  return { ...query, cards: pick(handCombos(pickHand(getRange(query)!, random)), random) };
}

/** Foldy sąsiadujące w siatce z rękami granymi. */
function bordering(range: RangeResult): string[] {
  const plays = (row: number, col: number) =>
    HAND_GRID[row]?.[col] !== undefined && range.actions[HAND_GRID[row][col]] !== "fold";
  return HAND_GRID.flatMap((hands, row) => hands.filter((hand, col) =>
    range.actions[hand] === "fold" &&
    (plays(row - 1, col) || plays(row + 1, col) || plays(row, col - 1) || plays(row, col + 1))));
}

/** Częściej losuje ręce blisko granicy zakresu, bo tam najtrudniej o decyzję. */
function pickHand(range: RangeResult, random: () => number): string {
  const roll = random();
  const pool = roll < 0.15 ? ALL_HANDS : roll < 0.55 ? playedHands(range) : bordering(range);
  return pick(pool.length ? pool : ALL_HANDS, random);
}

export interface Factor {
  title: string;
  text: string;
  source?: Source;
}

export interface Verdict {
  action: Action;
  actionLabel: string;
  /** Drugie zagranie o praktycznie tym samym EV. */
  acceptable: Action[];
  range: RangeResult;
  factors: Factor[];
  summary: string;
}

const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${num(Math.abs(value), 2)} BB`;

/** Ile wpłacił już gracz na danej pozycji (ciemne). */
const blindOf = (position: Position) => (position === "BB" ? 1 : position === "SB" ? 0.5 : 0);

/** Equity potrzebne do sprawdzenia all-inu, gdy nikt więcej nie wejdzie do puli. */
export function requiredVsAllin({ position, stack, situation }: RangeQuery): number {
  if (situation.type !== "vsAllin") throw new Error("Sytuacja bez all-inu.");
  const toCall = stack - blindOf(position);
  const callers = (situation.callers ?? 0) * stack;
  const pot = stack + callers + 1.5 - blindOf(situation.raiser);
  return toCall / (pot + toCall);
}

export function explainSpot(spot: PreflopSpot): Verdict {
  const { players, position, stack, situation } = spot;
  const range = getRange(spot);
  if (!range) throw new Error("Brak danych dla tej sytuacji.");
  const hand = handFromCards(...spot.cards);
  const action = range.actions[hand];
  const actionLabel = actionName(action, situation);
  const source = range.file.source;
  const ev = range.ev?.[hand] ?? null;
  const other = range.available.find((item) => item !== action);
  const close = ev !== null && range.available.length === 2 && Math.abs(ev) < CLOSE_EV && other !== undefined;
  const played = pct(range.playedPercent);
  const played2 = `${played} rąk (${playedHands(range).reduce((sum, item) => sum + comboCount(item), 0)} z 1326 kombinacji)`;
  const behind = playersBehind(players, position);
  const factors: Factor[] = [];

  factors.push({
    title: "Zakres",
    text: `${range.file.title}, ${position} przy ${stack} BB${
      situation.type === "open" ? "" : ` przeciw ${situation.raiser}`
    }: gramy ${played2}. ${hand} ${action === "fold" ? "nie należy do tego zakresu" : `należy do grupy „${actionLabel}”`}.`,
    source,
  });

  if (ev !== null) {
    const name = actionName(range.available.find((item) => item !== "fold") ?? "allin", situation);
    factors.push({
      title: "EV",
      text: `${name} z ${hand} daje średnio ${signed(ev)} względem foldu. ${
        close ? "To różnica w granicach błędu obliczenia, więc oba zagrania są tu równie dobre."
        : ev > 0 ? "Wartość dodatnia oznacza, że warto zagrać."
        : "Wartość ujemna oznacza, że fold traci mniej."
      }`,
      source,
    });
  }

  if (situation.type === "open") {
    factors.push({
      title: "Pozycja",
      text: `Po Tobie ${plural(behind, "decyduje", "decydują", "decyduje")} jeszcze ${behind} ${plural(behind, "gracz", "gracze", "graczy")}. ${comparePositions(spot)}`,
      source,
    });
    const callFactor = describeCallers(spot, hand, source);
    if (callFactor) factors.push(callFactor);
  } else {
    const rival = raiserRange(spot);
    const key = situation.type === "vsAllin" ? "allin" : "raise";
    if (rival) {
      const hands = ALL_HANDS.filter((item) => rival.actions[item] === key);
      const equity = equityVsRange(hand, hands);
      if (situation.type === "vsAllin" && equity !== null && !situation.callers) {
        factors.push({
          title: "Equity i pot odds",
          text: `${situation.raiser} gra all-in z ${pct(rival.percent.allin)} rąk. Przeciw temu zakresowi ${hand} ma ${pct(equity * 100)} equity, a cena calla wymaga ${pct(requiredVsAllin(spot) * 100)}.${
            behind > 0 ? ` Za Tobą ${plural(behind, "jest", "są", "jest")} jeszcze ${behind} ${plural(behind, "gracz", "gracze", "graczy")}, więc w praktyce potrzeba trochę więcej.` : ""
          }`,
          source: SOURCES.equity,
        });
      } else {
        factors.push({ title: "Zakres rywala", text: `${situation.raiser} gra tu ${pct(rival.percent[key])} rąk.`, source: rival.file.source });
      }
    }
    if (blindOf(position) > 0) {
      factors.push({
        title: "Ciemna w puli",
        text: `Masz już w puli ${num(blindOf(position))} BB, więc dopłacasz mniej niż gracz bez ciemnej.`,
        source: SOURCES.math,
      });
    }
  }

  const summary = close
    ? `${hand} leży na samej granicy zakresu (${signed(ev!)}). Zaliczamy obie odpowiedzi.`
    : action === "fold"
      ? `${hand} nie mieści się w ${played} rąk granych w tej sytuacji, więc fold.`
      : `${hand} mieści się w ${played} rąk granych w tej sytuacji: ${actionLabel.toLowerCase()}.`;

  return { action, actionLabel, acceptable: close ? [other] : [], range, factors, summary };
}

/** Porównanie z najwcześniejszą i najpóźniejszą pozycją, wprost z danych. */
function comparePositions({ players, stack, position }: RangeQuery): string {
  const seats = POSITIONS[players].slice(0, -1);
  const parts = [seats[0], seats[seats.length - 1]]
    .filter((seat, index, list) => seat !== position && list.indexOf(seat) === index)
    .flatMap((seat) => {
      const range = getRange({ players, position: seat, stack, situation: { type: "open" } });
      return range ? [`z ${seat} ${pct(range.playedPercent)}`] : [];
    });
  return parts.length ? `Dla porównania przy tym samym stole i stacku: ${parts.join(", ")} rąk.` : "";
}

/** Szansa, że wszyscy spasują, i equity po callu. Tylko dla all-inów z kompletem danych. */
function describeCallers({ players, position, stack }: RangeQuery, hand: string, source: Source): Factor | null {
  let allFold = 1;
  let equitySum = 0;
  let weight = 0;
  const seats = POSITIONS[players].slice(POSITIONS[players].indexOf(position) + 1);
  for (const seat of seats) {
    const reply = getRange({ players, position: seat, stack, situation: { type: "vsAllin", raiser: position } });
    if (!reply) return null;
    const share = reply.playedPercent / 100;
    const equity = equityVsRange(hand, playedHands(reply));
    if (equity !== null) {
      equitySum += share * equity;
      weight += share;
    }
    allFold *= 1 - share;
  }
  return {
    title: "Co zrobią rywale",
    text: `Przy zakresach z tego samego obliczenia wszyscy pasują w ok. ${pct(allFold * 100, 0)} przypadków i zgarniasz ciemne.${
      weight ? ` Gdy ktoś sprawdzi, ${hand} ma średnio ok. ${pct((equitySum / weight) * 100, 0)} equity.` : ""
    }`,
    source,
  };
}

export interface SeatView {
  position: Position;
  /** Stack po wpłaceniu zakładu. */
  stack: number;
  bet: number;
  status: "hero" | "raised" | "called" | "folded" | "waiting";
}

/** Do ilu BB podbił rywal. Null, gdy dane tego nie podają. */
export function raiseSize(query: RangeQuery): number | null {
  if (query.situation.type === "open") return null;
  if (query.situation.type === "vsAllin") return query.stack;
  return getRange(query)?.raiseTo ?? raiserRange(query)?.raiseTo ?? null;
}

/** Stan stołu w chwili naszej decyzji. */
export function tableView(query: RangeQuery): { seats: SeatView[]; pot: number } {
  const { players, position, stack, situation } = query;
  const order = POSITIONS[players];
  const heroIndex = order.indexOf(position);
  const raiserIndex = situation.type === "open" ? -1 : order.indexOf(situation.raiser);
  const callers = situation.type === "open" ? 0 : situation.callers ?? 0;
  const raise = raiseSize(query) ?? 0;

  const seats = order.map((seat, index): SeatView => {
    let status: SeatView["status"] = index === heroIndex ? "hero" : index > heroIndex ? "waiting" : "folded";
    let bet = blindOf(seat);
    if (index === raiserIndex) {
      status = "raised";
      bet = Math.max(raise, bet);
    } else if (raiserIndex >= 0 && index > raiserIndex && index <= raiserIndex + callers) {
      status = "called";
      bet = Math.max(raise, bet);
    }
    return { position: seat, stack: stack - bet, bet, status };
  });
  return { seats, pot: seats.reduce((sum, seat) => sum + seat.bet, 0) };
}
