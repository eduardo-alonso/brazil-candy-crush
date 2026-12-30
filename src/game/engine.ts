// Pure match-3 rules: no React, no timers. Every function returns new grids.

import type { Shape } from './boards';

export const KINDS = 5;
/** Colour bombs match no other candy. */
export const COLOR_KIND = KINDS;

/**
 * row/col: striped candy that clears a line. bomb: wrapped candy that clears 3x3.
 * color: colour bomb that clears every candy of one kind.
 */
export type Special = 'row' | 'col' | 'bomb' | 'color';
export type Piece = { id: number; kind: number; special: Special | null };
export type Pos = { row: number; col: number };
/** Holes of the board are always null. While a step plays, so are the cells it left empty. */
export type Grid = (Piece | null)[][];

/**
 * `start` is when it goes off, in ms after the step begins. `kind` is the candy that caused it, or
 * the one a colour bomb goes after. A colour bomb with a radius takes the whole board.
 */
export type Blast = Pos & { type: Special; radius: number; start: number; kind: number };
/** `delay` is when the candy breaks, in ms after the step begins. */
export type Cleared = Pos & {
  id: number;
  kind: number;
  special: Special | null;
  mergeTo: Pos | null;
  delay: number;
  /** Counts for the goal: it flies to the player instead of breaking. */
  collected?: boolean;
};
/** Two special candies swapped together: a giant candy winds up before the blast. */
export type Combo = Pos & { kind: number; special: Special };

/** One link of a chain reaction: what disappears, what appears, what explodes. */
export type Step = {
  grid: Grid;
  cleared: Cleared[];
  created: (Pos & { piece: Piece })[];
  blasts: Blast[];
  combo: Combo | null;
  /** When the last candy breaks, in ms. */
  duration: number;
};

type Group = { cells: Pos[]; special: Special | null };

/** A line blast breaks candies one after the other, moving away from its origin. */
const LINE_STEP_MS = 26;
const BOMB_STEP_MS = 45;
/** The light of a colour bomb crosses one cell in this time. */
const COLOR_STEP_MS = 38;
/** A wrapped candy swells for this long before it explodes. */
export const BOMB_FUSE_MS = 150;
/** How long the giant candy of a combo winds up. */
export const COMBO_WINDUP_MS = 420;
/** Between one candy and the next when several are hit at once. */
const HIT_STEP_MS = 110;

let nextId = 1;
const newPiece = (kind: number, special: Special | null = null): Piece => ({
  id: nextId++,
  kind,
  special,
});
const newSpecial = (kind: number, special: Special) =>
  newPiece(special === 'color' ? COLOR_KIND : kind, special);
/** Which way the stripes go does not matter. */
export const stripes = () => (Math.random() < 0.5 ? 'row' : 'col');
const randomKind = () => Math.floor(Math.random() * KINDS);
const key = (p: Pos) => p.row * 100 + p.col;
const same = (a: Pos, b: Pos) => a.row === b.row && a.col === b.col;

export const areNeighbors = (a: Pos, b: Pos) =>
  Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

export function createGrid(shape: Shape): Grid {
  for (;;) {
    const grid: Grid = [];
    for (let row = 0; row < shape.length; row++) {
      grid.push([]);
      for (let col = 0; col < shape[row].length; col++) {
        if (!shape[row][col]) {
          grid[row].push(null);
          continue;
        }
        let kind = randomKind();
        while (
          (col > 1 && grid[row][col - 1]?.kind === kind && grid[row][col - 2]?.kind === kind) ||
          (row > 1 && grid[row - 1][col]?.kind === kind && grid[row - 2][col]?.kind === kind)
        ) {
          kind = randomKind();
        }
        grid[row].push(newPiece(kind));
      }
    }
    if (findMove(grid)) return grid;
  }
}

export function swap(grid: Grid, a: Pos, b: Pos): Grid {
  const next = grid.map((line) => [...line]);
  next[a.row][a.col] = grid[b.row][b.col];
  next[b.row][b.col] = grid[a.row][a.col];
  return next;
}

/** Straight lines of 3+ equal candies. */
function findRuns(grid: Grid) {
  const runs: { cells: Pos[]; horizontal: boolean }[] = [];
  const [rows, cols] = [grid.length, grid[0].length];
  for (const horizontal of [true, false]) {
    const [lines, length] = horizontal ? [rows, cols] : [cols, rows];
    for (let line = 0; line < lines; line++) {
      const at = (i: number): Pos => (horizontal ? { row: line, col: i } : { row: i, col: line });
      let start = 0;
      for (let i = 1; i <= length; i++) {
        const first = grid[at(start).row][at(start).col];
        const current = i < length ? grid[at(i).row][at(i).col] : null;
        if (first && current && current.kind === first.kind) continue;
        if (first && first.special !== 'color' && i - start >= 3) {
          runs.push({ cells: Array.from({ length: i - start }, (_, n) => at(start + n)), horizontal });
        }
        start = i;
      }
    }
  }
  return runs;
}

/** Joins crossing runs, and decides which special candy each group earns. */
function findGroups(grid: Grid): Group[] {
  const pending = findRuns(grid);
  const groups: Group[] = [];
  while (pending.length > 0) {
    const members = [pending.pop()!];
    const cells = new Map(members[0].cells.map((cell) => [key(cell), cell]));
    for (let i = 0; i < pending.length; ) {
      if (pending[i].cells.some((cell) => cells.has(key(cell)))) {
        const [run] = pending.splice(i, 1);
        run.cells.forEach((cell) => cells.set(key(cell), cell));
        members.push(run);
        i = 0;
      } else {
        i++;
      }
    }
    const longest = members.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
    let special: Special | null = null;
    if (longest.cells.length >= 5) special = 'color';
    else if (members.length > 1) special = 'bomb';
    else if (longest.cells.length === 4) special = longest.horizontal ? 'col' : 'row';
    groups.push({ cells: [...cells.values()], special });
  }
  return groups;
}

function blastCells(grid: Grid, { type, row, col, radius, kind }: Blast): Pos[] {
  const cells: Pos[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const hit =
        type === 'row'
          ? Math.abs(r - row) <= radius
          : type === 'col'
            ? Math.abs(c - col) <= radius
            : type === 'color'
              ? radius > 0 || grid[r][c]?.kind === kind
              : Math.abs(r - row) <= radius && Math.abs(c - col) <= radius;
      if (hit) cells.push({ row: r, col: c });
    }
  }
  return cells;
}

/** How long a blast takes to travel from its origin to a cell. */
function travelMs(blast: Blast, cell: Pos): number {
  if (blast.type === 'row') return Math.abs(cell.col - blast.col) * LINE_STEP_MS;
  if (blast.type === 'col') return Math.abs(cell.row - blast.row) * LINE_STEP_MS;
  const distance = Math.max(Math.abs(cell.row - blast.row), Math.abs(cell.col - blast.col));
  return distance * (blast.type === 'color' ? COLOR_STEP_MS : BOMB_STEP_MS);
}

/** The candy a colour bomb goes after when nobody chose one. */
function commonestKind(grid: Grid): number {
  const counts = Array.from({ length: KINDS }, () => 0);
  grid.forEach((line) => line.forEach((piece) => piece && piece.kind < KINDS && counts[piece.kind]++));
  return counts.indexOf(Math.max(...counts));
}

/** Two special candies swapped together have a stronger, combined effect. */
function comboBlasts(a: Piece, b: Piece, at: Pos): { combo: Combo | null; blasts: Blast[] } {
  const bombs = [a, b].filter((piece) => piece.special === 'bomb').length;
  const { row, col } = at;
  // With a wrapped candy involved, the striped one gives the giant its look.
  const star = a.special === 'bomb' ? b : a;
  const common = { row, col, kind: star.kind, start: bombs > 0 ? COMBO_WINDUP_MS : 0 };
  if (bombs === 2) {
    return {
      combo: { row, col, kind: star.kind, special: 'bomb' },
      blasts: [{ ...common, type: 'bomb', radius: 2 }],
    };
  }
  const radius = bombs;
  return {
    combo: bombs === 1 ? { row, col, kind: star.kind, special: star.special! } : null,
    blasts: [
      { ...common, type: 'row', radius },
      { ...common, type: 'col', radius },
    ],
  };
}

/**
 * Resolves the matches currently on the grid, or returns null when it is stable.
 * `move` is the swap the player just made, absent for the chain reactions that follow.
 * `hits` breaks these candies without any match, one after the other.
 */
export function resolveStep(
  grid: Grid,
  move?: { from: Pos; to: Pos } | null,
  hits: Pos[] = [],
): Step | null {
  const groups = findGroups(grid);
  const cleared = new Map<number, Cleared>();
  const created: Step['created'] = [];
  const blasts: Blast[] = [];
  const triggered = new Set<number>();
  const queue: Blast[] = [];
  let combo: Combo | null = null;

  const clear = (pos: Pos, mergeTo: Pos | null, at = 0, by?: Blast) => {
    const piece = grid[pos.row][pos.col];
    if (!piece || cleared.has(piece.id)) return;
    const { id, kind } = piece;
    const explodes = piece.special !== null && !triggered.has(id);
    const delay = explodes && piece.special === 'bomb' ? at + BOMB_FUSE_MS : at;
    cleared.set(id, { ...pos, id, kind, special: piece.special, mergeTo, delay });
    if (piece.special && explodes) {
      triggered.add(piece.id);
      // A striped candy hit along its own line would add nothing, so it turns.
      let special = piece.special;
      if (by?.type === special && (special === 'row' || special === 'col')) {
        special = special === 'row' ? 'col' : 'row';
      }
      queue.push({
        ...pos,
        type: special,
        radius: special === 'bomb' ? 1 : 0,
        start: delay,
        kind: special === 'color' ? commonestKind(grid) : kind,
      });
    }
  };

  if (move) {
    const a = grid[move.from.row][move.from.col];
    const b = grid[move.to.row][move.to.col];
    if (a && b && (a.special === 'color' || b.special === 'color')) {
      const [at, other] = a.special === 'color' ? [move.from, b] : [move.to, a];
      const both = other.special === 'color';
      triggered.add(grid[at.row][at.col]!.id);
      if (both) triggered.add(other.id);
      clear(at, null);
      queue.push({ ...at, type: 'color', radius: both ? 1 : 0, start: 0, kind: other.kind });
    } else if (a?.special && b?.special) {
      triggered.add(a.id).add(b.id);
      const result = comboBlasts(a, b, move.to);
      combo = result.combo;
      queue.push(...result.blasts);
      clear(move.from, move.to);
      clear(move.to, null);
    }
  }

  hits.forEach((pos, i) => clear(pos, null, i * HIT_STEP_MS));

  for (const group of groups) {
    let target: Pos | null = null;
    if (group.special) {
      const moved = move && [move.to, move.from].find((p) => group.cells.some((c) => same(c, p)));
      target = moved ?? group.cells[Math.floor(group.cells.length / 2)];
      const kind = grid[target.row][target.col]!.kind;
      created.push({ ...target, piece: newSpecial(kind, group.special) });
    }
    group.cells.forEach((cell) => clear(cell, target));
  }

  while (queue.length > 0) {
    // Earliest first, so a candy reached by two blasts breaks with the one that gets there first.
    queue.sort((a, b) => a.start - b.start);
    const blast = queue.shift()!;
    blasts.push(blast);
    blastCells(grid, blast).forEach((cell) => clear(cell, null, blast.start + travelMs(blast, cell), blast));
  }

  if (cleared.size === 0) return null;

  const next = grid.map((line) => line.map((piece) => (piece && cleared.has(piece.id) ? null : piece)));
  created.forEach(({ row, col, piece }) => (next[row][col] = piece));
  return {
    grid: next,
    cleared: [...cleared.values()],
    created,
    blasts,
    combo,
    duration: Math.max(...[...cleared.values()].map(({ delay }) => delay)),
  };
}

/**
 * Lets candies fall into the gaps and refills from above. They fall past the holes of the board.
 * `entryRows` maps new ids to start rows.
 */
export function collapse(grid: Grid, shape: Shape): { grid: Grid; entryRows: Map<number, number> } {
  const next: Grid = grid.map((line) => line.map(() => null));
  const entryRows = new Map<number, number>();
  for (let col = 0; col < shape[0].length; col++) {
    const open = shape.flatMap((line, row) => (line[col] ? [row] : []));
    const pieces = open.flatMap((row) => grid[row][col] ?? []);
    const missing = open.length - pieces.length;
    open.forEach((row, i) => {
      if (i >= missing) {
        next[row][col] = pieces[i - missing];
        return;
      }
      const piece = newPiece(randomKind());
      next[row][col] = piece;
      entryRows.set(piece.id, open[0] - missing + i);
    });
  }
  return { grid: next, entryRows };
}

/** Where the plain candies are, in a random order. */
function plainCells(grid: Grid): Pos[] {
  const cells = grid.flatMap((line, row) =>
    line.flatMap((piece, col) => (piece && !piece.special ? [{ row, col }] : [])),
  );
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells;
}

/** Turns a plain candy, picked at random, into a striped one. Null when there is none left. */
export function addStripes(grid: Grid): { grid: Grid; at: Pos; piece: Piece } | null {
  const [at] = plainCells(grid);
  if (!at) return null;
  const piece: Piece = { ...grid[at.row][at.col]!, special: stripes() };
  const next = grid.map((line) => [...line]);
  next[at.row][at.col] = piece;
  return { grid: next, at, piece };
}

export type Planted = { grid: Grid; created: Step['created'] };

/** Puts a special candy in the place of the one there. */
export function plantAt(grid: Grid, at: Pos, special: Special): Planted {
  const piece = newSpecial(grid[at.row][at.col]!.kind, special);
  const next = grid.map((line) => [...line]);
  next[at.row][at.col] = piece;
  return { grid: next, created: [{ ...at, piece }] };
}

/** Special candies in random places, away from each other while there is room. */
export function plant(grid: Grid, specials: Special[]): Planted {
  const cells = plainCells(grid);
  const created: Step['created'] = [];
  let next = grid;
  for (const special of specials) {
    const apart = cells.findIndex((cell) =>
      created.every(({ row, col }) => Math.max(Math.abs(cell.row - row), Math.abs(cell.col - col)) > 2),
    );
    const [at] = cells.splice(Math.max(apart, 0), 1);
    if (!at) break;
    const planted = plantAt(next, at, special);
    next = planted.grid;
    created.push(...planted.created);
  }
  return { grid: next, created };
}

/**
 * A colour bomb swapped with another special candy first turns every candy of that kind into the
 * same special. Null for any other swap. Expects the candies already in their new places.
 */
export function paint(grid: Grid, from: Pos, to: Pos): Grid | null {
  const pair = [grid[from.row][from.col], grid[to.row][to.col]];
  const other = pair.find((piece) => piece?.special !== 'color');
  if (!other?.special || pair.every((piece) => piece?.special !== 'color')) return null;
  const { kind, special } = other;
  return grid.map((line) =>
    line.map((piece) =>
      piece?.kind === kind && !piece.special
        ? { ...piece, special: special === 'bomb' ? 'bomb' : stripes() }
        : piece,
    ),
  );
}

/** Breaks the whole board from the middle, and leaves one special candy of each type behind. */
export function burst(grid: Grid): Step {
  const middle = { row: Math.floor(grid.length / 2), col: Math.floor(grid[0].length / 2) };
  const blast: Blast = { ...middle, type: 'bomb', radius: 2, start: 0, kind: commonestKind(grid) };
  const cleared = grid.flatMap((line, row) =>
    line.flatMap((piece, col): Cleared[] =>
      piece ? [{ ...piece, row, col, mergeTo: null, delay: travelMs(blast, { row, col }) }] : [],
    ),
  );
  const { created } = plant(grid, ['color', 'bomb', 'row', 'col']);
  const next: Grid = grid.map((line) => line.map(() => null));
  created.forEach(({ row, col, piece }) => (next[row][col] = piece));
  return {
    grid: next,
    cleared,
    created,
    blasts: [blast],
    combo: null,
    duration: Math.max(...cleared.map(({ delay }) => delay)),
  };
}

/** Where the special candies are. */
export const specialsOf = (grid: Grid): Pos[] =>
  grid.flatMap((line, row) => line.flatMap((piece, col) => (piece?.special ? [{ row, col }] : [])));

export function isValidMove(grid: Grid, from: Pos, to: Pos): boolean {
  const a = grid[from.row]?.[from.col];
  const b = grid[to.row]?.[to.col];
  if (!a || !b || !areNeighbors(from, to)) return false;
  if (a.special === 'color' || b.special === 'color') return true;
  return (a.special !== null && b.special !== null) || findRuns(swap(grid, from, to)).length > 0;
}

/** Any move that works, starting from a random cell so hints vary. Null means a dead board. */
export function findMove(grid: Grid): { from: Pos; to: Pos } | null {
  const cols = grid[0].length;
  const count = grid.length * cols;
  const offset = Math.floor(Math.random() * count);
  for (let i = 0; i < count; i++) {
    const n = (i + offset) % count;
    const from = { row: Math.floor(n / cols), col: n % cols };
    for (const to of [
      { row: from.row, col: from.col + 1 },
      { row: from.row + 1, col: from.col },
    ]) {
      if (isValidMove(grid, from, to)) return { from, to };
    }
  }
  return null;
}

/** Rearranges the same candies until the board is stable and playable. */
export function shuffle(grid: Grid, shape: Shape): Grid {
  const pieces = grid.flatMap((line) => line.flatMap((piece) => piece ?? []));
  for (let attempt = 0; attempt < 500; attempt++) {
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    let taken = 0;
    const next = shape.map((line) => line.map((open) => (open ? pieces[taken++] : null)));
    if (findRuns(next).length === 0 && findMove(next)) return next;
  }
  return createGrid(shape);
}
