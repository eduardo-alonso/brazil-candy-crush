// What the player prefers. Survives closing the app.

import './storage';

const HINTS_KEY = 'dicas';

export function getHintsOn() {
  try {
    return globalThis.localStorage.getItem(HINTS_KEY) !== 'nao';
  } catch {
    // Storage may be off, as in a private window.
    return true;
  }
}

export function saveHintsOn(on: boolean) {
  try {
    globalThis.localStorage.setItem(HINTS_KEY, on ? 'sim' : 'nao');
  } catch {
    // Still counts for the level being played.
  }
}
