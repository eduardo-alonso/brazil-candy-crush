// The boosters: what they are, the level that opens each one, and how many the player has left.
// Survives closing the app.

import { useSyncExternalStore } from 'react';

import { getStars, nextLevel, useStars } from './saved-progress';
import './storage';

/** Picked before a level, and already on the board when it starts. */
export type StartBooster = 'color' | 'pair' | 'moves';
/** Used on the board during a level, without spending a move. */
export type Tool = 'smash' | 'switch' | 'brush' | 'ufo' | 'popper';
export type Booster = StartBooster | Tool;

/** In the order of the buttons. */
export const START_BOOSTERS: StartBooster[] = ['color', 'pair', 'moves'];
export const TOOLS: Tool[] = ['smash', 'switch', 'brush', 'ufo', 'popper'];

/** Reaching this level opens the booster. */
const OPENS_AT: Record<Booster, number> = {
  smash: 3,
  color: 5,
  switch: 7,
  pair: 9,
  brush: 11,
  moves: 13,
  ufo: 16,
  popper: 20,
};
/** How many of a booster come with opening it. */
const GIFT = 3;
/** What the extra moves add to a level. */
export const EXTRA_MOVES = 5;

const KEY = 'poderes';

type Stock = Partial<Record<Booster, number>>;
/** Boosters never used are missing: the whole gift is still there. */
let stock: Stock | null = null;
const NONE: Stock = {};
const listeners = new Set<() => void>();

function getStock(): Stock {
  if (stock) return stock;
  const found: Stock = {};
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(KEY) ?? '{}');
    for (const type of [...START_BOOSTERS, ...TOOLS]) {
      const count = saved?.[type];
      if (typeof count === 'number' && count >= 0) found[type] = Math.floor(count);
    }
  } catch {
    // Storage may be off: the boosters then come back when the app opens again.
  }
  stock = found;
  return found;
}

export type BoosterState = {
  /** The level that opens it, or null once it is open. */
  opensAt: number | null;
  count: number;
};

function stateOf(type: Booster, left: Stock, reached: number): BoosterState {
  if (reached < OPENS_AT[type]) return { opensAt: OPENS_AT[type], count: 0 };
  return { opensAt: null, count: left[type] ?? GIFT };
}

export const getCount = (type: Booster) => stateOf(type, getStock(), nextLevel(getStars())).count;

export function useBooster(type: Booster) {
  const left = useSyncExternalStore(subscribe, getStock, () => NONE);
  return stateOf(type, left, nextLevel(useStars()));
}

/** Uses one up. */
export function spendBooster(type: Booster) {
  stock = { ...getStock(), [type]: Math.max(getCount(type) - 1, 0) };
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(stock));
  } catch {
    // Still counts until the app closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
