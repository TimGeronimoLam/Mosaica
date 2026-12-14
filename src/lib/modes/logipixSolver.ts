/**
 * Logic solver for Logipix.
 *
 * A puzzle is a set of numbered cells (the ends of the paths). The solver
 * lists, for every end, each route of exactly the right length that reaches
 * another end with the same number (and colour), never through a third end.
 * Then it propagates:
 *
 * - an end with a single route left fixes it, and nothing else may use its cells;
 * - cells shared by every route of an end belong to that end's path, so other
 *   ends' routes through them are dropped.
 *
 * When every end is left with exactly one route the puzzle is solved, and the
 * answer is unique (only routes that cannot be part of any answer are ever
 * dropped, and the pairing is part of the route).
 */

export interface LogipixEnd {
  cell: number;
  /** Path length in cells, including both ends. */
  len: number;
  color: number;
}

export interface LogipixSolveResult {
  solved: boolean;
  /** Per end: how many routes are still possible (Infinity if too many to list). */
  options: number[];
}

/** Routes listed per end before it counts as "wide open" and stops being enumerated. */
const ROUTE_CAP = 4000;

export function solveLogipix(w: number, h: number, ends: LogipixEnd[]): LogipixSolveResult {
  const size = w * h;
  const endAt = new Int32Array(size).fill(-1);
  ends.forEach((e, i) => (endAt[e.cell] = i));

  // Routes as cell lists, plus which two ends they join.
  const routes: number[][] = [];
  const routeEnds: [number, number][] = [];
  const overflow = new Uint8Array(ends.length);

  const dist = (a: number, b: number) => Math.abs((a % w) - (b % w)) + Math.abs(((a / w) | 0) - ((b / w) | 0));

  for (let i = 0; i < ends.length; i++) {
    const e = ends[i];
    if (e.len === 1) {
      routes.push([e.cell]);
      routeEnds.push([i, i]);
      continue;
    }
    // Partners: same number and colour, later in the list (each route is found once, from its first end).
    const targets: number[] = [];
    for (let j = i + 1; j < ends.length; j++) {
      const f = ends[j];
      if (f.len !== e.len || f.color !== e.color) continue;
      const d = dist(e.cell, f.cell);
      if (d <= e.len - 1 && (e.len - 1 - d) % 2 === 0) targets.push(j);
    }
    if (!targets.length) continue;
    const path = [e.cell];
    const onPath = new Uint8Array(size);
    onPath[e.cell] = 1;
    let found = 0;
    const walk = (cur: number, left: number): void => {
      if (found > ROUTE_CAP) return;
      if (left === 0) {
        const j = endAt[cur];
        if (j > i && targets.includes(j)) {
          routes.push(path.slice());
          routeEnds.push([i, j]);
          found++;
        }
        return;
      }
      // Some partner must still be reachable in exactly `left` steps.
      let reachable = false;
      for (const j of targets) {
        const d = dist(cur, ends[j].cell);
        if (d <= left && (left - d) % 2 === 0) {
          reachable = true;
          break;
        }
      }
      if (!reachable) return;
      const x = cur % w;
      const y = (cur / w) | 0;
      const step = (nxt: number) => {
        if (onPath[nxt]) return;
        // Only the last step may land on another end.
        if (endAt[nxt] >= 0 && left > 1) return;
        onPath[nxt] = 1;
        path.push(nxt);
        walk(nxt, left - 1);
        path.pop();
        onPath[nxt] = 0;
      };
      if (x > 0) step(cur - 1);
      if (x < w - 1) step(cur + 1);
      if (y > 0) step(cur - w);
      if (y < h - 1) step(cur + w);
    };
    walk(e.cell, e.len - 1);
    if (found > ROUTE_CAP) {
      // Too open to reason about: drop what was listed and leave the end unresolved.
      overflow[i] = 1;
      while (routeEnds.length && routeEnds[routeEnds.length - 1][0] === i) {
        routeEnds.pop();
        routes.pop();
      }
    }
  }

  // An end whose partner overflowed may have routes we did not list, so it cannot be judged either.
  // Mark every end that shares a number and colour with an overflowing end as open.
  for (let i = 0; i < ends.length; i++) {
    if (!overflow[i]) continue;
    for (let j = 0; j < ends.length; j++) {
      if (ends[j].len === ends[i].len && ends[j].color === ends[i].color && dist(ends[i].cell, ends[j].cell) <= ends[i].len - 1) overflow[j] = 1;
    }
  }

  const alive = new Uint8Array(routes.length).fill(1);
  const byEnd: number[][] = ends.map(() => []);
  const byCell: number[][] = Array.from({ length: size }, () => []);
  routes.forEach((r, k) => {
    const [a, b] = routeEnds[k];
    byEnd[a].push(k);
    if (b !== a) byEnd[b].push(k);
    for (const c of r) byCell[c].push(k);
  });
  const aliveCount = byEnd.map((list) => list.length);

  const kill = (k: number) => {
    if (!alive[k]) return false;
    alive[k] = 0;
    const [a, b] = routeEnds[k];
    aliveCount[a]--;
    if (b !== a) aliveCount[b]--;
    return true;
  };

  /** Drop every route through `cell` that does not belong to end `owner`. */
  const claim = (cell: number, owner: number): boolean => {
    let changed = false;
    for (const k of byCell[cell]) {
      if (!alive[k]) continue;
      const [a, b] = routeEnds[k];
      if (a !== owner && b !== owner && kill(k)) changed = true;
    }
    return changed;
  };

  const settled = new Uint8Array(ends.length);
  for (let guard = 0; guard < 1000; guard++) {
    let changed = false;
    for (let i = 0; i < ends.length; i++) {
      if (overflow[i] || settled[i]) continue;
      const live = byEnd[i].filter((k) => alive[k]);
      if (live.length === 0) continue;
      if (live.length === 1) {
        settled[i] = 1;
        const [a, b] = routeEnds[live[0]];
        settled[a] = settled[b] = 1;
        for (const c of routes[live[0]]) {
          // A fixed route owns its cells outright: drop every other route through them, the partner's included.
          for (const k of byCell[c]) if (k !== live[0] && alive[k] && kill(k)) changed = true;
        }
        changed = true;
        continue;
      }
      // Cells every remaining route of this end passes through.
      const count = new Map<number, number>();
      for (const k of live) for (const c of routes[k]) count.set(c, (count.get(c) ?? 0) + 1);
      for (const [c, n] of count) if (n === live.length && c !== ends[i].cell && claim(c, i)) changed = true;
    }
    if (!changed) break;
  }

  const options = ends.map((_, i) => (overflow[i] ? Infinity : aliveCount[i]));
  return { solved: options.every((n) => n === 1), options };
}
