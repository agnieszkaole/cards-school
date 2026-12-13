/**
 * Oblicza równowagę gry „all-in albo fold” i zapisuje data/ranges/nash-push-fold.json.
 * Uruchom: npm run nash:generate (kilka minut, korzysta z wszystkich rdzeni).
 *
 * MODEL
 * - Wszyscy mają równe stacki S (w BB, razem z ciemną). Ciemne 0,5 / 1, bez ante i bez rake'u.
 * - Gracze przed pchającym spasowali. Pchający gra all-in albo fold.
 * - Każdy kolejny gracz sprawdza albo pasuje. Po pierwszym callu następni też mogą sprawdzić,
 *   ale do puli wchodzą najwyżej trzy osoby.
 * - EV liczymy w BB względem foldu. Blokery między rękami w rozdaniu uwzględniamy parami.
 *
 * METODA
 * - Equity 169×169 i udziały w puli 169×169×169 z symulacji Monte Carlo.
 * - Równowaga metodą fictitious play: każdy gracz odpowiada najlepiej na średnią strategię reszty.
 * - Na końcu liczymy, ile BB dałoby każdemu odejście od wyniku (exploitability).
 */
import { fork } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { ALL_HANDS, comboCount, handCombos } from "../lib/cards";
import { evaluateMasks } from "../lib/evaluator";

const STACKS = [5, 8, 10, 12, 15];
const MAX_BEHIND = 8;
const PAIR_SIMS = 60_000;
const TRIPLE_SIMS = 2_000;
const ROUNDS = 250;
const PRUNE = 1e-3;
const N = ALL_HANDS.length;
/** Wyniki pośrednie. Po zmianie modelu (nie samych liczb powyżej) usuń ten folder. */
const CACHE = `node_modules/.cache/nash-${PAIR_SIMS}-${TRIPLE_SIMS}-${ROUNDS}`;
/** Kolejność od UTG do BB przy stole 9-osobowym. */
const SEATS = ["UTG", "UTG+1", "UTG+2", "LJ", "HJ", "CO", "BTN", "SB", "BB"];

const combos = ALL_HANDS.map(handCombos);
const sizes = ALL_HANDS.map(comboCount);

// ───────────── część równoległa: symulacje ─────────────

const CARDS = combos.map((list) => Uint8Array.from(list.flat()));
const used = new Uint32Array(52);
let stamp = 0;
let seed = 1;
/** Xorshift: liczba całkowita z przedziału [0, limit). */
function draw(limit: number): number {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return ((seed >>> 0) * limit / 4294967296) | 0;
}
const suits = new Int32Array(12);
const board = new Int32Array(4);
const values = new Int32Array(3);

/** Udziały w puli dla konkretnych rąk 2 lub 3 graczy. */
function simulate(hands: number[], sims: number): number[] {
  const players = hands.length;
  const shares = hands.map(() => 0);
  if (impossible(hands)) return shares;
  for (let sim = 0; sim < sims; ) {
    stamp++;
    suits.fill(0);
    let conflict = false;
    for (let p = 0; p < players; p++) {
      const cards = CARDS[hands[p]];
      const at = draw(cards.length >> 1) << 1;
      const first = cards[at];
      const second = cards[at + 1];
      if (used[first] === stamp || used[second] === stamp) {
        conflict = true;
        break;
      }
      used[first] = used[second] = stamp;
      suits[p * 4 + (first & 3)] |= 1 << (first >> 2);
      suits[p * 4 + (second & 3)] |= 1 << (second >> 2);
    }
    if (conflict) continue;
    board[0] = board[1] = board[2] = board[3] = 0;
    for (let left = 5; left > 0; ) {
      const card = draw(52);
      if (used[card] === stamp) continue;
      used[card] = stamp;
      board[card & 3] |= 1 << (card >> 2);
      left--;
    }
    let best = -1;
    let winners = 0;
    for (let p = 0; p < players; p++) {
      const q = p * 4;
      const value = evaluateMasks(
        board[0] | suits[q], board[1] | suits[q + 1], board[2] | suits[q + 2], board[3] | suits[q + 3],
      );
      values[p] = value;
      if (value > best) {
        best = value;
        winners = 1;
      } else if (value === best) winners++;
    }
    for (let p = 0; p < players; p++) if (values[p] === best) shares[p] += 1 / winners;
    sim++;
  }
  return shares.map((share) => share / sims);
}

/** Np. AA, AA i AK: w talii nie ma tylu asów. */
function impossible(hands: number[]): boolean {
  const need: Record<string, number> = {};
  for (const hand of hands) for (const rank of ALL_HANDS[hand].slice(0, 2)) need[rank] = (need[rank] ?? 0) + 1;
  return Object.values(need).some((count) => count > 4);
}

const index3 = (i: number, j: number, k: number) => (i * N + j) * N + k;

function worker(part: number, parts: number) {
  seed = Math.imul(part + 1, 0x9e3779b1) | 1;
  const pairs: number[] = [];
  const triples: number[] = [];
  let counter = 0;
  for (let i = 0; i < N; i++) {
    for (let j = i; j < N; j++) {
      if (counter++ % parts === part) pairs.push(...simulate([i, j], PAIR_SIMS));
      for (let k = j; k < N; k++) {
        if (counter++ % parts === part) triples.push(...simulate([i, j, k], TRIPLE_SIMS));
      }
    }
  }
  writeFileSync(`${CACHE}/part-${part}.bin`, Buffer.from(Float32Array.from([pairs.length, ...pairs, ...triples]).buffer));
}

const PARTS = Math.max(1, availableParallelism() - 2);
/** Uruchamia ten skrypt w wielu procesach naraz. */
const inParallel = (mode: string) =>
  Promise.all(Array.from({ length: PARTS }, (_, part) => new Promise<void>((resolve, reject) => {
    fork(fileURLToPath(import.meta.url), [mode, String(part)]).on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`Część ${part} zakończona kodem ${code}`)));
  })));

async function simulateAll() {
  if (existsSync(`${CACHE}/done-${PARTS}`)) return;
  mkdirSync(CACHE, { recursive: true });
  await inParallel("simulate");
  writeFileSync(`${CACHE}/done-${PARTS}`, "");
}

function loadTables() {
  const parts = PARTS;
  const eq = new Float64Array(N * N);
  const share3 = new Float32Array(N * N * N);
  const files = Array.from({ length: parts }, (_, part) => {
    const raw = readFileSync(`${CACHE}/part-${part}.bin`);
    const data = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    return { data, pair: 1, triple: 1 + data[0] };
  });
  let counter = 0;
  for (let i = 0; i < N; i++) {
    for (let j = i; j < N; j++) {
      const pairFile = files[counter++ % parts];
      eq[i * N + j] = pairFile.data[pairFile.pair++];
      eq[j * N + i] = pairFile.data[pairFile.pair++];
      for (let k = j; k < N; k++) {
        const file = files[counter++ % parts];
        const [a, b, c] = [file.data[file.triple++], file.data[file.triple++], file.data[file.triple++]];
        share3[index3(i, j, k)] = share3[index3(i, k, j)] = a;
        share3[index3(j, i, k)] = share3[index3(j, k, i)] = b;
        share3[index3(k, i, j)] = share3[index3(k, j, i)] = c;
      }
    }
  }
  for (let i = 0; i < N; i++) eq[i * N + i] = 0.5;
  return { eq, share3 };
}

// ───────────── równowaga ─────────────

/** Ile par (ręka i, ręka j) nie ma wspólnych kart, w przeliczeniu na jedną kombinację i. */
const weight = new Float64Array(N * N);
for (let i = 0; i < N; i++) {
  const [a, b] = combos[i][0];
  for (let j = 0; j < N; j++) {
    weight[i * N + j] = combos[j].filter(([c, d]) => c !== a && c !== b && d !== a && d !== b).length;
  }
}
const LIVE = 1225;

interface Solution {
  push: Float64Array;
  pushEv: Float64Array;
  call: Float64Array[];
  callEv: Float64Array[];
  exploit: number;
}

const inverse = Float64Array.from(sizes, (size) => 1 / size);

/**
 * Dla każdej pary rąk (h, x): szansa, że trzeci gracz o strategii `third` wejdzie do puli (chance),
 * oraz ta szansa pomnożona przez udział ręki h w puli na trzech (won).
 */
function thirdPlayer(third: Float64Array, list: Int32Array, share3: Float32Array, chance: Float64Array, won: Float64Array) {
  const count = list.length;
  for (let h = 0; h < N; h++) {
    for (let x = 0; x < N; x++) {
      const row = h * N + x;
      let sum = 0;
      let part = 0;
      for (let k = 0; k < count; k++) {
        const y = list[k];
        const p = weight[h * N + y] * weight[x * N + y] * inverse[y] * third[y];
        sum += p;
        part += p * share3[row * N + y];
      }
      chance[row] = sum / LIVE;
      won[row] = part / LIVE;
    }
  }
}

/** EV drugiego sprawdzającego: suma po rękach pchającego i pierwszego sprawdzającego. */
function secondCallerEv(
  push: Float64Array, pushList: Int32Array, call: Float64Array, callList: Int32Array,
  share3: Float32Array, pot: number, cost: number, result: Float64Array,
) {
  for (let h = 0; h < N; h++) {
    let total = 0;
    let part = 0;
    for (let i = 0; i < pushList.length; i++) {
      const p = pushList[i];
      const first = weight[h * N + p] * push[p];
      if (first === 0) continue;
      const row = (h * N + p) * N;
      for (let k = 0; k < callList.length; k++) {
        const x = callList[k];
        const reach = first * weight[h * N + x] * weight[p * N + x] * inverse[x] * call[x];
        total += reach;
        part += reach * share3[row + x];
      }
    }
    result[h] = total ? (part / total) * pot - cost : 0;
  }
}

function solve(S: number, behind: number, eq: Float64Array, share3: Float32Array): Solution {
  const blinds = Array.from({ length: behind }, (_, j) => (j === behind - 1 ? 1 : j === behind - 2 ? 0.5 : 0));
  const pusherPost = behind === 1 ? 0.5 : 0;
  const allPosts = 1.5;
  const push = new Float64Array(N).fill(0.3);
  const call = blinds.map(() => new Float64Array(N).fill(0.1));
  /** over[a][b]: b sprawdza po callu gracza a. */
  const over = blinds.map((_, a) => blinds.map((_, b) => (b > a ? new Float64Array(N).fill(0.03) : null)));

  const active = (strategy: Float64Array) => {
    const list: number[] = [];
    for (let h = 0; h < N; h++) if (strategy[h] > PRUNE) list.push(h);
    return Int32Array.from(list);
  };
  const matrix = () => blinds.map((_, a) => blinds.map((_, b) => (b > a ? new Float64Array(N * N) : null)));
  const chance = matrix();
  const won = matrix();
  /** Szansa, że gracz o danej strategii zagra, gdy my mamy rękę h. */
  const frequency = (strategy: Float64Array) => {
    const result = new Float64Array(N);
    const list = active(strategy);
    for (let h = 0; h < N; h++) {
      let sum = 0;
      for (const x of list) sum += weight[h * N + x] * strategy[x];
      result[h] = sum / LIVE;
    }
    return result;
  };

  function evaluate() {
    const callFreq = call.map(frequency);
    const callList = call.map(active);
    const pushList = active(push);
    over.forEach((row, a) => row.forEach((strategy, b) => {
      if (strategy) thirdPlayer(strategy, active(strategy), share3, chance[a][b]!, won[a][b]!);
    }));

    /** EV puli, w której gracz a sprawdził, a każdy po nim może jeszcze dołączyć. `post` = nasza ciemna. */
    const potEv = (h: number, rival: number, a: number, post: number) => {
      const at = h * N + rival;
      let alone = 1;
      let ev = 0;
      for (let b = a + 1; b < behind; b++) {
        const dead = allPosts - pusherPost - blinds[a] - blinds[b];
        const joins = chance[a][b]![at];
        ev += alone * (won[a][b]![at] * (3 * S + dead) - joins * (S - post));
        alone *= 1 - joins;
      }
      const dead = allPosts - pusherPost - blinds[a];
      return ev + alone * (eq[at] * (2 * S + dead) - S + post);
    };

    // Pchający.
    const pushEv = new Float64Array(N);
    for (let h = 0; h < N; h++) {
      let reach = 1;
      let ev = 0;
      for (let a = 0; a < behind; a++) {
        for (const x of callList[a]) {
          const pa = (weight[h * N + x] * call[a][x]) / LIVE;
          if (pa > 0) ev += reach * pa * potEv(h, x, a, pusherPost);
        }
        reach *= 1 - callFreq[a][h];
      }
      pushEv[h] = ev + reach * allPosts;
    }

    // Pierwszy sprawdzający.
    const callEv = call.map((_, a) => {
      const result = new Float64Array(N);
      for (let h = 0; h < N; h++) {
        let total = 0;
        let ev = 0;
        for (const p of pushList) {
          let reach = weight[h * N + p] * push[p];
          for (let m = 0; m < a; m++) reach *= 1 - callFreq[m][p];
          if (reach === 0) continue;
          total += reach;
          ev += reach * potEv(h, p, a, blinds[a]);
        }
        result[h] = total ? ev / total : 0;
      }
      return result;
    });

    // Drugi sprawdzający.
    const overEv = over.map((row, a) => row.map((strategy, b) => {
      if (!strategy) return null;
      const result = new Float64Array(N);
      const dead = allPosts - pusherPost - blinds[a] - blinds[b];
      secondCallerEv(push, pushList, call[a], callList[a], share3, 3 * S + dead, S - blinds[b], result);
      return result;
    }));
    return { pushEv, callEv, overEv };
  }

  const learn = (strategy: Float64Array, ev: Float64Array, rate: number) => {
    for (let h = 0; h < N; h++) strategy[h] += rate * ((ev[h] > 0 ? 1 : 0) - strategy[h]);
  };
  for (let round = 1; round <= ROUNDS; round++) {
    const rate = 2 / (round + 3);
    const { pushEv, callEv, overEv } = evaluate();
    learn(push, pushEv, rate);
    call.forEach((strategy, a) => learn(strategy, callEv[a], rate));
    over.forEach((row, a) => row.forEach((strategy, b) => strategy && learn(strategy, overEv[a][b]!, rate)));
  }

  const { pushEv, callEv } = evaluate();
  const gain = (strategy: Float64Array, ev: Float64Array) =>
    ev.reduce((sum, value, h) => sum + (sizes[h] / 1326) * (Math.max(0, value) - strategy[h] * value), 0);
  const exploit = Math.max(gain(push, pushEv), ...call.map((strategy, a) => gain(strategy, callEv[a])));
  return { push, pushEv, call, callEv, exploit };
}

// ───────────── zapis ─────────────

const percent = (ev: number[]) =>
  ev.reduce((sum, value, h) => sum + (value > 0 ? sizes[h] : 0), 0) / 13.26;

const JOBS = STACKS.flatMap((stack) => Array.from({ length: MAX_BEHIND }, (_, i) => ({ stack, behind: MAX_BEHIND - i })));

function solveJobs(part: number) {
  const { eq, share3 } = loadTables();
  // Najcięższe zadania (dużo graczy) rozchodzą się po różnych procesach.
  [...JOBS].sort((a, b) => b.behind - a.behind).forEach(({ stack, behind }, index) => {
    const target = `${CACHE}/solved-${stack}-${behind}.json`;
    if (index % PARTS !== part || existsSync(target)) return;
    const { pushEv, callEv, exploit } = solve(stack, behind, eq, share3);
    writeFileSync(
      target,
      JSON.stringify({ pushEv: [...pushEv], callEv: callEv.map((ev) => [...ev]), exploit }),
    );
  });
}

async function main() {
  console.time("symulacje");
  await simulateAll();
  console.timeEnd("symulacje");
  console.time("równowaga");
  await inParallel("solve");
  console.timeEnd("równowaga");

  // Equity ręka na rękę dla aplikacji (promile, pary i < j).
  const { eq } = loadTables();
  const flat: number[] = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) flat.push(Math.round(eq[i * N + j] * 1000));
  writeFileSync("lib/data/preflopEquity.json", JSON.stringify(flat));

  const spots: object[] = [];
  let worst = 0;
  const round2 = (ev: number[]) => ev.map((value) => Math.round(value * 100) / 100 || 0);
  /** Akcja wynika z dokładnego EV, nie z zaokrąglonego. */
  const handsOf = (ev: number[]) => ALL_HANDS.filter((_, h) => ev[h] > 0).join(" ");

  for (const stack of STACKS) {
    for (let behind = MAX_BEHIND; behind >= 1; behind--) {
      const result: { pushEv: number[]; callEv: number[][]; exploit: number } =
        JSON.parse(readFileSync(`${CACHE}/solved-${stack}-${behind}.json`, "utf8"));
      worst = Math.max(worst, result.exploit);
      const raiser = SEATS[SEATS.length - 1 - behind];
      spots.push({
        players: 9, position: raiser, stack, situation: { type: "open" },
        actions: { allin: handsOf(result.pushEv) }, ev: round2(result.pushEv),
      });
      result.callEv.forEach((ev, a) => {
        spots.push({
          players: 9, position: SEATS[SEATS.length - behind + a], stack,
          situation: { type: "vsAllin", raiser },
          actions: { call: handsOf(ev) }, ev: round2(ev),
        });
      });
      console.log(
        `${stack} BB, ${raiser}: all-in ${percent(result.pushEv).toFixed(1)}% | call ` +
        result.callEv.map((ev, a) => `${SEATS[SEATS.length - behind + a]} ${percent(ev).toFixed(1)}`).join(", ") +
        ` | exploit ${result.exploit.toFixed(4)} BB`,
      );
    }
  }

  mkdirSync("data/ranges", { recursive: true });
  const header = {
    id: "nash-push-fold",
    title: "All-in albo fold: obliczona równowaga Nasha",
    verified: true,
    source: {
      type: "math",
      author: "Obliczenie własne aplikacji",
      title: "Równowaga Nasha w grze all-in albo fold (scripts/generate-nash.mts)",
    },
    format: { game: "cash", ante: 0, rake: 0 },
    assumptions: [
      "Równe stacki, ciemne 0,5 i 1 BB, bez ante i bez rake'u.",
      "Dozwolone są tylko all-in i fold (a po all-inie call i fold).",
      "Wszyscy przed pchającym spasowali, a do puli wchodzą najwyżej trzy osoby.",
      `Największy zysk z odejścia od wyniku: ${worst.toFixed(3).replace(".", ",")} BB na rozdanie.`,
    ],
    /** Przy mniejszym stole liczy się tylko, ilu graczy jest za nami, więc wynik jest ten sam. */
    matchBySeatsBehind: true,
  };
  const body = spots.map((spot) => `    ${JSON.stringify(spot)}`).join(",\n");
  writeFileSync(
    "data/ranges/nash-push-fold.json",
    `${JSON.stringify(header, null, 2).slice(0, -2)},\n  "spots": [\n${body}\n  ]\n}\n`,
  );
  console.log(`Zapisano ${spots.length} sytuacji. Największa exploitability: ${worst.toFixed(4)} BB`);
}

const [mode, part] = process.argv.slice(2);
if (mode === "simulate") worker(Number(part), PARTS);
else if (mode === "solve") solveJobs(Number(part));
else await main();
