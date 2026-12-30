/** What the map has to show about the player. */
export type Journey = {
  /** Stars of each level won. */
  stars: number[];
  /** Level the marker stands on. */
  current: number;
  /** Level just won, to be celebrated, or 0. */
  won: number;
  /** The win opened a new level: the marker still has to hop to `current`. */
  isNew: boolean;
};

// When each part of the celebration happens, in ms.
export const STARS_AT = 350;
export const STAR_MS = 260;
export const HOP_AT = STARS_AT + STAR_MS * 3 + 150;
export const HOP_MS = 620;
export const OPEN_AT = HOP_AT + HOP_MS;
export const PARTY_MS = OPEN_AT + 900;
