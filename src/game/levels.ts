// What a level asks for and how a move is scored. Pure, like the engine.

import { KINDS, type Step } from './engine';

/** Tools the player can use on the board without spending a move. */
export type Booster = 'shuffle' | 'smash' | 'bomb' | 'row' | 'col';

/** In the order of the buttons, with how many of each a level starts with. */
export const BOOSTERS: { type: Booster; count: number }[] = [
  { type: 'smash', count: 4 },
  { type: 'col', count: 2 },
  { type: 'bomb', count: 1 },
  { type: 'shuffle', count: 1 },
  { type: 'row', count: 3 },
];

/** The map is a trip through the states of Brazil, the capital included. */
export const STATE_COUNT = 27;
export const LEVELS_PER_STATE = 5;
export const LAST_LEVEL = STATE_COUNT * LEVELS_PER_STATE;

/** Where the three stars stand along the score bar. */
export const STARS = [0.32, 0.67, 0.92];

export type Level = {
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
  /** Same order as BOOSTERS. */
  boosters: number[];
};

/** Every level asks for a bit more, until it settles at a hard but fair pace. */
export function getLevel(level: number): Level {
  const step = Math.min(level - 1, 12);
  return {
    moves: 20 - Math.floor(step / 4),
    goal: { kind: (level * 2 + 1) % KINDS, count: 20 + step },
    fullScore: 9000 + step * 250,
  };
}

/** `extra` are the powers picked before the level: one more of each. */
export function startOf(level: number, extra: Booster[] = []): Progress {
  const { moves, goal } = getLevel(level);
  return {
    level,
    moves,
    left: goal.count,
    score: 0,
    boosters: BOOSTERS.map(({ type, count }) => count + (extra.includes(type) ? 1 : 0)),
  };
}

/** Reaching the goal is always worth one star; the score brings the others. */
export function starsOf({ level, score }: Progress): number {
  const filled = score / getLevel(level).fullScore;
  return Math.max(1, STARS.filter((at) => filled >= at).length);
}

const CANDY_POINTS = 20;
const SPECIAL_POINTS = { row: 100, col: 100, bomb: 200 };
/** What each move left over is worth when the goal is reached. */
export const SPARE_MOVE_POINTS = 250;

/** `chain` is 1 for the player's own move and grows with every chain reaction. */
export function scoreStep(step: Step, chain: number): number {
  const made = step.created.reduce((sum, { piece }) => sum + SPECIAL_POINTS[piece.special ?? 'row'], 0);
  return step.cleared.length * CANDY_POINTS * chain + made;
}

export function applyStep(progress: Progress, step: Step, chain: number): Progress {
  const { kind } = getLevel(progress.level).goal;
  const broken = step.cleared.filter((candy) => candy.kind === kind).length;
  return {
    ...progress,
    score: progress.score + scoreStep(step, chain),
    left: Math.max(0, progress.left - broken),
  };
}
