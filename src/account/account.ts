// The Google account the player connected: only the name and the photo, kept on the device.

import { useSyncExternalStore } from 'react';

import '@/game/storage';

export type Account = {
  name: string;
  /** Address of the photo, or null for who has none. */
  photo: string | null;
};

const KEY = 'conta';
/** Google gives small photos unless asked for a bigger one, at the end of the address. */
const PHOTO_SIZE = 256;

/** Undefined until it is read. */
let account: Account | null | undefined;
const listeners = new Set<() => void>();

function getAccount(): Account | null {
  if (account !== undefined) return account;
  account = null;
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(KEY) ?? 'null');
    if (typeof saved?.name === 'string') {
      account = { name: saved.name, photo: typeof saved.photo === 'string' ? saved.photo : null };
    }
  } catch {
    // Storage may be off: the player then connects again.
  }
  return account;
}

function setAccount(next: Account | null) {
  account = next;
  try {
    if (next) globalThis.localStorage.setItem(KEY, JSON.stringify(next));
    else globalThis.localStorage.removeItem(KEY);
  } catch {
    // Still counts until the app closes.
  }
  listeners.forEach((listener) => listener());
}

export function saveAccount({ name, photo }: Account) {
  setAccount({ name, photo: photo && photo.replace(/=s\d+(-c)?$/, `=s${PHOTO_SIZE}-c`) });
}

export const forgetAccount = () => setAccount(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useAccount = () => useSyncExternalStore(subscribe, getAccount, () => null);
