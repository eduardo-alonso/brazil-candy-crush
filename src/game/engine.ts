// Pure match-3 rules: no React, no timers. Every function returns new grids.

export const SIZE = 8;
export const KINDS = 5;

/** row/col: striped candy that clears a line. bomb: wrapped candy that clears 3x3. */
export type Special = 'row' | 'col' | 'bomb';
export type Piece = { id: number; kind: number; special: Special | null };
export type Pos = { row: number; col: number };
export type Grid = (Piece | null)[][];

/** `start` is when it goes off, in ms after the step begins. `kind` is the candy that caused it. */
export type Blast = Pos & { type: Special; radius: number; start: number; kind: number };
/** `delay` is when the candy breaks, in ms after the step begins. */
export type Cleared = Pos & {
  id: number;
  kind: number;
  special: Special | null;
  mergeTo: Pos | null;
  delay: number;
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
/** A wrapped candy swells for this long before it explodes. */
export const BOMB_FUSE_MS = 150;
/** How long the giant candy of a combo winds up. */
export const COMBO_WINDUP_MS = 420;

let nextId = 1;
const newPiece = (kind: number, special: Special | null = null): Piece => ({
  id: nextId++,
  kind,
  special,
});
const randomKind = () => Math.floor(Math.random() * KINDS);
const inside = (row: number, col: number) => row >= 0 && row < SIZE && col >= 0 && col < SIZE;
const key = (p: Pos) => p.row * SIZE + p.col;
const same = (a: Pos, b: Pos) => a.row === b.row && a.col === b.col;

export const areNeighbors = (a: Pos, b: Pos) =>
  Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

export function createGrid(): Grid {
  for (;;) {
    const grid: Grid = [];
    for (let row = 0; row < SIZE; row++) {
      grid.push([]);
      for (let col = 0; col < SIZE; col++) {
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
  for (const horizontal of [true, false]) {
    for (let line = 0; line < SIZE; line++) {
      const at = (i: number): Pos => (horizontal ? { row: line, col: i } : { row: i, col: line });
      let start = 0;
      for (let i = 1; i <= SIZE; i++) {
        const first = grid[at(start).row][at(start).col];
        const current = i < SIZE ? grid[at(i).row][at(i).col] : null;
        if (first && current && current.kind === first.kind) continue;
        if (first && i - start >= 3) {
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
    if (members.length > 1 || longest.cells.length >= 5) special = 'bomb';
    else if (longest.cells.length === 4) special = longest.horizontal ? 'col' : 'row';
    groups.push({ cells: [...cells.values()], special });
  }
  return groups;
}

function blastCells({ type, row, col, radius }: Blast): Pos[] {
  const cells: Pos[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const hit =
        type === 'row'
          ? Math.abs(r - row) <= radius
          : type === 'col'
            ? Math.abs(c - col) <= radius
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
  return Math.max(Math.abs(cell.row - blast.row), Math.abs(cell.col - blast.col)) * BOMB_STEP_MS;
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
 * `tool` breaks a candy, or sets off a blast from it, without any match.
 */
export function resolveStep(
  grid: Grid,
  move?: { from: Pos; to: Pos } | null,
  tool?: { type: 'smash' | Special; at: Pos },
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
      if (by && by.type === special && special !== 'bomb') special = special === 'row' ? 'col' : 'row';
      queue.push({ ...pos, type: special, radius: special === 'bomb' ? 1 : 0, start: delay, kind });
    }
  };

  if (move) {
    const a = grid[move.from.row][move.from.col];
    const b = grid[move.to.row][move.to.col];
    if (a?.special && b?.special) {
      triggered.add(a.id).add(b.id);
      const result = comboBlasts(a, b, move.to);
      combo = result.combo;
      queue.push(...result.blasts);
      clear(move.from, move.to);
      clear(move.to, null);
    }
  }

  if (tool) {
    const { type, at } = tool;
    const { kind } = grid[at.row][at.col]!;
    if (type === 'bomb') {
      combo = { ...at, kind, special: 'bomb' };
      queue.push({ ...at, type, radius: 2, start: COMBO_WINDUP_MS, kind });
    } else if (type !== 'smash') {
      queue.push({ ...at, type, radius: 0, start: 0, kind });
    }
    // A special candy goes off as it breaks; under the giant one it waits for the blast.
    if (type !== 'bomb') clear(at, null, 0, queue[0]);
  }

  for (const group of groups) {
    let target: Pos | null = null;
    if (group.special) {
      const moved = move && [move.to, move.from].find((p) => group.cells.some((c) => same(c, p)));
      target = moved ?? group.cells[Math.floor(group.cells.length / 2)];
      const kind = grid[target.row][target.col]!.kind;
      created.push({ ...target, piece: newPiece(kind, group.special) });
    }
    group.cells.forEach((cell) => clear(cell, target));
  }

  while (queue.length > 0) {
    // Earliest first, so a candy reached by two blasts breaks with the one that gets there first.
    queue.sort((a, b) => a.start - b.start);
    const blast = queue.shift()!;
    blasts.push(blast);
    blastCells(blast).forEach((cell) => clear(cell, null, blast.start + travelMs(blast, cell), blast));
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

/** Lets candies fall into the gaps and refills from above. `entryRows` maps new ids to start rows. */
export function collapse(grid: Grid): { grid: Grid; entryRows: Map<number, number> } {
  const next: Grid = grid.map((line) => line.map(() => null));
  const entryRows = new Map<number, number>();
  for (let col = 0; col < SIZE; col++) {
    let row = SIZE - 1;
    for (let from = SIZE - 1; from >= 0; from--) {
      const piece = grid[from][col];
      if (piece) next[row--][col] = piece;
    }
    const missing = row + 1;
    for (; row >= 0; row--) {
      const piece = newPiece(randomKind());
      next[row][col] = piece;
      entryRows.set(piece.id, row - missing);
    }
  }
  return { grid: next, entryRows };
}

export function isValidMove(grid: Grid, from: Pos, to: Pos): boolean {
  if (!inside(from.row, from.col) || !inside(to.row, to.col) || !areNeighbors(from, to)) return false;
  const a = grid[from.row][from.col];
  const b = grid[to.row][to.col];
  if (!a || !b) return false;
  return (a.special !== null && b.special !== null) || findRuns(swap(grid, from, to)).length > 0;
}

/** Any move that works, starting from a random cell so hints vary. Null means a dead board. */
export function findMove(grid: Grid): { from: Pos; to: Pos } | null {
  const offset = Math.floor(Math.random() * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const n = (i + offset) % (SIZE * SIZE);
    const from = { row: Math.floor(n / SIZE), col: n % SIZE };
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
export function shuffle(grid: Grid): Grid {
  const pieces = grid.flat();
  for (let attempt = 0; attempt < 500; attempt++) {
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    const next = grid.map((_, row) => pieces.slice(row * SIZE, (row + 1) * SIZE));
    if (findRuns(next).length === 0 && findMove(next)) return next;
  }
  return createGrid();
}
