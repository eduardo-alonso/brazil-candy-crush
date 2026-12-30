// Lives and coins of the player. Survives closing the app.

import { useSyncExternalStore } from 'react';

import { LEVELS_PER_STATE } from './levels';
import { getStars } from './saved-progress';
import './storage';

const KEY = 'bolsa';
export const MAX_LIVES = 5;
/** Time for one life to come back. */
const LIFE_MS = 30 * 60 * 1000;
/** Coins of a new player, and what each finished state brings. */
const FIRST_COINS = 50;
export const STATE_COINS = 10;
/** Coins that one more of a power costs. */
export const POWER_PRICE = 5;

export type Purse = {
  lives: number;
  coins: number;
  /** Seconds until the next life, or 0 with all of them. */
  wait: number;
};

type Saved = {
  lives: number;
  coins: number;
  /** When the life on its way started to come back. */
  since: number | null;
};

const NEW: Purse = { lives: MAX_LIVES, coins: FIRST_COINS, wait: 0 };

let saved: Saved | null = null;
/** What the screens see. A new object only when something in it changes. */
let purse = NEW;
const listeners = new Set<() => void>();

const whole = (value: unknown, most: number) =>
  typeof value === 'number' && value >= 0 ? Math.min(Math.floor(value), most) : null;

function load(): Saved {
  // Who had already finished states before there were coins gets theirs too.
  const coins = FIRST_COINS + Math.floor(getStars().length / LEVELS_PER_STATE) * STATE_COINS;
  const fresh = { lives: MAX_LIVES, coins, since: null };
  try {
    const found = JSON.parse(globalThis.localStorage.getItem(KEY) ?? 'null');
    if (!found) return fresh;
    return {
      lives: whole(found.lives, MAX_LIVES) ?? MAX_LIVES,
      coins: whole(found.coins, Number.MAX_SAFE_INTEGER) ?? coins,
      since: whole(found.since, Number.MAX_SAFE_INTEGER),
    };
  } catch {
    return fresh;
  }
}

/** Gives back the lives whose time has come. */
function settle({ lives, coins, since }: Saved): Saved {
  if (lives >= MAX_LIVES) return { lives: MAX_LIVES, coins, since: null };
  const now = Date.now();
  // A clock set back must not make the wait longer.
  const start = since === null ? now : Math.min(since, now);
  const back = Math.floor((now - start) / LIFE_MS);
  if (lives + back >= MAX_LIVES) return { lives: MAX_LIVES, coins, since: null };
  return { lives: lives + back, coins, since: start + back * LIFE_MS };
}

function write(next: Saved) {
  const before = saved;
  saved = next;
  const { lives, coins, since } = next;
  const wait = since === null ? 0 : Math.max(Math.ceil((since + LIFE_MS - Date.now()) / 1000), 1);
  if (before?.lives !== lives || before.coins !== coins || before.since !== since) {
    try {
      globalThis.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Still counts until the app closes.
    }
  }
  if (purse.lives === lives && purse.coins === coins && purse.wait === wait) return;
  purse = { lives, coins, wait };
  listeners.forEach((listener) => listener());
}

const current = () => settle(saved ?? load());
const refresh = () => write(current());

export function getPurse() {
  if (!saved) refresh();
  return purse;
}

/** The first move of a level takes a life, and pays for the powers taken into it. */
export function startAttempt(powers: number) {
  const now = current();
  write(
    settle({
      ...now,
      lives: Math.max(now.lives - 1, 0),
      coins: Math.max(now.coins - powers * POWER_PRICE, 0),
      since: now.since ?? Date.now(),
    }),
  );
}

/** Winning brings the life back. */
export function returnLife() {
  const now = current();
  write(settle({ ...now, lives: now.lives + 1 }));
}

export function addCoins(count: number) {
  const now = current();
  write({ ...now, coins: now.coins + count });
}

let clock: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  refresh();
  clock ??= setInterval(refresh, 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(clock);
    clock = undefined;
  };
}

const ignore = () => () => {};

/** Lives and coins, with the wait ticking while `active`. */
export function usePurse(active = true) {
  return useSyncExternalStore(active ? subscribe : ignore, getPurse, () => NEW);
}
