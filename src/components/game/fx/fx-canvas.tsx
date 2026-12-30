import {
  BlendMode,
  Canvas,
  createPicture,
  FilterMode,
  MipmapMode,
  Picture,
  Skia,
  useImage,
  type SkCanvas,
  type SkImage,
  type SkPaint,
  type SkRSXform,
  type SkRect,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue, type FrameCallback } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { GLOW } from '../palette';
import {
  BEAM_CELL_MS,
  BEAM_HOLD_MS,
  BEAM_MS,
  BEAM_STRIDE,
  createBatch,
  Mode,
  SPRITES,
  STRIDE,
  type Batch,
} from './particles';
import type { FxProps } from './fx-props';

const TINTS: [number, number, number][] = [
  [1, 1, 1],
  ...GLOW.flatMap(([r, g, b]): [number, number, number][] => [
    [r, g, b],
    [r * 0.35 + 0.65, g * 0.35 + 0.65, b * 0.35 + 0.65],
    [r * 0.62, g * 0.42, b * 0.42],
  ]),
];
const BEAM_SOFT = [384, 672, 16, 96];
const BEAM_CORE = [416, 672, 16, 96];
/** The canvas goes past the board, so shards can fly out of it. In cells. */
const MARGIN = 1.5;
/** Screens of 120 Hz would double the work for a difference nobody sees in half a second. */
const MIN_FRAME_MS = 10;

type Resources = {
  image: SkImage;
  rects: SkRect[];
  normal: SkPaint;
  additive: SkPaint;
  beamPaints: SkPaint[];
};

/**
 * Lives on the UI thread and is reused by every frame: hundreds of particles would otherwise
 * create thousands of native objects per second, and the garbage collector would drop frames.
 */
type Scratch = {
  pool: { transform: SkRSXform; color: Float32Array }[];
  sources: SkRect[];
  transforms: SkRSXform[];
  colors: Float32Array[];
  lastDrawnAt: number;
  blank: boolean;
  /** Id of the last event received. */
  lastEvent: number;
};

// Everything below marked 'worklet' runs on the UI thread. There it can only call other worklets:
// calling a plain function works on web, but throws on a phone.

function drawParticles(
  canvas: SkCanvas,
  data: number[],
  time: number,
  cell: number,
  { image, rects }: Resources,
  paint: SkPaint,
  { pool, sources, transforms, colors }: Scratch,
) {
  'worklet';
  sources.length = 0;
  transforms.length = 0;
  colors.length = 0;
  for (let i = 0; i < data.length; i += STRIDE) {
    const age = time - data[i + 2];
    const life = data[i + 3];
    if (age < 0 || age >= life) continue;
    const p = age / life;
    const t = age / 1000;
    const drag = data[i + 9];
    const travel = drag > 0 ? (1 - Math.exp(-drag * t)) / drag : t;
    const x = data[i + 4] + data[i + 6] * travel;
    const y = data[i + 5] + data[i + 7] * travel + 0.5 * data[i + 8] * t * t;

    const mode = data[i + 12];
    const from = data[i + 10];
    const to = data[i + 11];
    let size = from;
    let alpha = data[i + 15];
    if (mode === Mode.Shard) {
      size = from * Math.min(1, 0.5 + p * 6) * (1 - p * p * p);
    } else if (mode === Mode.Expand) {
      size = from + (to - from) * (1 - (1 - p) ** 3);
      alpha *= (1 - p) ** 1.4;
    } else if (mode === Mode.Twinkle) {
      size = from * Math.sin(Math.PI * p) * (0.8 + 0.2 * Math.sin(age / 28));
    } else if (mode === Mode.Charge) {
      size = from + (to - from) * p * p;
      alpha *= Math.min(1, p * 1.5);
    }
    if (size <= 0.01) continue;

    const sprite = SPRITES[data[i]];
    const width = sprite[2];
    const height = sprite[3];
    const scale = (size * cell) / width;
    const angle = data[i + 13] + data[i + 14] * t;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    const index = sources.length;
    if (index === pool.length) {
      pool.push({ transform: Skia.RSXform(1, 0, 0, 0), color: new Float32Array(4) });
    }
    const { transform, color } = pool[index];
    transform.set(
      cos,
      sin,
      (x + MARGIN) * cell - (cos * width - sin * height) / 2,
      (y + MARGIN) * cell - (sin * width + cos * height) / 2,
    );
    const tint = TINTS[data[i + 1]];
    color[0] = tint[0];
    color[1] = tint[1];
    color[2] = tint[2];
    color[3] = alpha;
    sources.push(rects[data[i]]);
    transforms.push(transform);
    colors.push(color);
  }
  if (sources.length === 0) return;
  canvas.drawAtlas(image, sources, transforms, paint, BlendMode.Modulate, colors, {
    filter: FilterMode.Linear,
    mipmap: MipmapMode.None,
  });
}

function drawBeams(
  canvas: SkCanvas,
  data: number[],
  time: number,
  cell: number,
  { image, beamPaints }: Resources,
) {
  'worklet';
  for (let i = 0; i < data.length; i += BEAM_STRIDE) {
    const horizontal = data[i] === 1;
    const along = data[i + 1];
    const across = data[i + 2];
    const width = data[i + 3];
    const start = data[i + 4];
    const glow = beamPaints[data[i + 5]];
    const pale = beamPaints[data[i + 6]];
    const length = data[i + 7];
    const age = time - start;
    if (age < 0 || age >= BEAM_MS) continue;
    const reach = age / BEAM_CELL_MS + 0.5;
    const from = Math.max(0, along - reach);
    const to = Math.min(length, along + reach);
    const fade = Math.max(0, (age - BEAM_HOLD_MS) / (BEAM_MS - BEAM_HOLD_MS));
    const flicker = 1 + 0.05 * Math.sin(age / 17);
    const opacity = 1 - fade * fade;

    canvas.save();
    canvas.translate(MARGIN * cell, MARGIN * cell);
    if (!horizontal) {
      // Same drawing with the axes swapped.
      canvas.rotate(90, 0, 0);
      canvas.scale(1, -1);
    }
    const layer = (source: number[], paint: SkPaint, center: number, thickness: number, alpha: number) => {
      paint.setAlphaf(alpha * opacity);
      canvas.drawImageRect(
        image,
        Skia.XYWHRect(source[0] + 2, source[1], source[2] - 4, source[3]),
        Skia.XYWHRect(from * cell, (center - thickness / 2) * cell, (to - from) * cell, thickness * cell),
        paint,
      );
    };
    const narrowing = (1 - fade * 0.75) * flicker;
    layer(BEAM_SOFT, glow, across, (width + 0.35) * narrowing, width > 1 ? 0.6 : 0.85);
    // One streak for each line covered. Side by side they add up, so each is dimmer.
    const strength = width > 1 ? 0.55 : 1;
    for (let lane = 0; lane < width; lane++) {
      const center = across + lane - (width - 1) / 2;
      layer(BEAM_CORE, pale, center, 1.05 * narrowing, strength);
      layer(BEAM_SOFT, beamPaints[0], center, 0.42 * narrowing * (1 - fade), 0.95 * strength);
    }
    canvas.restore();
  }
}

export function FxCanvas({ event, cell, width, height }: FxProps) {
  const image = useImage(require('@/assets/images/game/efeitos.webp'));
  const picture = useSharedValue(useMemo(() => createPicture(() => {}), []));
  const batches = useSharedValue<Batch[]>([]);
  const scratch = useSharedValue<Scratch>({
    pool: [],
    sources: [],
    transforms: [],
    colors: [],
    lastDrawnAt: 0,
    blank: true,
    lastEvent: 0,
  });

  const resources = useMemo<Resources | null>(() => {
    if (!image) return null;
    const additive = Skia.Paint();
    additive.setBlendMode(BlendMode.Plus);
    return {
      image,
      rects: SPRITES.map(([x, y, width, height]) => Skia.XYWHRect(x, y, width, height)),
      normal: Skia.Paint(),
      additive,
      beamPaints: TINTS.map(([r, g, b]) => {
        const paint = Skia.Paint();
        paint.setBlendMode(BlendMode.Plus);
        paint.setColorFilter(
          Skia.ColorFilter.MakeBlend(Float32Array.of(r, g, b, 1), BlendMode.Modulate),
        );
        return paint;
      }),
    };
  }, [image]);

  const played = useRef(0);
  const frameRef = useRef<FrameCallback | null>(null);
  // Called once everything was drawn and cleared, unless another event has come in meanwhile.
  const rest = (lastEvent: number) => {
    if (lastEvent === played.current) frameRef.current?.setActive(false);
  };

  const frame = useFrameCallback(({ timestamp }) => {
    const reused = scratch.get();
    if (!resources || timestamp - reused.lastDrawnAt < MIN_FRAME_MS) return;
    const live = batches.get().filter((batch) => {
      if (batch.startedAt < 0) batch.startedAt = timestamp;
      return timestamp - batch.startedAt < batch.end;
    });
    batches.set(live);
    // Once the canvas is empty there is nothing more to draw.
    if (live.length === 0 && reused.blank) {
      scheduleOnRN(rest, reused.lastEvent);
      return;
    }
    reused.blank = live.length === 0;
    reused.lastDrawnAt = timestamp;
    picture.set(
      createPicture((canvas) => {
        for (const batch of live) {
          const time = timestamp - batch.startedAt;
          drawBeams(canvas, batch.beams, time, cell, resources);
          drawParticles(canvas, batch.solid, time, cell, resources, resources.normal, reused);
          drawParticles(canvas, batch.light, time, cell, resources, resources.additive, reused);
        }
      }),
    );
  }, false);

  // Decodes the picture and hands it to the GPU now, so the first explosion does not stutter.
  useEffect(() => {
    if (!resources) return;
    const faint = Skia.Paint();
    faint.setAlphaf(0.01);
    const { image: whole } = resources;
    const [from, to] = [Skia.XYWHRect(0, 0, whole.width(), whole.height()), Skia.XYWHRect(0, 0, 1, 1)];
    picture.set(createPicture((canvas) => canvas.drawImageRect(whole, from, to, faint)));
  }, [resources, picture]);

  useEffect(() => {
    if (!event || event.id === played.current) return;
    played.current = event.id;
    const batch = createBatch(event.step);
    scheduleOnUI(
      (added: Batch, id: number) => {
        'worklet';
        batches.set([...batches.get(), added]);
        scratch.get().lastEvent = id;
      },
      batch,
      event.id,
    );
    // Frames only run while there is something to draw.
    frameRef.current = frame;
    frame.setActive(true);
  }, [event, batches, scratch, frame]);

  return (
    <View pointerEvents="none" style={[styles.layer, { left: -cell * MARGIN, top: -cell * MARGIN }]}>
      {/* On web, Canvas hands its style straight to a <div>: it has to be a plain object. */}
      <Canvas style={{ width: width + cell * MARGIN * 2, height: height + cell * MARGIN * 2 }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
  },
});
