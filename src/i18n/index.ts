// The language of the game. English until the player picks another one. Survives closing the app.

import { useSyncExternalStore } from 'react';

import '@/game/storage';
import { en, type Texts } from './en';
import { pt } from './pt';

const TEXTS = { en, pt } satisfies Record<string, Texts>;
export type Language = keyof typeof TEXTS;

/** Each language by its own name, in the order of the settings. */
export const LANGUAGES: [Language, string][] = [
  ['en', 'English'],
  ['pt', 'Português'],
];

const KEY = 'idioma';
let language: Language | null = null;
const listeners = new Set<() => void>();

function getLanguage(): Language {
  if (language) return language;
  language = 'en';
  try {
    const saved = globalThis.localStorage.getItem(KEY);
    if (saved === 'pt') language = saved;
  } catch {
    // Storage may be off, as in a private window.
  }
  return language;
}

export function setLanguage(next: Language) {
  language = next;
  try {
    globalThis.localStorage.setItem(KEY, next);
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

export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, (): Language => 'en');
export const useTexts = (): Texts => TEXTS[useLanguage()];

export type { Texts };
