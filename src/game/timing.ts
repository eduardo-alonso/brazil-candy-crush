// Shared by the game loop (which waits) and the components (which animate).
export const SWAP_MS = 190;
export const CLEAR_MS = 270;
export const LAND_MS = 110;
export const SHUFFLE_MS = 500;
/** Between one spare move turning into points and the next. */
export const SPARE_MOVE_MS = 90;
/** How long the finished board stays on screen before the next one. */
export const LEVEL_PAUSE_MS = 700;

/** Constant gravity: time grows with the square root of the distance, in rows. */
export const fallMs = (rows: number) => 150 * Math.sqrt(Math.max(rows, 0));
