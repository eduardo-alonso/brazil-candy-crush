import { useEffect, useRef, useState } from 'react';

import { EXTRA_MOVES, getCount, spendBooster, type StartBooster, type Tool } from './boosters';
import { cheerOf, type Cheer } from './cheers';
import {
  addStripes,
  areNeighbors,
  burst,
  collapse,
  createGrid,
  findMove,
  isValidMove,
  paint,
  plant,
  plantAt,
  resolveStep,
  shuffle,
  specialsOf,
  stripes,
  swap,
  type Grid,
  type Piece,
  type Planted,
  type Pos,
  type Special,
  type Step,
} from './engine';
import {
  applyStep,
  collect,
  getLevel,
  SPARE_MOVE_POINTS,
  starsOf,
  startOf,
  type Progress,
} from './levels';
import { getPurse, startAttempt } from './purse';
import { getHintsOn, saveHintsOn } from './settings';
import {
  CLEAR_MS,
  fallMs,
  FLY_MS,
  FLY_SPREAD_MS,
  FLY_STEP_MS,
  LAND_MS,
  LEVEL_PAUSE_MS,
  PARTY_WORDS_MS,
  PLANT_MS,
  SHUFFLE_MS,
  SPARE_MOVE_MS,
  SPARK_MS,
  SWAP_MS,
} from './timing';

const HINT_DELAY_MS = 6000;

export type ViewPiece = Piece &
  Pos & {
    motion: 'swap' | 'fall' | 'merge';
    clearing: boolean;
    /** Leaves whole, for the player's goal: a flier takes its place. */
    collected?: boolean;
    /** When a clearing candy breaks, in ms. */
    delay: number;
    /** Row above the board where a refill candy starts falling from. */
    entryRow?: number;
    /** Special candies pop into place instead of falling. */
    pop?: boolean;
  };

/** What the effects layer has to play. The id tells two steps apart. */
export type StepEvent = { id: number; step: Step };

/** A candy on its way from the board to the counter of the goal. */
export type Flier = Piece & Pos & { /** When it leaves, in ms. */ delay: number };
/** A spare move on its way to the candy it turns into a striped one. */
export type Spark = Pos & { id: number };
/** The words on the screen. The id tells two of them apart. */
export type CheerEvent = { id: number; cheer: Cheer };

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

/** The candies of a step that go to the player, in the order they leave. */
function fliersOf(before: Grid, step: Step): Flier[] {
  const collected = step.cleared.filter((candy) => candy.collected).sort((a, b) => a.delay - b.delay);
  const gap = Math.min(FLY_STEP_MS, FLY_SPREAD_MS / collected.length);
  return collected.map(({ row, col, delay }, i) => ({
    ...before[row][col]!,
    row,
    col,
    delay: Math.min(delay + i * gap, step.duration + FLY_SPREAD_MS),
  }));
}

function stepView(before: Grid, step: Step, fliers: Flier[]) {
  const createdIds = new Set(step.created.map(({ piece }) => piece.id));
  const leaving = new Map(fliers.map(({ id, delay }) => [id, delay]));
  const cleared = step.cleared.map(({ id, row, col, mergeTo, delay }): ViewPiece => {
    const leaves = leaving.get(id);
    if (leaves !== undefined) {
      const piece = before[row][col]!;
      return { ...piece, row, col, motion: 'merge', clearing: true, collected: true, delay: leaves };
    }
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
      if (!piece) return;
      const from = entryRows.get(piece.id) ?? rows.get(piece.id) ?? row;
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

/** A new board, with what the boosters bring. */
function boardFor(level: number, boosters: StartBooster[]): Grid {
  const specials: Special[] = [];
  if (boosters.includes('pair')) specials.push(stripes(), 'bomb');
  if (boosters.includes('color')) specials.push('color');
  return plant(createGrid(getLevel(level).shape), specials).grid;
}

const progressFor = (level: number, boosters: StartBooster[]) =>
  startOf(level, boosters.includes('moves') ? EXTRA_MOVES : 0);

type Session = {
  grid: Grid;
  busy: boolean;
  progress: Progress;
  /** Boosters picked for this attempt. They are used up along with the life. */
  boosters: StartBooster[];
  /** The first move was made, so the life is spent. */
  started: boolean;
  /** The goal was reached: the spare moves are turning into striped candies. */
  partying: boolean;
  /** The player does not want to watch it. */
  skipping: boolean;
  /** Cuts the current wait short. */
  wake: (() => void) | null;
};

const newSession = (level: number, boosters: StartBooster[]): Session => ({
  grid: boardFor(level, boosters),
  busy: false,
  progress: progressFor(level, boosters),
  boosters,
  started: false,
  partying: false,
  skipping: false,
  wake: null,
});

/** Waits, unless the player is skipping. */
const pause = (session: Session, ms: number) =>
  new Promise<void>((resolve) => {
    if (session.skipping) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    session.wake = () => {
      clearTimeout(timer);
      resolve();
    };
  });

type Ending = {
  /** Gets the stars, once the last points are counted. */
  onWin: (stars: number) => void;
  /** Out of moves, or out of lives to start over. */
  onLose: () => void;
};

/** Plays one level, with the boosters picked for it. */
export function useGame(level: number, boosters: StartBooster[], { onWin, onLose }: Ending) {
  const { shape } = getLevel(level);
  const [initial] = useState(() => newSession(level, boosters));
  // The source of truth while a move plays out; React state only mirrors what is on screen.
  // Restarting or unmounting swaps in a new object, which is how a move in progress knows it must stop.
  const game = useRef(initial);

  const [pieces, setPieces] = useState(() => toView(initial.grid, 'fall'));
  const [progress, setProgress] = useState(initial.progress);
  const [selected, setSelected] = useState<Pos | null>(null);
  /** The booster waiting to be used on the board. */
  const [armed, setArmed] = useState<Tool | null>(null);
  const [hint, setHint] = useState<{ from: Pos; to: Pos } | null>(null);
  const [hintsOn, setHintsOn] = useState(getHintsOn);
  const [event, setEvent] = useState<StepEvent | null>(null);
  const [fliers, setFliers] = useState<Flier[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [cheer, setCheer] = useState<CheerEvent | null>(null);
  const [partying, setPartying] = useState(false);
  /** Started over: the boosters picked for the level were used up. */
  const [restarted, setRestarted] = useState(false);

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
    if (!current.skipping) setProgress(next);
  };

  const emit = (step: Step) => setEvent((last) => ({ id: (last?.id ?? 0) + 1, step }));
  const say = (words: Cheer) => setCheer((last) => ({ id: (last?.id ?? 0) + 1, cheer: words }));

  /** The counter of the goal goes down as each one arrives. */
  const launch = (leaving: Flier[]) => {
    if (leaving.length === 0) return;
    setFliers((flying) => [...flying, ...leaving]);
    leaving.forEach(({ id, delay }) =>
      setTimeout(() => setFliers((flying) => flying.filter((flier) => flier.id !== id)), delay + FLY_MS),
    );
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
    startAttempt();
    current.boosters.forEach(spendBooster);
  };

  const mix = async (current: Session) => {
    current.grid = shuffle(current.grid, shape);
    setPieces(toView(current.grid, 'swap'));
    await sleep(SHUFFLE_MS);
  };

  /** Trades the whole board for a new one and starts the level from zero. */
  const startLevel = async (current: Session) => {
    const stopped = () => game.current !== current;
    setFliers([]);
    setCheer(null);
    setPieces(sweep(current.grid));
    await sleep((shape.length + shape[0].length) * WAVE_MS + CLEAR_MS);
    if (stopped()) return;

    current.grid = boardFor(level, current.boosters);
    update(current, progressFor(level, current.boosters));
    const entryRows = new Map(
      current.grid.flatMap((line, row) =>
        line.flatMap((piece) => (piece ? [[piece.id, row - shape.length] as const] : [])),
      ),
    );
    setPieces(toView(current.grid, 'fall', entryRows));
    await sleep(fallMs(shape.length) + LAND_MS);
    if (!stopped()) current.busy = false;
  };

  /** Plays a step and the chain reactions after it. Tells how long the chain was and what it broke. */
  const cascade = async (current: Session, first: Step | null) => {
    const stopped = () => game.current !== current;
    let step = first;
    let links = 0;
    let broken = 0;
    while (step) {
      const shown = collect(step, current.progress);
      links++;
      broken += shown.cleared.length;
      if (!current.skipping) {
        const leaving = fliersOf(current.grid, shown);
        setPieces(stepView(current.grid, shown, leaving));
        emit(shown);
        launch(leaving);
      }
      update(current, applyStep(current.progress, shown, links));
      await pause(current, shown.duration + CLEAR_MS);
      if (stopped()) break;

      const fallen = collapse(shown.grid, shape);
      current.grid = fallen.grid;
      if (!current.skipping) {
        const distance = longestFall(shown.grid, fallen.grid, fallen.entryRows);
        setPieces(toView(fallen.grid, 'fall', fallen.entryRows));
        await pause(current, fallMs(distance) + LAND_MS);
        if (stopped()) break;
      }

      step = resolveStep(current.grid);
    }
    return { links, broken };
  };

  /** A spare move flies to a candy, which gets its stripes when it lands. */
  const stripe = (current: Session) => {
    const striped = addStripes(current.grid);
    if (!striped) return;
    current.grid = striped.grid;
    if (current.skipping) return;
    const { at, piece } = striped;
    const watching = () => game.current === current && !current.skipping;
    setSparks((flying) => [...flying, { ...at, id: piece.id }]);
    // The effects of a new special candy take a moment to show.
    setTimeout(() => {
      if (!watching()) return;
      const created = [{ ...at, piece }];
      emit({ grid: striped.grid, cleared: [], created, blasts: [], combo: null, duration: 0 });
    }, SPARK_MS - CLEAR_MS * 0.6);
    setTimeout(() => {
      setSparks((flying) => flying.filter(({ id }) => id !== piece.id));
      if (!watching()) return;
      setPieces((all) => all.map((old) => (old.id === piece.id ? { ...old, special: piece.special } : old)));
    }, SPARK_MS);
  };

  /** The moves left over turn into striped candies, and every special candy goes off. */
  const party = async (current: Session) => {
    const stopped = () => game.current !== current;
    current.partying = true;
    setPartying(true);
    // The last candies are still on their way to the player.
    await pause(current, FLY_MS / 2);
    if (stopped()) return;
    if (!current.skipping) say('party');
    await pause(current, PARTY_WORDS_MS);

    while (!stopped() && current.progress.moves > 0) {
      const { moves, score } = current.progress;
      update(current, { ...current.progress, moves: moves - 1, score: score + SPARE_MOVE_POINTS });
      stripe(current);
      await pause(current, SPARE_MOVE_MS);
    }
    await pause(current, SPARK_MS + CLEAR_MS);
    // What goes off may leave new special candies behind.
    while (!stopped()) {
      const specials = specialsOf(current.grid);
      if (specials.length === 0) break;
      await cascade(current, resolveStep(current.grid, null, specials));
    }

    if (stopped() || !current.skipping) return;
    setPieces(toView(current.grid, 'fall'));
    setProgress(current.progress);
    setFliers([]);
    setSparks([]);
    setCheer(null);
  };

  const skip = () => {
    const current = game.current;
    if (!current.partying || current.skipping) return;
    current.skipping = true;
    setPartying(false);
    current.wake?.();
  };

  /** Plays what a move set off, then checks whether the level is over. */
  const settle = async (current: Session, first: Step | null) => {
    const stopped = () => game.current !== current;
    const { links, broken } = await cascade(current, first);
    if (stopped()) return;

    const { left, moves } = current.progress;
    if (left === 0) {
      await party(current);
      if (stopped()) return;
    }
    if (left === 0 || moves === 0) {
      await sleep(LEVEL_PAUSE_MS);
      if (stopped()) return;
      if (left === 0) onWin(starsOf(current.progress));
      else onLose();
      return;
    }

    const words = cheerOf(links, broken);
    if (words !== null) say(words);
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
    if (!original[from.row][from.col] || !original[to.row]?.[to.col]) return;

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
    await trade(current, from, to);
  };

  /** What two candies do once they changed places. */
  const trade = async (current: Session, from: Pos, to: Pos) => {
    const painted = paint(current.grid, from, to);
    if (painted) {
      current.grid = painted;
      setPieces(toView(painted, 'swap'));
      await sleep(PLANT_MS);
      if (game.current !== current) return;
    }
    await settle(current, resolveStep(current.grid, { from, to }));
  };

  /** Shows special candies that came out of nowhere. */
  const show = async (current: Session, { grid, created }: Planted) => {
    const step: Step = { grid, cleared: [], created, blasts: [], combo: null, duration: 0 };
    current.grid = grid;
    setPieces(stepView(grid, step, []));
    emit(step);
    await sleep(PLANT_MS);
  };

  /** Boosters do not cost a move. `to` is only for the free switch. */
  const spend = async (type: Tool, at: Pos, to?: Pos) => {
    const current = game.current;
    const candy = current.grid[at.row][at.col];
    const other = to && current.grid[to.row]?.[to.col];
    // Stays armed when there is nothing to use it on.
    if (type === 'switch' ? !candy || !other : type === 'smash' && !candy) return;
    if (type === 'brush' && (!candy || candy.special)) return;
    begin(current);
    start(current);
    spendBooster(type);

    if (type === 'switch' && to) {
      current.grid = swap(current.grid, at, to);
      setPieces(toView(current.grid, 'swap'));
      await sleep(SWAP_MS);
      if (game.current === current) await trade(current, at, to);
    } else if (type === 'brush') {
      await show(current, plantAt(current.grid, at, stripes()));
      if (game.current === current) await settle(current, null);
    } else if (type === 'ufo') {
      const planted = plant(current.grid, ['bomb', 'bomb', 'bomb']);
      await show(current, planted);
      if (game.current === current) await settle(current, resolveStep(current.grid, null, planted.created));
    } else if (type === 'popper') {
      await settle(current, burst(current.grid));
    } else {
      await settle(current, resolveStep(current.grid, null, [at]));
    }
  };

  /** Picks a booster up, or puts it back. */
  const pickBooster = (type: Tool) => {
    if (game.current.busy || getCount(type) === 0) return;
    setSelected(null);
    setHint(null);
    setArmed(armed === type ? null : type);
  };

  const swipe = (from: Pos, to: Pos) => {
    if (game.current.busy) return;
    if (armed === null) play(from, to);
    else spend(armed, from, to);
  };

  const tap = (pos: Pos) => {
    if (game.current.busy) return;
    if (armed !== null && armed !== 'switch') {
      spend(armed, pos);
      return;
    }
    if (selected && areNeighbors(selected, pos)) {
      if (armed) spend(armed, selected, pos);
      else play(selected, pos);
      return;
    }
    setHint(null);
    if (!game.current.grid[pos.row][pos.col]) {
      setSelected(null);
      return;
    }
    setSelected(selected?.row === pos.row && selected.col === pos.col ? null : pos);
  };

  /** Whether leaving or starting over now costs the life. */
  const isAtStake = () => game.current.started && game.current.progress.left > 0;

  const restart = () => {
    const { started, boosters: picked } = game.current;
    game.current = { ...game.current, started: false, boosters: started ? [] : picked };
    if (started) setRestarted(true);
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
    shape,
    pieces,
    event,
    fliers,
    sparks,
    cheer,
    /** The end of a won level is playing, and can be skipped. */
    partying,
    skip,
    isAtStake,
    restarted,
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
