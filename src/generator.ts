import type { Level, LevelConfig } from "./data/levels";
import { solve, solveFast } from "./solver";

type Rng = () => number;

const MAX_ATTEMPTS = 20000;
const GIVE_UP_MS = 8000;
const MAX_SCRAMBLE_STEPS = 2000;
const SOLVER_CAP = 60000;
const TIME_BUDGET_MS = 700;
const HARD_BUDGET_MS = 2000;
const FAST_SOLVER_BOXES = 4;
const MIN_SPACE_RATIO = 0.6;

// Bouwt een level achterwaarts op: dozen beginnen op de doelen en worden
// willekeurig teruggetrokken, dus het resultaat is altijd oplosbaar. De solver
// meet daarna hoe lang de oplossing is; alleen levels binnen het zettenbereik
// van de configuratie worden gebruikt, zodat de moeilijkheid per level oploopt.
export function generateLevel(cfg: LevelConfig, rng: Rng = Math.random): Level {
  const started = Date.now();
  let best: { map: string[]; distance: number } | null = null;
  let unverified: string[] | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const map = tryGenerate(cfg, rng);
    if (map) {
      unverified = map;
      const solution = cfg.boxes > FAST_SOLVER_BOXES ? solveFast(map, SOLVER_CAP) : solve(map, SOLVER_CAP);
      if (solution) {
        const distance =
          solution.moves < cfg.minMoves
            ? cfg.minMoves - solution.moves
            : Math.max(0, solution.moves - cfg.maxMoves);
        if (distance === 0) {
          best = { map, distance };
          break;
        }
        if (!best || distance < best.distance) best = { map, distance };
      }
    }
    const elapsed = Date.now() - started;
    if (best && elapsed > TIME_BUDGET_MS) break;
    if (unverified && elapsed > HARD_BUDGET_MS) break;
    if (elapsed > GIVE_UP_MS) break;
  }
  // Zonder bevestiging door de solver is een level nog steeds oplosbaar, want het is achterwaarts opgebouwd
  const map = best?.map ?? unverified;
  if (!map) throw new Error(`Kon geen level genereren voor level ${cfg.id}`);
  return { id: cfg.id, name: cfg.name, timeLimit: cfg.timeLimit, map };
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function tryGenerate(cfg: LevelConfig, rng: Rng): string[] | null {
  const { cols: W, rows: H } = cfg;
  const wall = new Array<boolean>(W * H).fill(false);
  const interior: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) wall[y * W + x] = true;
      else interior.push(y * W + x);
    }
  }

  const connected = (blocked: number[] = []) => {
    const free = wall.map((w, i) => (w || blocked.includes(i) ? -1 : i)).filter((i) => i >= 0);
    const seen = new Set<number>([free[0]]);
    const stack = [free[0]];
    while (stack.length) {
      const c = stack.pop()!;
      for (const d of [-W, W, -1, 1]) {
        const n = c + d;
        if (!wall[n] && !blocked.includes(n) && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    return seen.size === free.length;
  };

  let placed = 0;
  for (const cell of shuffle([...interior], rng)) {
    if (placed >= cfg.walls) break;
    wall[cell] = true;
    if (connected()) placed++;
    else wall[cell] = false;
  }

  const freeCells = interior.filter((c) => !wall[c]);
  if (freeCells.length < cfg.boxes + 1) return null;
  // Doelen zo kiezen dat de dozen de rest van het veld niet afsluiten, anders kan de speler ze niet verplaatsen
  const goals: number[] = [];
  for (const cell of shuffle([...freeCells], rng)) {
    if (goals.length >= cfg.boxes) break;
    if (connected([...goals, cell])) goals.push(cell);
  }
  if (goals.length < cfg.boxes) return null;
  const boxes = goals.slice();
  const nonBox = freeCells.filter((c) => !boxes.includes(c));
  let player = nonBox[Math.floor(rng() * nonBox.length)];

  const dirs = [-W, W, -1, 1];
  const reachableFrom = (start: number, boxList: number[]) => {
    const seen = new Set<number>([start]);
    const stack = [start];
    while (stack.length) {
      const c = stack.pop()!;
      for (const d of dirs) {
        const n = c + d;
        if (!wall[n] && !boxList.includes(n) && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    return seen;
  };

  // Elke stap trekt een doos terug: de speler staat op een bereikbaar vakje naast de doos, met vrije ruimte erachter
  let pulls = 0;
  for (let iteration = 0; iteration < MAX_SCRAMBLE_STEPS; iteration++) {
    if (pulls >= cfg.pulls && boxes.every((b) => !goals.includes(b))) break;
    const reachable = reachableFrom(player, boxes);
    // Alleen terugtrekkingen waarbij de speler daarna genoeg ruimte houdt, anders sluit hij zichzelf op
    const options: { i: number; d: number; space: number }[] = [];
    boxes.forEach((box, i) => {
      for (const d of dirs) {
        const stand = box - d;
        if (!reachable.has(stand) || wall[stand - d] || boxes.includes(stand - d)) continue;
        const after = boxes.slice();
        after[i] = stand;
        options.push({ i, d, space: reachableFrom(stand - d, after).size });
      }
    });
    if (!options.length) break;
    const roomy = options.filter((o) => o.space >= (freeCells.length - cfg.boxes) * MIN_SPACE_RATIO);
    let pool = roomy.length ? roomy : [options.reduce((a, b) => (b.space > a.space ? b : a))];
    // Dozen die nog op een doel staan krijgen voorrang, zodat er geen opgeloste dozen overblijven
    const fromGoal = pool.filter((o) => goals.includes(boxes[o.i]));
    if (fromGoal.length) pool = fromGoal;
    const { i, d } = pool[Math.floor(rng() * pool.length)];
    const stand = boxes[i] - d;
    boxes[i] = stand;
    player = stand - d;
    pulls++;
  }
  if (boxes.some((b) => goals.includes(b))) return null;

  const map: string[] = [];
  for (let y = 0; y < H; y++) {
    let row = "";
    for (let x = 0; x < W; x++) {
      const c = y * W + x;
      if (wall[c]) row += "#";
      else if (c === player) row += goals.includes(c) ? "+" : "@";
      else if (boxes.includes(c)) row += "$";
      else if (goals.includes(c)) row += ".";
      else row += " ";
    }
    map.push(row);
  }
  return map;
}
