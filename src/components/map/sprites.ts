type Sprite = {
  /** Left, top, width and height in pecas.webp. */
  source: [number, number, number, number];
  /** Width on the ground, in units. */
  width: number;
  /** Which part of the picture touches the ground: across and down, from 0 to 1. */
  foot: [number, number];
};

/** Things drawn over the ground of the map. */
export const SPRITES = {
  done: { source: [12, 408, 264, 250], width: 130, foot: [0.5, 0.6] },
  current: { source: [288, 408, 264, 250], width: 130, foot: [0.5, 0.6] },
  locked: { source: [564, 408, 264, 250], width: 130, foot: [0.5, 0.6] },
  rays: { source: [12, 12, 384, 384], width: 240, foot: [0.5, 0.5] },
  halo: { source: [408, 12, 256, 256], width: 200, foot: [0.5, 0.5] },
  ring: { source: [676, 12, 256, 256], width: 100, foot: [0.5, 0.5] },
  marker: { source: [12, 670, 180, 226], width: 68, foot: [0.5, 0.95] },
  star: { source: [204, 670, 200, 200], width: 35, foot: [0.5, 0.5] },
  spark: { source: [416, 670, 96, 96], width: 26, foot: [0.5, 0.5] },
} satisfies Record<string, Sprite>;

/** The face in the marker: the middle and radius of its circle, as parts of the width of the picture. */
export const MARKER_FACE = { x: 0.5, y: 0.508, radius: 0.302 };

export type SpriteName = keyof typeof SPRITES;
export const SPRITE_NAMES = Object.keys(SPRITES) as SpriteName[];
