import { useEffect, useRef, useState } from 'react';

import {
  areNeighbors,
  collapse,
  createGrid,
  findMove,
  isValidMove,
  resolveStep,
  shuffle,
  swap,
  type Grid,
  type Piece,
  type Pos,
  SIZE,
  type Step,
} from './engine';
import {
  applyStep,
  BOOSTERS,
  SPARE_MOVE_POINTS,
  starsOf,
  startOf,
  type Booster,
  type Progress,
} from './levels';
import { getPurse, startAttempt } from './purse';
import { getHintsOn, saveHintsOn } from './settings';
import { CLEAR_MS, fallMs, LAND_MS, LEVEL_PAUSE_MS, SHUFFLE_MS, SPARE_MOVE_MS, SWAP_MS } from './timing';

const HINT_DELAY_MS = 6000;

export type ViewPiece = Piece &
  Pos & {
    motion: 'swap' | 'fall' | 'merge';
    clearing: boolean;
    /** When a clearing candy breaks, in ms. */
    delay: number;
    /** Row above the board where a refill candy starts falling from. */
    entryRow?: number;
    /** Special candies pop into place instead of falling. */
    pop?: boolean;
  };

/** What the effects layer has to play. The id tells two steps apart. */
export type StepEvent = { id: number; step: Step };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function toView(grid: Grid, motion: ViewPiece['motion'], entryRows?: Map<number, number>) {
  const pieces: ViewPiece[] = [];
  grid.forEach((line, row) =>
    line.forEach((piece, col) => {
      if (piece) {
        pieces.push({
          ...piece,
          row,
          col,
          motion,
          clearing: false,
          delay: 0,
          entryRow: entryRows?.get(piece.id),
        });
      }
    }),
  );
  return sorted(pieces);
}

// A stable order keeps React from moving native views around when candies change place.
const sorted = (pieces: ViewPiece[]) => pieces.sort((a, b) => a.id - b.id);

function stepView(before: Grid, step: Step) {
  const createdIds = new Set(step.created.map(({ piece }) => piece.id));
  const cleared = step.cleared.map(({ row, col, mergeTo, delay }): ViewPiece => {
    const place = mergeTo ?? { row, col };
    return { ...before[row][col]!, ...place, motion: 'merge', clearing: true, delay };
  });
  const rest = toView(step.grid, 'fall').map((piece) => ({ ...piece, pop: createdIds.has(piece.id) }));
  return sorted([...rest, ...cleared]);
}

function longestFall(before: Grid, after: Grid, entryRows: Map<number, number>) {
  const rows = new Map(before.flatMap((line, row) => line.map((piece) => [piece?.id, row] as const)));
  let longest = 0;
  after.forEach((line, row) =>
    line.forEach((piece) => {
      const from = entryRows.get(piece!.id) ?? rows.get(piece!.id) ?? row;
      longest = Math.max(longest, row - from);
    }),
  );
  return longest;
}

/** Every candy leaves the board in a wave from the top left corner. */
const WAVE_MS = 22;
const sweep = (grid: Grid) =>
  toView(grid, 'merge').map((piece) => ({
    ...piece,
    clearing: true,
    delay: (piece.row + piece.col) * WAVE_MS,
  }));

type Session = {
  grid: Grid;
  busy: boolean;
  progress: Progress;
  /** Powers taken into the level. They are paid for once: a restart goes without them. */
  powers: Booster[];
  /** The first move was made, so the life is spent. */
  started: boolean;
};

type Ending = {
  /** Gets the stars, once the last points are counted. */
  onWin: (stars: number) => void;
  /** Out of moves, or out of lives to start over. */
  onLose: () => void;
};

/** Plays one level, with the powers picked for it. */
export function useGame(level: number, powers: Booster[], { onWin, onLose }: Ending) {
  const [initial] = useState<Session>(() => ({
    grid: createGrid(),
    busy: false,
    progress: startOf(level, powers),
    powers,
    started: false,
  }));
  // The source of truth while a move plays out; React state only mirrors what is on screen.
  // Restarting or unmounting swaps in a new object, which is how a move in progress knows it must stop.
  const game = useRef(initial);

  const [pieces, setPieces] = useState(() => toView(initial.grid, 'fall'));
  const [progress, setProgress] = useState(initial.progress);
  const [selected, setSelected] = useState<Pos | null>(null);
  /** The booster waiting for a candy to be used on, as an index of BOOSTERS. */
  const [armed, setArmed] = useState<number | null>(null);
  const [hint, setHint] = useState<{ from: Pos; to: Pos } | null>(null);
  const [hintsOn, setHintsOn] = useState(getHintsOn);
  const [event, setEvent] = useState<StepEvent | null>(null);

  useEffect(() => {
    return () => {
      game.current = { ...game.current };
    };
  }, []);

  // After a while without a move, wiggle two candies that can be swapped.
  useEffect(() => {
    if (!hintsOn) return;
    const timer = setTimeout(() => {
      if (!game.current.busy) setHint(findMove(game.current.grid));
    }, HINT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pieces, hintsOn]);

  const update = (current: Session, next: Progress) => {
    current.progress = next;
    setProgress(next);
  };

  const begin = (current: Session) => {
    current.busy = true;
    setSelected(null);
    setArmed(null);
    setHint(null);
  };

  /** Leaving from here on costs the life. */
  const start = (current: Session) => {
    if (current.started) return;
    current.started = true;
    startAttempt(current.powers.length);
  };

  const mix = async (current: Session) => {
    current.grid = shuffle(current.grid);
    setPieces(toView(current.grid, 'swap'));
    await sleep(SHUFFLE_MS);
  };

  /** Trades the whole board for a new one and starts the level from zero. */
  const startLevel = async (current: Session) => {
    const stopped = () => game.current !== current;
    setPieces(sweep(current.grid));
    await sleep(SIZE * 2 * WAVE_MS + CLEAR_MS);
    if (stopped()) return;

    current.grid = createGrid();
    update(current, startOf(level, current.powers));
    const entryRows = new Map(
      current.grid.flatMap((line, row) => line.map((piece) => [piece!.id, row - SIZE] as const)),
    );
    setPieces(toView(current.grid, 'fall', entryRows));
    await sleep(fallMs(SIZE) + LAND_MS);
    if (!stopped()) current.busy = false;
  };

  /** Plays a step and the chain reactions after it, then checks whether the level is over. */
  const settle = async (current: Session, first: Step | null) => {
    const stopped = () => game.current !== current;
    let step = first;
    for (let chain = 1; step; chain++) {
      const shown = step;
      setPieces(stepView(current.grid, shown));
      setEvent((last) => ({ id: (last?.id ?? 0) + 1, step: shown }));
      update(current, applyStep(current.progress, shown, chain));
      await sleep(shown.duration + CLEAR_MS);
      if (stopped()) return;

      const fallen = collapse(step.grid);
      const distance = longestFall(step.grid, fallen.grid, fallen.entryRows);
      current.grid = fallen.grid;
      setPieces(toView(fallen.grid, 'fall', fallen.entryRows));
      await sleep(fallMs(distance) + LAND_MS);
      if (stopped()) return;

      step = resolveStep(current.grid);
    }

    const { left } = current.progress;
    if (left === 0) {
      // The moves left over turn into points, one by one.
      while (current.progress.moves > 0) {
        const { moves, score } = current.progress;
        update(current, { ...current.progress, moves: moves - 1, score: score + SPARE_MOVE_POINTS });
        await sleep(SPARE_MOVE_MS);
        if (stopped()) return;
      }
    }
    if (left === 0 || current.progress.moves === 0) {
      await sleep(LEVEL_PAUSE_MS);
      if (stopped()) return;
      if (left === 0) onWin(starsOf(current.progress));
      else onLose();
      return;
    }

    if (!findMove(current.grid)) {
      await mix(current);
      if (stopped()) return;
    }
    current.busy = false;
  };

  const play = async (from: Pos, to: Pos) => {
    const current = game.current;
    if (current.busy) return;
    const stopped = () => game.current !== current;
    const original = current.grid;
    if (!original[to.row]?.[to.col]) return;

    begin(current);
    setPieces(toView(swap(original, from, to), 'swap'));
    await sleep(SWAP_MS);
    if (stopped()) return;

    if (!isValidMove(original, from, to)) {
      setPieces(toView(original, 'swap'));
      await sleep(SWAP_MS);
      if (!stopped()) current.busy = false;
      return;
    }

    start(current);
    current.grid = swap(original, from, to);
    update(current, { ...current.progress, moves: current.progress.moves - 1 });
    await settle(current, resolveStep(current.grid, { from, to }));
  };

  /** Boosters do not cost a move. The shuffle needs no candy. */
  const spend = async (index: number, at?: Pos) => {
    const current = game.current;
    const { type } = BOOSTERS[index];
    begin(current);
    start(current);
    const boosters = current.progress.boosters.map((count, i) => (i === index ? count - 1 : count));
    update(current, { ...current.progress, boosters });
    if (type === 'shuffle' || !at) {
      await mix(current);
      if (game.current === current) current.busy = false;
      return;
    }
    await settle(current, resolveStep(current.grid, null, { type, at }));
  };

  /** Picks a booster up, or puts it back. */
  const pickBooster = (index: number) => {
    const { busy, progress } = game.current;
    if (busy || progress.boosters[index] === 0) return;
    if (BOOSTERS[index].type === 'shuffle') {
      spend(index);
      return;
    }
    setSelected(null);
    setHint(null);
    setArmed(armed === index ? null : index);
  };

  const swipe = (from: Pos, to: Pos) => {
    if (game.current.busy) return;
    if (armed === null) play(from, to);
    else spend(armed, from);
  };

  const tap = (pos: Pos) => {
    if (game.current.busy) return;
    if (armed !== null) {
      spend(armed, pos);
      return;
    }
    if (selected && areNeighbors(selected, pos)) {
      play(selected, pos);
      return;
    }
    setHint(null);
    setSelected(selected?.row === pos.row && selected.col === pos.col ? null : pos);
  };

  const restart = () => {
    const { started, powers: taken } = game.current;
    game.current = { ...game.current, started: false, powers: started ? [] : taken };
    begin(game.current);
    if (getPurse().lives > 0) startLevel(game.current);
    else onLose();
  };

  const toggleHints = () => {
    setHint(null);
    setHintsOn(!hintsOn);
    saveHintsOn(!hintsOn);
  };

  return {
    pieces,
    event,
    progress,
    selected,
    armed,
    hint,
    hintsOn,
    swipe,
    tap,
    pickBooster,
    restart,
    toggleHints,
  };
}
