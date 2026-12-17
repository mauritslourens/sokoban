export interface Solution {
  pushes: number;
  moves: number;
  // Alle zetten als richting: 0 omhoog, 1 omlaag, 2 links, 3 rechts (alleen als daarom gevraagd is)
  path?: number[];
}

interface Parsed {
  wall: Set<number>;
  goals: Set<number>;
  player: number;
  boxes: number[];
  dirs: number[];
}

// '#' muur, '.' doel, '@' speler, '+' speler op doel, '$' doos, '*' doos op doel
function parse(map: string[]): Parsed | null {
  const W = map[0].length;
  const wall = new Set<number>();
  const goals = new Set<number>();
  let player = -1;
  const boxes: number[] = [];
  map.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const cell = y * W + x;
      if (ch === "#") wall.add(cell);
      if (ch === "." || ch === "+" || ch === "*") goals.add(cell);
      if (ch === "@" || ch === "+") player = cell;
      if (ch === "$" || ch === "*") boxes.push(cell);
    }),
  );
  if (goals.size !== boxes.length) return null;
  return { wall, goals, player, boxes, dirs: [-W, W, -1, 1] };
}

// Afstanden vanaf `from` binnen het bereik van de speler; `lowest` is de kleinste bereikbare cel
function reach({ wall, dirs }: Parsed, from: number, boxes: number[]) {
  const dist = new Map<number, number>([[from, 0]]);
  const queue = [from];
  let lowest = from;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const d of dirs) {
      const n = c + d;
      if (wall.has(n) || boxes.includes(n) || dist.has(n)) continue;
      dist.set(n, dist.get(c)! + 1);
      if (n < lowest) lowest = n;
      queue.push(n);
    }
  }
  return { dist, lowest };
}

const stateKey = (lowest: number, boxes: number[]) => `${lowest}|${[...boxes].sort((a, b) => a - b).join(",")}`;

interface Node {
  player: number;
  boxes: number[];
  pushes: number;
  moves: number;
  parent: Node | null;
  stand: number; // vakje waar de speler stond voor de duw die tot deze toestand leidde
  dir: number; // richting van die duw
}

// Kortste looproute van `from` naar `to` (zonder dozen te verplaatsen), als richtingen
function walkPath(p: Parsed, from: number, boxes: number[], to: number): number[] {
  const prev = new Map<number, number>([[from, -1]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !prev.has(to); i++) {
    const c = queue[i];
    p.dirs.forEach((d, di) => {
      const n = c + d;
      if (p.wall.has(n) || boxes.includes(n) || prev.has(n)) return;
      prev.set(n, di);
      queue.push(n);
    });
  }
  const steps: number[] = [];
  for (let c = to; c !== from; ) {
    const di = prev.get(c)!;
    steps.push(di);
    c -= p.dirs[di];
  }
  return steps.reverse();
}

function buildPath(p: Parsed, last: Node): number[] {
  const chain: Node[] = [];
  for (let n: Node | null = last; n; n = n.parent) chain.push(n);
  chain.reverse();
  const path: number[] = [];
  for (let i = 1; i < chain.length; i++) {
    const node = chain[i];
    const before = chain[i - 1];
    path.push(...walkPath(p, before.player, before.boxes, node.stand), node.dir);
  }
  return path;
}

// Zoekt een oplossing op basis van duwen (BFS) en geeft het aantal duwen en
// zetten ervan terug. Dit is een maat voor de moeilijkheid, geen exacte
// minimale zettenlijst. Geeft null als er geen oplossing is of de zoekruimte
// groter is dan `cap` toestanden.
export function solve(map: string[], cap: number, withPath = false): Solution | null {
  const p = parse(map);
  if (!p) return null;
  const { wall, goals, dirs } = p;

  const queue: Node[] = [{ player: p.player, boxes: p.boxes, pushes: 0, moves: 0, parent: null, stand: -1, dir: -1 }];
  const seen = new Set<string>([stateKey(reach(p, p.player, p.boxes).lowest, p.boxes)]);

  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (node.boxes.every((b) => goals.has(b))) {
      return { pushes: node.pushes, moves: node.moves, ...(withPath ? { path: buildPath(p, node) } : {}) };
    }
    const { dist } = reach(p, node.player, node.boxes);
    for (let bi = 0; bi < node.boxes.length; bi++) {
      const box = node.boxes[bi];
      for (let di = 0; di < 4; di++) {
        const d = dirs[di];
        const standAt = box - d;
        const target = box + d;
        if (!dist.has(standAt) || wall.has(target) || node.boxes.includes(target)) continue;
        const boxes = node.boxes.slice();
        boxes[bi] = target;
        const key = stateKey(reach(p, box, boxes).lowest, boxes);
        if (seen.has(key)) continue;
        seen.add(key);
        if (seen.size > cap) return null;
        queue.push({
          player: box,
          boxes,
          pushes: node.pushes + 1,
          moves: node.moves + dist.get(standAt)! + 1,
          parent: node,
          stand: standAt,
          dir: di,
        });
      }
    }
  }
  return null;
}

// Snellere variant voor levels met veel dozen: gewogen A* met een schatting van
// de afstand van elke doos tot een doel en het afkappen van doodlopende vakjes.
// De gevonden oplossing hoeft niet de kortste te zijn.
export function solveFast(map: string[], cap: number, weight = 2, withPath = false): Solution | null {
  const p = parse(map);
  if (!p) return null;
  const { wall, goals, dirs } = p;

  // Aantal duwen dat een doos op elk vakje minimaal nodig heeft om een doel te halen
  const pushDist = new Map<number, number>();
  const queue: number[] = [];
  for (const g of goals) {
    pushDist.set(g, 0);
    queue.push(g);
  }
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    for (const d of dirs) {
      const c = t - d;
      if (wall.has(c) || wall.has(c - d) || pushDist.has(c)) continue;
      pushDist.set(c, pushDist.get(t)! + 1);
      queue.push(c);
    }
  }
  const estimate = (boxes: number[]) => {
    let sum = 0;
    for (const b of boxes) {
      const d = pushDist.get(b);
      if (d === undefined) return Infinity;
      sum += d;
    }
    return sum;
  };

  interface HeapNode extends Node {
    h: number;
    f: number;
  }
  const heap: HeapNode[] = [];
  const less = (a: HeapNode, b: HeapNode) => a.f < b.f || (a.f === b.f && a.h < b.h);
  const push = (n: HeapNode) => {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!less(heap[i], heap[parent])) break;
      [heap[i], heap[parent]] = [heap[parent], heap[i]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };

  const h0 = estimate(p.boxes);
  if (h0 === Infinity) return null;
  push({ player: p.player, boxes: p.boxes, pushes: 0, moves: 0, parent: null, stand: -1, dir: -1, h: h0, f: weight * h0 });
  const best = new Map<string, number>([[stateKey(reach(p, p.player, p.boxes).lowest, p.boxes), 0]]);

  while (heap.length) {
    const node = pop();
    if (node.h === 0) {
      return { pushes: node.pushes, moves: node.moves, ...(withPath ? { path: buildPath(p, node) } : {}) };
    }
    const { dist } = reach(p, node.player, node.boxes);
    for (let bi = 0; bi < node.boxes.length; bi++) {
      const box = node.boxes[bi];
      for (let di = 0; di < 4; di++) {
        const d = dirs[di];
        const standAt = box - d;
        const target = box + d;
        if (!dist.has(standAt) || wall.has(target) || node.boxes.includes(target)) continue;
        const boxes = node.boxes.slice();
        boxes[bi] = target;
        const h = estimate(boxes);
        if (h === Infinity) continue;
        const pushes = node.pushes + 1;
        const key = stateKey(reach(p, box, boxes).lowest, boxes);
        const known = best.get(key);
        if (known !== undefined && known <= pushes) continue;
        best.set(key, pushes);
        if (best.size > cap) return null;
        push({
          player: box,
          boxes,
          pushes,
          moves: node.moves + dist.get(standAt)! + 1,
          parent: node,
          stand: standAt,
          dir: di,
          h,
          f: pushes + weight * h,
        });
      }
    }
  }
  return null;
}
