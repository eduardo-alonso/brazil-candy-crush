// What a level asks for and how a move is scored. Pure, like the engine.

import { boardOf, cellCount, type Shape } from './boards';
import { KINDS, type Step } from './engine';

/** The map is a trip through the states of Brazil, the capital included. */
export const STATE_COUNT = 27;
export const LEVELS_PER_STATE = 5;
export const LAST_LEVEL = STATE_COUNT * LEVELS_PER_STATE;

/** Where the three stars stand along the score bar. */
export const STARS = [0.32, 0.67, 0.92];

export type Level = {
  shape: Shape;
  moves: number;
  /** Break `count` candies of one kind. */
  goal: { kind: number; count: number };
  /** Score that fills the bar. */
  fullScore: number;
};

export type Progress = {
  level: number;
  moves: number;
  /** Candies still missing for the goal. */
  left: number;
  score: number;
};

/**
 * What a move brings on a board with this many cells, measured by playing thousands of them:
 * smaller boards have fewer candies to match and shorter chain reactions.
 */
const goalPerMove = (cells: number) => 0.75 + cells * 0.0155;
const pointsPerMove = (cells: number) => 100 + cells * 16;

const levels = new Map<number, Level>();

/** Every level asks for a bit more, until it settles at a hard but fair pace. */
export function getLevel(level: number): Level {
  const known = levels.get(level);
  if (known) return known;
  const step = Math.min(level - 1, 12);
  const shape = boardOf(level);
  const cells = cellCount(shape);
  const moves = 20 - Math.floor(step / 4);
  const pace = 0.6 + step * 0.025;
  const made: Level = {
    shape,
    moves,
    goal: { kind: (level * 2 + 1) % KINDS, count: Math.round(moves * goalPerMove(cells) * pace) },
    fullScore: Math.round((moves * pointsPerMove(cells)) / 100) * 100,
  };
  levels.set(level, made);
  return made;
}

/** `extra` moves come from a booster. */
export function startOf(level: number, extra = 0): Progress {
  const { moves, goal } = getLevel(level);
  return { level, moves: moves + extra, left: goal.count, score: 0 };
}

/** Reaching the goal is always worth one star; the score brings the others. */
export function starsOf({ level, score }: Progress): number {
  const filled = score / getLevel(level).fullScore;
  return Math.max(1, STARS.filter((at) => filled >= at).length);
}

const CANDY_POINTS = 60;
const SPECIAL_POINTS = { row: 300, col: 300, bomb: 500, color: 1000 };
/** What each move left over is worth when the goal is reached, besides what its striped candy breaks. */
export const SPARE_MOVE_POINTS = 500;

/** `chain` is 1 for the player's own move and grows with every chain reaction. */
export function scoreStep(step: Step, chain: number): number {
  const made = step.created.reduce((sum, { piece }) => sum + SPECIAL_POINTS[piece.special ?? 'row'], 0);
  return step.cleared.length * CANDY_POINTS * chain + made;
}

/** Marks the candies that count for the goal, the first to go being the first to count. */
export function collect(step: Step, { level, left }: Progress): Step {
  const { kind } = getLevel(level).goal;
  const wanted = step.cleared
    .filter((candy) => candy.kind === kind)
    .sort((a, b) => a.delay - b.delay)
    .slice(0, left);
  if (wanted.length === 0) return step;
  const ids = new Set(wanted.map(({ id }) => id));
  return {
    ...step,
    cleared: step.cleared.map((candy) => (ids.has(candy.id) ? { ...candy, collected: true } : candy)),
  };
}

/** Expects a step that went through `collect`. */
export function applyStep(progress: Progress, step: Step, chain: number): Progress {
  return {
    ...progress,
    score: progress.score + scoreStep(step, chain),
    left: progress.left - step.cleared.filter(({ collected }) => collected).length,
  };
}
