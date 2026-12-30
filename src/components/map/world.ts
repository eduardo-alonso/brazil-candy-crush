// The land the map shows, and how it is seen: a tilted ground that rolls over a crest.
// Distances are in units of the ground; at the bottom of the screen one unit is `unit` points.
// Everything here also runs on the UI thread, so every function is a worklet.

import { LAST_LEVEL, LEVELS_PER_STATE as REGION_LEVELS, STATE_COUNT } from '@/game/levels';

const LEVEL_GAP = 210;
/** Extra ground between two states. */
const BORDER_GAP = 110;
export const REGION = REGION_LEVELS * LEVEL_GAP + BORDER_GAP;
/** Moves the borders halfway between the last level of a state and the first of the next. */
export const BORDER_BACK = -50;

export type View = {
  width: number;
  height: number;
  /** Points per unit of ground at the bottom of the screen. */
  unit: number;
  /** Height on the screen where the ground would vanish. It is above the screen. */
  vanish: number;
  /** Scale of things on the crest, the last ground in sight. */
  crest: number;
  /** Distance at which things look half the size. */
  half: number;
  /** How much lower the ground is at the sides, in points. */
  dome: number;
};

const CREST_AT = 0.3;
const VANISH_AT = -0.15;
const PITCH = 0.72;
/** Where the level in focus stays on the screen. */
const FOCUS_AT = 0.64;
/** Where level 1 stays when the map is all the way down. */
const FIRST_AT = 0.83;

export function createView(width: number, height: number): View {
  const unit = Math.min(width, height * 0.56) / 375;
  const vanish = height * VANISH_AT;
  const reach = height - vanish;
  return {
    width,
    height,
    unit,
    vanish,
    crest: (height * CREST_AT - vanish) / reach,
    half: reach / (PITCH * unit),
    dome: 12 * unit,
  };
}

/** The path swings from side to side. The ground shader has the same formula. */
export function pathX(z: number) {
  'worklet';
  return 104 * Math.sin(z * 0.00628) + 22 * Math.sin(z * 0.00233 + 1);
}

export function levelZ(level: number) {
  'worklet';
  return level * LEVEL_GAP + Math.floor((level - 1) / REGION_LEVELS) * BORDER_GAP;
}

/** The last level at or before a distance. */
export function levelAt(z: number) {
  'worklet';
  const region = Math.floor(z / REGION);
  const inside = Math.floor((z - region * REGION) / LEVEL_GAP);
  return Math.min(region * REGION_LEVELS + Math.min(inside, REGION_LEVELS), LAST_LEVEL);
}

export function scaleAt(view: View, ahead: number) {
  'worklet';
  return 1 / (1 + ahead / view.half);
}

/** Distance ahead of the camera for a scale. */
export function aheadOf(view: View, scale: number) {
  'worklet';
  return view.half * (1 / scale - 1);
}

/** The state a distance is in, starting at 0. */
export function regionAt(z: number) {
  'worklet';
  return Math.min(Math.max(Math.floor((z + BORDER_BACK) / REGION), 0), STATE_COUNT - 1);
}

export type Spot = { x: number; y: number; scale: number };

/** Where a point of the ground is on the screen. Past the crest, it sinks behind the hill. */
export function project(view: View, camera: number, x: number, z: number): Spot {
  'worklet';
  const ahead = z - camera;
  const scale = scaleAt(view, ahead);
  const middle = view.width / 2;
  const left = middle + x * scale * view.unit;
  const side = (left - middle) / middle;
  const crestAhead = aheadOf(view, view.crest);
  const seen = Math.max(scale, view.crest);
  const sunk = Math.max(0, ahead - crestAhead) * 0.15 * view.unit;
  return {
    x: left,
    y: view.vanish + (view.height - view.vanish) * seen + view.dome * side * side + sunk,
    scale: scale * view.unit,
  };
}

/** Camera position that shows a level at a height of the screen, from 0 to 1. */
function cameraWith(view: View, level: number, height: number) {
  'worklet';
  const scale = (view.height * height - view.vanish) / (view.height - view.vanish);
  return levelZ(level) - aheadOf(view, scale);
}

/** The map starts with level 1 near the bottom of the screen, and there is nothing below it. */
export function lowestCamera(view: View) {
  'worklet';
  return cameraWith(view, 1, FIRST_AT);
}

/** Camera position that puts a level in the middle of the action. */
export function cameraFor(view: View, level: number) {
  'worklet';
  return Math.max(cameraWith(view, level, FOCUS_AT), lowestCamera(view));
}

/** The state the player is looking at. */
export function regionInView(view: View, camera: number) {
  'worklet';
  const scale = (view.height * FOCUS_AT - view.vanish) / (view.height - view.vanish);
  return regionAt(camera + aheadOf(view, scale));
}

/** How far the map scrolls: from level 1 to the end of the trip, so the next states can be seen. */
export function cameraLimits(view: View): [number, number] {
  return [lowestCamera(view), cameraFor(view, LAST_LEVEL)];
}

/** Half the size of a level button, in units. */
export const BUTTON_RADIUS = { x: 55, y: 46 };
/** The face of the button is a bit above the ground. */
export const BUTTON_LIFT = 23;

/** The level under a finger, or 0. */
export function levelUnder(view: View, camera: number, x: number, y: number) {
  'worklet';
  const first = Math.max(1, levelAt(camera - 200));
  const last = levelAt(camera + aheadOf(view, view.crest));
  let best = 0;
  let nearest = 1.3;
  for (let level = first; level <= last; level++) {
    const z = levelZ(level);
    const spot = project(view, camera, pathX(z), z);
    const dx = (x - spot.x) / (BUTTON_RADIUS.x * spot.scale);
    const dy = (y - spot.y + BUTTON_LIFT * spot.scale) / (BUTTON_RADIUS.y * spot.scale);
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < nearest) {
      nearest = distance;
      best = level;
    }
  }
  return best;
}

/** Same number from 0 to 1 every time for the same seed: the land never changes. */
export function chance(seed: number) {
  'worklet';
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}
