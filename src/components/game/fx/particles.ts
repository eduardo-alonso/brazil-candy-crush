// Turns one step of the game into particles. The look follows classic match-3 layering: a white
// flash that is gone in a fifth of a second, a ring that widens and thins, candy shards that fly
// and fall, and small stars that outlive everything else.

import { BOMB_FUSE_MS, KINDS, type Blast, type Pos, type Step } from '@/game/engine';
import { CLEAR_MS } from '@/game/timing';

/** Regions of efeitos.webp: x, y, width, height. The first 30 are 6 shards for each candy kind. */
export const SPRITES: [number, number, number, number][] = [
  ...Array.from({ length: 30 }, (_, i): [number, number, number, number] => [
    (i % 6) * 96,
    Math.floor(i / 6) * 96,
    96,
    96,
  ]),
  [0, 480, 192, 192],
  [192, 480, 192, 192],
  [384, 480, 192, 192],
  [576, 480, 192, 192],
  [768, 480, 192, 192],
  [0, 672, 96, 96],
  [96, 672, 96, 96],
  [192, 672, 192, 96],
];
const SHARDS_PER_KIND = 6;
const GLOW = 30;
const BUBBLE = 31;
const RING = 32;
const FLARE = 33;
const PUFF = 34;
const STAR = 35;
const DOT = 36;
const STREAK = 37;

/** Tint rows built by the canvas: white, then per kind its glow, a pale and a dark version. */
export const WHITE = 0;
export const glowTint = (kind: number) => 1 + kind * 3;
export const paleTint = (kind: number) => 2 + kind * 3;
export const darkTint = (kind: number) => 3 + kind * 3;

/** How size and opacity evolve over a particle's life. */
export const Mode = { Shard: 0, Expand: 1, Twinkle: 2, Steady: 3, Charge: 4 } as const;

/** Particles are packed in flat arrays: they cross to the UI thread, and numbers are cheap. */
export const STRIDE = 16;
export const BEAM_STRIDE = 8;
/** How long a beam takes to cross one cell. */
export const BEAM_CELL_MS = 26;

export type Batch = {
  solid: number[];
  light: number[];
  beams: number[];
  /** In ms, when nothing is left to draw. */
  end: number;
  /** Frame time of the first draw, or -1 before it. */
  startedAt: number;
};

type Particle = {
  sprite: number;
  tint?: number;
  delay: number;
  life: number;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  gravity?: number;
  drag?: number;
  size: number;
  endSize?: number;
  mode: number;
  rotation?: number;
  spin?: number;
  opacity?: number;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;

/** All distances are in cells and times in ms; velocities are in cells per second. */
export function createBatch(step: Step): Batch {
  const batch: Batch = { solid: [], light: [], beams: [], end: 0, startedAt: -1 };

  const add = (layer: number[], p: Particle) => {
    layer.push(
      p.sprite, p.tint ?? WHITE, p.delay, p.life, p.x, p.y, p.vx ?? 0, p.vy ?? 0,
      p.gravity ?? 0, p.drag ?? 0, p.size, p.endSize ?? p.size, p.mode,
      p.rotation ?? 0, p.spin ?? 0, p.opacity ?? 1,
    );
    batch.end = Math.max(batch.end, p.delay + p.life);
  };
  const [rows, cols] = [step.grid.length, step.grid[0].length];
  const solid = (p: Particle) => add(batch.solid, p);
  const light = (p: Particle) => add(batch.light, p);

  const shards = (
    at: { x: number; y: number },
    kind: number,
    count: number,
    delay: number,
    speed: [number, number],
    size: [number, number],
  ) => {
    const turn = Math.random() * TAU;
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * TAU + random(-0.35, 0.35);
      const v = random(...speed);
      solid({
        // A colour bomb is made of all of them.
        sprite: (kind < KINDS ? kind : i % KINDS) * SHARDS_PER_KIND + Math.floor(Math.random() * SHARDS_PER_KIND),
        delay: delay + random(0, 25),
        life: random(480, 760),
        x: at.x + Math.cos(angle) * 0.15,
        y: at.y + Math.sin(angle) * 0.15,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 1.6,
        gravity: 15,
        drag: 3.4,
        size: random(...size),
        mode: Mode.Shard,
        rotation: random(0, TAU),
        spin: random(-11, 11),
      });
    }
  };

  const stars = (at: { x: number; y: number }, count: number, delay: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const angle = random(0, TAU);
      const distance = Math.sqrt(Math.random()) * spread;
      light({
        sprite: STAR,
        delay: delay + random(20, 220),
        life: random(300, 620),
        x: at.x + Math.cos(angle) * distance,
        y: at.y + Math.sin(angle) * distance,
        vx: Math.cos(angle) * 0.7,
        vy: Math.sin(angle) * 0.7,
        gravity: 1.2,
        size: random(0.32, 0.72),
        mode: Mode.Twinkle,
        rotation: random(-0.3, 0.3),
      });
    }
  };

  const lineBlast = (blast: Blast) => {
    const horizontal = blast.type === 'row';
    const x = blast.col + 0.5;
    const y = blast.row + 0.5;
    const along = horizontal ? x : y;
    const across = horizontal ? y : x;
    const width = blast.radius * 2 + 1;
    const length = horizontal ? cols : rows;
    batch.beams.push(horizontal ? 1 : 0, along, across, width, blast.start, glowTint(blast.kind), paleTint(blast.kind), length);
    batch.end = Math.max(batch.end, blast.start + BEAM_MS);

    light({ sprite: GLOW, delay: blast.start, life: 260, x, y, size: 2, endSize: 3 + width, mode: Mode.Expand, opacity: 1 / width });
    light({ sprite: FLARE, delay: blast.start, life: 340, x, y, size: 1.6, endSize: 3.2 + width, mode: Mode.Expand, spin: 2 });

    // Comets racing to both ends, one for each line covered.
    const speed = 1000 / BEAM_CELL_MS;
    for (let lane = -blast.radius; lane <= blast.radius; lane++) {
      for (const direction of [-1, 1]) {
        const distance = direction > 0 ? length - along + 1 : along + 1;
        const comet = {
          delay: blast.start,
          life: (distance / speed) * 1000,
          x: horizontal ? x : x + lane,
          y: horizontal ? y + lane : y,
          vx: horizontal ? direction * speed : 0,
          vy: horizontal ? 0 : direction * speed,
          mode: Mode.Steady,
          rotation: horizontal ? (direction > 0 ? 0 : Math.PI) : (direction * Math.PI) / 2,
        };
        light({ ...comet, sprite: STREAK, size: 3.4 });
        light({ ...comet, sprite: GLOW, size: 1.9, opacity: width > 1 ? 0.6 : 1 });
      }
    }
    for (let i = 0; i < 12 * width; i++) {
      const spot = random(0, length);
      const side = random(-width / 2, width / 2);
      const direction = spot < along ? -1 : 1;
      const v = direction * random(4, 11);
      light({
        sprite: STREAK,
        tint: Math.random() < 0.5 ? WHITE : paleTint(blast.kind),
        delay: blast.start + Math.abs(spot - along) * BEAM_CELL_MS + random(0, 120),
        life: random(220, 420),
        x: horizontal ? spot : across + side,
        y: horizontal ? across + side : spot,
        vx: horizontal ? v : 0,
        vy: horizontal ? 0 : v,
        drag: 3,
        size: random(0.7, 1.5),
        mode: Mode.Shard,
        rotation: horizontal ? (direction > 0 ? 0 : Math.PI) : (direction * Math.PI) / 2,
      });
    }
  };

  const bombBlast = (blast: Blast) => {
    const x = blast.col + 0.5;
    const y = blast.row + 0.5;
    const reach = blast.radius * 2 + 1;
    const { start, kind } = blast;

    light({
      sprite: GLOW, tint: glowTint(kind), delay: Math.max(0, start - BOMB_FUSE_MS), life: BOMB_FUSE_MS,
      x, y, size: 1, endSize: reach, mode: Mode.Charge,
    });
    light({ sprite: GLOW, delay: start, life: 190, x, y, size: reach * 0.8, endSize: reach + 2, mode: Mode.Expand, opacity: 0.8 });
    light({ sprite: FLARE, tint: paleTint(kind), delay: start, life: 340, x, y, size: 2, endSize: reach + 3.4, mode: Mode.Expand, spin: 1.5 });
    light({ sprite: RING, tint: paleTint(kind), delay: start, life: 420, x, y, size: 0.6, endSize: reach + 2.2, mode: Mode.Expand });
    light({ sprite: RING, tint: glowTint(kind), delay: start + 80, life: 460, x, y, size: 0.4, endSize: reach + 1.2, mode: Mode.Expand });

    // The fireball cools from pale to dark, from the middle outwards.
    const tints = [darkTint(kind), glowTint(kind), paleTint(kind)];
    tints.forEach((tint, layer) => {
      const count = 5 + blast.radius * 3;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * TAU + layer + random(-0.3, 0.3);
        const v = (3 - layer) * random(1.1, 2) * (0.6 + blast.radius * 0.5);
        solid({
          sprite: PUFF,
          tint,
          delay: start + (2 - layer) * 35,
          life: random(360, 480) + (2 - layer) * 110,
          x: x + Math.cos(angle) * 0.25 * (3 - layer),
          y: y + Math.sin(angle) * 0.25 * (3 - layer),
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v - 0.4,
          drag: 3.5,
          size: 0.7,
          endSize: random(1.3, 1.9) + blast.radius * 0.35,
          mode: Mode.Expand,
          rotation: random(0, TAU),
          spin: random(-1.5, 1.5),
          opacity: 0.85,
        });
      }
    });
    shards({ x, y }, kind, 12 + blast.radius * 6, start, [5, 9 + blast.radius * 4], [0.36, 0.66]);

    const sparks = 12 + blast.radius * 4;
    for (let i = 0; i < sparks; i++) {
      const angle = (i / sparks) * TAU + random(-0.12, 0.12);
      const v = random(9, 15) + blast.radius * 3;
      light({
        sprite: STREAK, tint: i % 2 ? WHITE : paleTint(kind), delay: start, life: random(280, 440), x, y,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, drag: 4.5,
        size: random(1, 1.8), mode: Mode.Shard, rotation: angle,
      });
    }
    stars({ x, y }, 10 + blast.radius * 5, start + 60, reach * 0.75);
  };

  /** Rings of every colour, and a ray of light to each candy it goes after. */
  const colorBlast = (blast: Blast) => {
    const x = blast.col + 0.5;
    const y = blast.row + 0.5;
    const { start } = blast;
    light({ sprite: GLOW, delay: start, life: 420, x, y, size: 2, endSize: 6, mode: Mode.Expand });
    light({ sprite: FLARE, delay: start, life: 620, x, y, size: 2, endSize: 6.5, mode: Mode.Expand, spin: 3 });
    for (let kind = 0; kind <= KINDS; kind++) {
      light({ sprite: RING, tint: glowTint(kind), delay: start + kind * 45, life: 480, x, y, size: 0.5, endSize: 6 + kind, mode: Mode.Expand });
    }
    for (const { row, col, kind, delay } of step.cleared) {
      if (blast.radius === 0 && kind !== blast.kind) continue;
      const [dx, dy] = [col + 0.5 - x, row + 0.5 - y];
      const life = Math.max(delay - start, 60);
      const ray = {
        delay: start, life, x, y, vx: (dx / life) * 1000, vy: (dy / life) * 1000,
        mode: Mode.Steady, rotation: Math.atan2(dy, dx),
      };
      light({ ...ray, sprite: STREAK, tint: paleTint(kind), size: 2.2 });
      light({ ...ray, sprite: GLOW, tint: glowTint(kind), size: 1.3 });
    }
    stars({ x, y }, 14, start + 40, 2);
  };

  if (step.combo) {
    const x = step.combo.col + 0.5;
    const y = step.combo.row + 0.5;
    const { kind } = step.combo;
    const windup = Math.min(...step.blasts.map((blast) => blast.start));
    light({ sprite: GLOW, tint: glowTint(kind), delay: 0, life: windup, x, y, size: 1.5, endSize: 6, mode: Mode.Charge });
    // Light pulled into the giant candy.
    for (let i = 0; i < 22; i++) {
      const angle = random(0, TAU);
      const distance = random(2.4, 4);
      const life = random(170, 260);
      const v = -distance / (life / 1000);
      light({
        sprite: STREAK, tint: i % 2 ? WHITE : paleTint(kind), delay: random(0, Math.max(0, windup - life)), life,
        x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        size: 1.5, mode: Mode.Charge, rotation: angle + Math.PI,
      });
    }
  }

  const play = { row: lineBlast, col: lineBlast, bomb: bombBlast, color: colorBlast };
  step.blasts.forEach((blast) => play[blast.type](blast));

  // Many candies at once need fewer pieces and less light each: light adds up, and would hide the
  // colours behind plain white.
  const crowded = step.cleared.length > 16;
  const glare = step.blasts.length > 0 ? 0.4 : 1;
  for (const { row, col, kind, special, delay, mergeTo, collected } of step.cleared) {
    // The two candies of a combo turn into the giant one instead of breaking.
    if (step.combo && special && delay === 0) continue;
    const at = { x: col + 0.5, y: row + 0.5 };
    if (collected) {
      // It leaves in one piece: just a sparkle where it was.
      light({ sprite: GLOW, tint: glowTint(kind), delay, life: 360, ...at, size: 1.2, endSize: 2.1, mode: Mode.Expand, opacity: glare });
      stars(at, crowded ? 2 : 4, delay, 0.6);
      continue;
    }
    if (mergeTo) {
      trail(at, mergeTo, kind);
      continue;
    }
    const pop = delay + CLEAR_MS * 0.25;
    solid({ sprite: BUBBLE, tint: paleTint(kind), delay, life: 300, ...at, size: 0.7, endSize: 1.45, mode: Mode.Expand });
    light({ sprite: GLOW, tint: glowTint(kind), delay: pop, life: 300, ...at, size: 1.5, endSize: 2.5, mode: Mode.Expand, opacity: glare });
    light({ sprite: GLOW, delay: pop, life: 150, ...at, size: 0.9, endSize: 1.5, mode: Mode.Expand, opacity: glare });
    shards(at, kind, crowded ? 5 : 8, pop, [2.6, 5.6], [0.26, 0.48]);
    stars(at, crowded ? 2 : 4, pop, 0.8);
    for (let i = 0; i < (crowded ? 2 : 5); i++) {
      const angle = random(0, TAU);
      const v = random(3, 7);
      solid({
        sprite: DOT, tint: i % 2 ? glowTint(kind) : paleTint(kind), delay: pop, life: random(320, 560), ...at,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 1.5, gravity: 14, drag: 3,
        size: random(0.1, 0.2), mode: Mode.Shard,
      });
    }
  }

  function trail(from: { x: number; y: number }, target: Pos, kind: number) {
    const to = { x: target.col + 0.5, y: target.row + 0.5 };
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      light({
        sprite: GLOW, tint: glowTint(kind), delay: 20 + i * 32, life: 260,
        x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t,
        size: 1.3, endSize: 0.5, mode: Mode.Expand, opacity: 0.8,
      });
    }
  }

  for (const { row, col, piece } of step.created) {
    const at = { x: col + 0.5, y: row + 0.5 };
    const born = CLEAR_MS * 0.6;
    light({ sprite: GLOW, delay: born, life: 240, ...at, size: 1.6, endSize: 3, mode: Mode.Expand });
    light({ sprite: GLOW, tint: glowTint(piece.kind), delay: born, life: 620, ...at, size: 2.4, endSize: 3.2, mode: Mode.Expand });
    light({ sprite: FLARE, tint: paleTint(piece.kind), delay: born, life: 640, ...at, size: 2.2, endSize: 3.8, mode: Mode.Expand, spin: 2.4 });
    light({ sprite: RING, tint: paleTint(piece.kind), delay: born, life: 420, ...at, size: 0.6, endSize: 2.7, mode: Mode.Expand });
    shards(at, piece.kind, 12, born, [4, 7.5], [0.28, 0.5]);
    stars(at, 9, born + 40, 1.3);
  }

  return batch;
}

/** Beam timeline: it shoots out, holds, then narrows away. */
export const BEAM_HOLD_MS = 300;
export const BEAM_MS = 560;
