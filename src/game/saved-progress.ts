// What the player has already won. Survives closing the app.

import { useSyncExternalStore } from 'react';

import { LAST_LEVEL, LEVELS_PER_STATE, STARS } from './levels';
import './storage';

const KEY = 'fases';
const NONE: number[] = [];

/** Best number of stars of each level won, starting at level 1. */
let stars: number[] | null = null;
const listeners = new Set<() => void>();

/** A level that was just won, for the map to celebrate. */
export type Win = { level: number; stars: number; /** Opened the next level. */ isNew: boolean; /** Finished a state for the first time. */ isStateDone: boolean };
let lastWin: Win | null = null;
/** A level that was just lost, for the map to offer it again. */
let lastLoss = 0;

export function getStars(): number[] {
  if (stars) return stars;
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage.getItem(KEY) ?? '[]');
    stars = (Array.isArray(saved) ? saved : [])
      .slice(0, LAST_LEVEL)
      .map((count) => Math.min(Math.max(Number(count) || 1, 1), STARS.length));
  } catch {
    // Storage may be off, as in a private window: the game then starts from level 1.
    stars = [];
  }
  return stars;
}

/** The level to play next. After the whole trip, it stays on the last one. */
export const nextLevel = (won: number[]) => Math.min(won.length + 1, LAST_LEVEL);

export function saveWin(level: number, count: number): Win | null {
  const before = getStars();
  // Levels open one at a time.
  if (level > nextLevel(before)) return null;
  const next = [...before];
  next[level - 1] = Math.max(count, before[level - 1] ?? 0);
  stars = next;
  const first = level > before.length;
  lastWin = {
    level,
    stars: next[level - 1],
    isNew: first && level < LAST_LEVEL,
    isStateDone: first && level % LEVELS_PER_STATE === 0,
  };
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still counts until the app closes.
  }
  listeners.forEach((listener) => listener());
  return lastWin;
}

export function saveLoss(level: number) {
  lastLoss = level;
}

/** Hands the last loss over once, or 0. */
export function takeLoss() {
  const level = lastLoss;
  lastLoss = 0;
  return level;
}

/** Hands the last win over once. */
export function takeWin(): Win | null {
  const win = lastWin;
  lastWin = null;
  return win;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useStars() {
  return useSyncExternalStore(subscribe, getStars, () => NONE);
}
