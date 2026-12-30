// Shared by the game loop (which waits) and the components (which animate).
export const SWAP_MS = 190;
export const CLEAR_MS = 270;
export const LAND_MS = 110;
export const SHUFFLE_MS = 500;
/** Special candies made by a booster are seen for this long before anything else happens. */
export const PLANT_MS = 480;
/** Between one spare move turning into a striped candy and the next. */
export const SPARE_MOVE_MS = 130;
/** From the counter of moves to the candy that gets the stripes. */
export const SPARK_MS = 340;
/** From the board to the counter of the goal. */
export const FLY_MS = 640;
/** Candies collected together leave one by one, but the last must be gone before others fall. */
export const FLY_STEP_MS = 45;
export const FLY_SPREAD_MS = 200;
/** How long the words that open the end of a won level have the screen to themselves. */
export const PARTY_WORDS_MS = 1350;
/** How long the finished board stays on screen before the next one. */
export const LEVEL_PAUSE_MS = 700;

/** Constant gravity: time grows with the square root of the distance, in rows. */
export const fallMs = (rows: number) => 150 * Math.sqrt(Math.max(rows, 0));
