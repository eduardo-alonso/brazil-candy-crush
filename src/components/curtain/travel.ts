// Changing screens behind the curtain: it closes, the screen changes unseen, and it opens again.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

export type Phase = 'open' | 'closing' | 'closed' | 'opening';

/** Time to see the candies hop, and for a fast screen to settle. */
const SHOWN_MS = 750;
/** A screen that never says it is ready does not keep the curtain closed. */
const PATIENCE_MS = 4000;

let phase: Phase = 'open';
let leave: (() => void) | null = null;
let closedAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const waiting = new Set<() => void>();

function enter(next: Phase) {
  phase = next;
  listeners.forEach((listener) => listener());
}

export const getPhase = () => phase;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Closes the curtain and then changes screens. Ignored while another change is going on. */
export function travel(change: () => void) {
  if (phase !== 'open') return;
  leave = change;
  enter('closing');
}

/** The curtain covers everything now. */
export function curtainClosed() {
  if (phase !== 'closing') return;
  closedAt = Date.now();
  enter('closed');
  timer = setTimeout(open, PATIENCE_MS);
  leave?.();
  leave = null;
}

function open() {
  clearTimeout(timer);
  if (phase !== 'closed') return;
  enter('opening');
  const ready = [...waiting];
  waiting.clear();
  ready.forEach((callback) => callback());
}

/** The curtain is out of the way. */
export function curtainOpened() {
  if (phase === 'opening') enter('open');
}

/** The new screen has everything it needs to be seen. */
function screenReady() {
  if (phase !== 'closed') return;
  clearTimeout(timer);
  timer = setTimeout(open, Math.max(SHOWN_MS - (Date.now() - closedAt), 0));
}

/** Tells the curtain that this screen can be seen, each time it comes to the front. */
export function useScreenReady(ready: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (ready) screenReady();
    }, [ready]),
  );
}

/** Runs when the curtain starts to open, or at once if there is none. Returns how to give up. */
export function whenSeen(callback: () => void) {
  if (phase === 'open' || phase === 'opening') {
    callback();
    return () => {};
  }
  waiting.add(callback);
  return () => {
    waiting.delete(callback);
  };
}

/** The back button of Android goes through the curtain too. */
export function useBackButton(onBack: () => void) {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => back.remove();
    }, [onBack]),
  );
}

/** Forgets a trip left half way when the whole app reloads its screens. */
export function useCurtainReset() {
  useEffect(
    () => () => {
      clearTimeout(timer);
      phase = 'open';
      leave = null;
      waiting.clear();
    },
    [],
  );
}
