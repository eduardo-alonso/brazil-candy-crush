// The shape of the board of each level. Pure, like the engine.

/** Rows of cells: true where there is a candy, false where the board has a hole. */
export type Shape = boolean[][];

/** Where a cell is, counting from each side of the board. */
type Spot = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Distance to the nearest side, and the largest it gets, which is the middle. */
  v: number;
  h: number;
  midV: number;
  midH: number;
};

/** Which cells each kind of board leaves out. */
const CUTS: ((at: Spot) => boolean)[] = [
  // Rounded corners.
  ({ v, h }) => v + h < 1,
  // Whole.
  () => false,
  // House: the roof is cut on both sides.
  ({ top, h }) => top + h < 2,
  // Octagon.
  ({ v, h }) => v + h < 2,
  // Ring.
  ({ v, h, midV, midH }) => v === midV && h === midH,
  // Heart.
  ({ top, bottom, h, midH }) => (top === 0 && (h === midH || h === 0)) || bottom + h < 2,
  // Cross.
  ({ v, h }) => v < 2 && h < 2,
  // Bites on the sides.
  ({ v, h, midV }) => h === 0 && v === midV,
  // Two eyes.
  ({ v, h, midV }) => h === 1 && v === midV,
  // Cup.
  ({ bottom, h }) => bottom < 2 && h < 2,
  // Slanted to one side.
  ({ top, bottom, left, right }) => top + left < 2 || bottom + right < 2,
  // Four windows.
  ({ v, h }) => v === 1 && h === 1,
  // Bites above and below.
  ({ v, h, midH }) => v === 0 && h === midH,
  // Bottle.
  ({ top, h }) => top < 2 && h < 2,
  // Pedestal: only the first and the last row reach the sides.
  ({ v, h }) => h === 0 && v > 0,
  // Lightning: two opposite corners are missing.
  ({ top, bottom, left, right }) => (top < 2 && right < 2) || (bottom < 2 && left < 2),
  // Crown.
  ({ top, h, midH }) => top === 0 && h > 0 && h < midH,
  // Ring with no corners.
  ({ v, h, midV, midH }) => v + h < 1 || (v === midV && h === midH),
  // Drop: narrow at the bottom.
  ({ bottom, h }) => bottom + h < 3,
  // Slanted to the other side.
  ({ top, bottom, left, right }) => top + right < 2 || bottom + left < 2,
];

/** Rows and columns. Each one comes with every kind of cut, so no two levels share a board. */
const SIZES = [
  [7, 7],
  [8, 8],
  [7, 6],
  [8, 7],
  [6, 6],
  [7, 8],
  [8, 6],
  [6, 8],
  [6, 7],
];

/** The two lists have no common divisor: they only line up again after 180 levels. */
export function boardOf(level: number): Shape {
  const n = level - 1;
  const cut = CUTS[n % CUTS.length];
  const [rows, cols] = SIZES[n % SIZES.length];
  const middle = (count: number) => Math.floor((count - 1) / 2);
  return Array.from({ length: rows }, (_, top) =>
    Array.from({ length: cols }, (_, left) => {
      const bottom = rows - 1 - top;
      const right = cols - 1 - left;
      const [v, h] = [Math.min(top, bottom), Math.min(left, right)];
      return !cut({ top, bottom, left, right, v, h, midV: middle(rows), midH: middle(cols) });
    }),
  );
}

export const cellCount = (shape: Shape) => shape.flat().filter(Boolean).length;
