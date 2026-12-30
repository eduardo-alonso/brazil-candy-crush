import {
  Canvas,
  ClipOp,
  createPicture,
  Fill,
  FilterMode,
  ImageShader,
  MipmapMode,
  PaintStyle,
  Picture,
  Shader,
  Skia,
  StrokeJoin,
  useFont,
  useImage,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkPaint,
  type SkRect,
  type SkRRect,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { LAST_LEVEL } from '@/game/levels';
import { GROUND } from './ground';
import { HOP_AT, HOP_MS, OPEN_AT, STAR_MS, STARS_AT, type Journey } from './journey';
import type { MapProps } from './map-props';
import { MARKER_FACE, SPRITE_NAMES, SPRITES, type SpriteName } from './sprites';
import { STATES } from './states';
import {
  aheadOf,
  BUTTON_LIFT,
  BORDER_BACK,
  chance,
  levelAt,
  levelZ,
  pathX,
  project,
  REGION,
  regionAt,
  type Spot,
  type View,
} from './world';

const ground = Skia.RuntimeEffect.Make(GROUND)!;

const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };
/** ceu.webp: its width, how much of its height has to show, and the points its clouds move per second. */
const SKY = { width: 841, seen: 480, drift: 4 };
/** While only the light of a level moves, half the frames are enough. */
const IDLE_FRAME_MS = 30;
const MIN_FRAME_MS = 10;

const SPARKS = 22;
/** The light around the level to play. */
const RINGS = 3;
const RING_MS = 2400;
const TWINKLES = 8;
const TWINKLE_MS = 2100;

type Piece = { source: SkRect; target: SkRect };
/** The photo of the player over the face of the marker. */
type Face = Piece & { photo: SkImage; circle: SkRRect };
type Kit = {
  sheet: SkImage;
  face: Face | null;
  pieces: Record<SpriteName, Piece>;
  font: SkFont;
  /** Width of each digit, at the size of the font. */
  digits: number[];
  picture: SkPaint;
  /** For what is seen through. */
  light: SkPaint;
  shadow: SkPaint;
  numbers: Record<'done' | 'current', { fill: SkPaint; line: SkPaint }>;
};

const FONT_SIZE = 40;
const NUMBER_COLORS = {
  done: ['#FFFFFF', '#A04A00'],
  current: ['#FFFFFF', '#7C0618'],
} as const;

function createFace(photo: SkImage): Face {
  const { width, foot, source } = SPRITES.marker;
  const radius = MARKER_FACE.radius * width;
  const target = Skia.XYWHRect(
    (MARKER_FACE.x - foot[0]) * width - radius,
    MARKER_FACE.y * width - (foot[1] * width * source[3]) / source[2] - radius,
    radius * 2,
    radius * 2,
  );
  // The middle of the photo, if it is not a square.
  const side = Math.min(photo.width(), photo.height());
  return {
    photo,
    source: Skia.XYWHRect((photo.width() - side) / 2, (photo.height() - side) / 2, side, side),
    target,
    circle: Skia.RRectXY(target, radius, radius),
  };
}

function createKit(sheet: SkImage, font: SkFont, photo: SkImage | null): Kit {
  const pieces = {} as Kit['pieces'];
  for (const name of SPRITE_NAMES) {
    const { source, width, foot } = SPRITES[name];
    const height = (width * source[3]) / source[2];
    pieces[name] = {
      source: Skia.XYWHRect(source[0], source[1], source[2], source[3]),
      target: Skia.XYWHRect(-width * foot[0], -height * foot[1], width, height),
    };
  }
  const paint = (color: string, line = 0) => {
    const made = Skia.Paint();
    made.setAntiAlias(true);
    made.setColor(Skia.Color(color));
    if (line > 0) {
      made.setStyle(PaintStyle.Stroke);
      made.setStrokeWidth(line);
      made.setStrokeJoin(StrokeJoin.Round);
    }
    return made;
  };
  const number = ([fill, line]: readonly [string, string]) => ({ fill: paint(fill), line: paint(line, 7) });
  return {
    sheet,
    face: photo && createFace(photo),
    pieces,
    font,
    digits: font.getGlyphWidths(font.getGlyphIDs('0123456789')),
    picture: paint('#FFFFFF'),
    light: paint('#FFFFFF'),
    shadow: paint('#1E3A06'),
    numbers: {
      done: number(NUMBER_COLORS.done),
      current: number(NUMBER_COLORS.current),
    },
  };
}

// Everything below runs on the UI thread and can only call other worklets.

function place(canvas: SkCanvas, { sheet, pieces, picture }: Kit, name: SpriteName, paint = picture) {
  'worklet';
  const { source, target } = pieces[name];
  canvas.drawImageRectOptions(sheet, source, target, FilterMode.Linear, MipmapMode.Linear, paint);
}

/** 0 before `from`, 1 after `length`, and a jump past 1 in between. */
function pop(time: number, from: number, length: number) {
  'worklet';
  const p = Math.min(Math.max((time - from) / length, 0), 1) - 1;
  return 1 + 2.7 * p * p * p + 1.7 * p * p;
}

function drawNumber(canvas: SkCanvas, kit: Kit, state: 'done' | 'current', value: number) {
  'worklet';
  const text = String(value);
  let width = 0;
  for (let i = 0; i < text.length; i++) width += kit.digits[text.charCodeAt(i) - 48];
  const size = (text.length > 2 ? 34 : 45) / FONT_SIZE;
  canvas.save();
  canvas.translate(0, -BUTTON_LIFT - 1);
  // Flattened, as if painted on the button.
  canvas.scale(size, size * 0.9);
  const { fill, line } = kit.numbers[state];
  canvas.drawText(text, -width / 2 - 1, FONT_SIZE * 0.36, line, kit.font);
  canvas.drawText(text, -width / 2 - 1, FONT_SIZE * 0.36, fill, kit.font);
  canvas.restore();
}

/** Light on the ground around the level to play: a halo, slow rays and rings that spread out. */
function drawLight(canvas: SkCanvas, kit: Kit, time: number) {
  'worklet';
  const { light } = kit;
  canvas.save();
  // Lying on the ground.
  canvas.scale(1, 0.84);
  const breath = Math.sin(time / 420);
  canvas.save();
  canvas.rotate(time / 55, 0, 0);
  canvas.scale(1 + 0.05 * breath, 1 + 0.05 * breath);
  light.setAlphaf(0.62 + 0.14 * breath);
  place(canvas, kit, 'rays', light);
  canvas.restore();
  light.setAlphaf(0.85 + 0.15 * breath);
  place(canvas, kit, 'halo', light);
  for (let ring = 0; ring < RINGS; ring++) {
    const p = (time / RING_MS + ring / RINGS) % 1;
    // Fast out of the button, slow at the end.
    const grow = 1.15 + 1.25 * (1 - (1 - p) * (1 - p));
    canvas.save();
    canvas.scale(grow, grow);
    light.setAlphaf((1 - p) * Math.min(p * 8, 1));
    place(canvas, kit, 'ring', light);
    canvas.restore();
  }
  canvas.restore();
}

/** Little stars that rise from around the button and go out. */
function drawTwinkles(canvas: SkCanvas, kit: Kit, time: number) {
  'worklet';
  const { light } = kit;
  for (let i = 0; i < TWINKLES; i++) {
    const turn = time / TWINKLE_MS + i / TWINKLES;
    const p = turn % 1;
    // A new place each time around.
    const seed = i * 13.7 + Math.floor(turn) * 3.1;
    const angle = (i / TWINKLES) * Math.PI * 2 + chance(seed) * 0.8;
    const away = 60 + chance(seed + 1) * 22;
    const size = Math.sin(Math.PI * p) * (0.6 + chance(seed + 2) * 0.8);
    canvas.save();
    canvas.translate(Math.cos(angle) * away, Math.sin(angle) * away * 0.7 - p * 62);
    canvas.rotate(p * 90, 0, 0);
    canvas.scale(size, size);
    light.setAlphaf(Math.min((1 - p) * 2.5, 1));
    place(canvas, kit, 'spark', light);
    canvas.restore();
  }
}

function drawLevel(
  canvas: SkCanvas,
  kit: Kit,
  level: number,
  spot: Spot,
  time: number,
  { stars, current, won, isNew }: Journey,
  party: number,
  pressed: boolean,
) {
  'worklet';
  const partying = party >= 0;
  // Until the marker lands, the level it is heading to is still closed.
  const waiting = partying && isNew && level === current && party < OPEN_AT;
  const state = level <= stars.length ? 'done' : level === current && !waiting ? 'current' : 'locked';

  canvas.save();
  canvas.translate(spot.x, spot.y);
  canvas.scale(spot.scale, spot.scale);
  if (state === 'current') {
    drawLight(canvas, kit, time);
    const beat = 1 + 0.03 * Math.sin(time / 420);
    const landing = partying && isNew ? pop(party, OPEN_AT - 120, 480) : 1;
    canvas.scale(beat * landing, beat * landing);
  }
  if (partying && level === won) {
    const bump = Math.max(0, 1 - Math.abs(party - STARS_AT) / 220) * 0.18;
    canvas.scale(1 + bump, 1 + bump);
  }
  if (pressed) {
    canvas.translate(0, 4);
    canvas.scale(1.03, 0.92);
  }
  place(canvas, kit, state);
  // A closed level keeps its number to itself.
  if (state !== 'locked') drawNumber(canvas, kit, state, level);

  if (state === 'current') {
    drawTwinkles(canvas, kit, time);
  } else if (state === 'done') {
    const count = stars[level - 1] ?? 0;
    for (let i = 0; i < count; i++) {
      const at = i - (count - 1) / 2;
      const size = partying && level === won ? pop(party, STARS_AT + i * STAR_MS, 340) : 1;
      if (size <= 0) continue;
      canvas.save();
      canvas.translate(at * 33, 32 - Math.abs(at) * 7);
      canvas.rotate(at * -14, 0, 0);
      canvas.scale(size, size);
      place(canvas, kit, 'star');
      canvas.restore();
    }
  }
  canvas.restore();
}

/** The marker bobs over its level. After a win it hops to the next one, stretching on the way. */
function drawMarker(
  canvas: SkCanvas,
  kit: Kit,
  view: View,
  camera: number,
  time: number,
  { current, isNew }: Journey,
  party: number,
) {
  'worklet';
  let x = pathX(levelZ(current));
  let z = levelZ(current);
  let height = 10 + 5 * Math.sin(time / 330);
  let stretch = 1 + 0.03 * Math.sin(time / 330 + 1);
  if (party >= 0 && isNew) {
    const p = Math.min(Math.max((party - HOP_AT) / HOP_MS, 0), 1);
    if (p < 1) {
      const from = levelZ(current - 1);
      const eased = p * p * (3 - 2 * p);
      x = pathX(from) + (x - pathX(from)) * eased;
      z = from + (z - from) * eased;
      const crouch = Math.max(0, 1 - Math.abs(party - HOP_AT + 60) / 160);
      height = 6 + 130 * 4 * p * (1 - p);
      stretch = 1 + 0.3 * Math.sin(Math.PI * p) - 0.3 * crouch;
    } else {
      // Squashes where it lands, then settles.
      const after = (party - OPEN_AT) / 1000;
      const spring = Math.exp(-after * 7) * Math.cos(after * 24);
      stretch = 1 - 0.34 * spring;
      height = 10 * (1 - Math.exp(-after * 7));
    }
  }
  const spot = project(view, camera, x, z);
  canvas.save();
  canvas.translate(spot.x, spot.y);
  canvas.scale(spot.scale, spot.scale);
  kit.shadow.setAlphaf(0.34 / (1 + height / 60));
  canvas.save();
  canvas.translate(0, -44);
  canvas.scale(15 + height / 12, 5);
  canvas.drawCircle(0, 0, 1, kit.shadow);
  canvas.restore();
  canvas.translate(0, -44 - height);
  canvas.scale(1 / Math.sqrt(stretch), stretch);
  place(canvas, kit, 'marker');
  if (kit.face) {
    const { photo, source, target, circle } = kit.face;
    canvas.clipRRect(circle, ClipOp.Intersect, true);
    canvas.drawImageRectOptions(photo, source, target, FilterMode.Linear, MipmapMode.Linear, kit.picture);
  }
  canvas.restore();
}

/** Stars thrown up when a level opens. */
function drawSparks(canvas: SkCanvas, kit: Kit, spot: Spot, party: number) {
  'worklet';
  const age = (party - OPEN_AT + 60) / 1000;
  if (age <= 0 || age > 0.95) return;
  canvas.save();
  canvas.translate(spot.x, spot.y - 20 * spot.scale);
  canvas.scale(spot.scale, spot.scale);
  for (let i = 0; i < SPARKS; i++) {
    const angle = (i / SPARKS) * Math.PI * 2 + chance(i) * 0.4;
    const speed = 190 + chance(i + 50) * 210;
    const travel = (1 - Math.exp(-3 * age)) / 3;
    const size = (0.45 + chance(i + 90) * 0.5) * (1 - (age / 0.95) ** 3);
    canvas.save();
    canvas.translate(
      Math.cos(angle) * speed * travel,
      Math.sin(angle) * speed * travel * 0.8 - 150 * age + 330 * age * age,
    );
    canvas.rotate(chance(i + 20) * 360 + age * 420, 0, 0);
    canvas.scale(size, size);
    if (i % 2 === 0) canvas.scale(1.7, 1.7);
    place(canvas, kit, i % 2 === 0 ? 'spark' : 'star');
    canvas.restore();
  }
  canvas.restore();
}

function drawLand(
  canvas: SkCanvas,
  kit: Kit,
  view: View,
  camera: number,
  time: number,
  journey: Journey,
  party: number,
  pressed: number,
  /** Whether to draw what is behind the crest, or what is before it. */
  behind: boolean,
) {
  'worklet';
  const crest = camera + aheadOf(view, view.crest);
  const from = behind ? crest + 900 : crest;
  const to = behind ? crest : camera - 330;
  // The furthest first.
  for (let level = levelAt(from); level > 0; level--) {
    const z = levelZ(level);
    if (z <= to) break;
    drawLevel(canvas, kit, level, project(view, camera, pathX(z), z), time, journey, party, pressed === level);
  }
  const home = levelZ(journey.current);
  // Once the map has gone past the level, its marker is behind the eye: it must not be drawn.
  if (behind === home > crest && home < crest + 900 && home > camera - 330) {
    drawMarker(canvas, kit, view, camera, time, journey, party);
  }
  if (!behind && party >= 0 && journey.isNew && home > camera - 330) {
    drawSparks(canvas, kit, project(view, camera, pathX(home), home), party);
  }
}

/** The first level still closed gets lit while the marker hops to it. */
function litUntil({ current, isNew }: Journey, party: number) {
  'worklet';
  if (party < 0 || !isNew) return levelZ(current);
  const p = Math.min(Math.max((party - HOP_AT) / HOP_MS, 0), 1);
  return levelZ(current - 1) + (levelZ(current) - levelZ(current - 1)) * p;
}

/** Ground and path of the regions in sight, for the shader. The one before fades into the first. */
function landsFrom(camera: number) {
  'worklet';
  const last = STATES.length - 1;
  const first = Math.max(regionAt(camera) - 1, 0);
  const at = (i: number) => STATES[Math.min(first + i, last)];
  return {
    first,
    land0: at(0).ground,
    land1: at(1).ground,
    land2: at(2).ground,
    land3: at(3).ground,
    paths: [at(0).path, at(1).path, at(2).path, at(3).path],
  };
}

/** The photo once it loads. Without internet it stays null, and so does the monster on the marker. */
function usePhoto(address: string | null) {
  const [loaded, setLoaded] = useState<{ address: string; image: SkImage | null } | null>(null);
  useEffect(() => {
    if (!address) return;
    let wanted = true;
    Skia.Data.fromURI(address)
      .then((data) => {
        if (wanted) setLoaded({ address, image: Skia.Image.MakeImageFromEncoded(data) });
      })
      .catch(() => {});
    return () => {
      wanted = false;
    };
  }, [address]);
  return loaded?.address === address ? loaded.image : null;
}

export function MapCanvas({ view, camera, pressed, journey, party, photo, active, onReady }: MapProps) {
  const sheet = useImage(require('@/assets/images/map/pecas.webp'));
  const sky = useImage(require('@/assets/images/map/ceu.webp'));
  const grass = useImage(require('@/assets/images/map/chao-grama.webp'));
  const stone = useImage(require('@/assets/images/map/chao-pedra.webp'));
  const mosaic = useImage(require('@/assets/images/map/chao-calcada.webp'));
  const face = usePhoto(photo);
  const font = useFont(
    require('@expo-google-fonts/shrikhand/400Regular/Shrikhand_400Regular.ttf'),
    FONT_SIZE,
  );
  const kit = useMemo(
    () => (sheet && font ? createKit(sheet, font, face) : null),
    [sheet, font, face],
  );
  const ready = kit !== null && !!sky && !!grass && !!stone && !!mosaic;

  const blank = useMemo(() => createPicture(() => {}), []);
  const back = useSharedValue(blank);
  const front = useSharedValue(blank);
  const look = {
    size: [view.width, view.height],
    unit: view.unit,
    vanish: view.vanish,
    crest: view.crest,
    halfway: view.half,
    dome: view.dome,
    region: REGION,
    borderBack: BORDER_BACK,
    start: levelZ(1),
    finish: levelZ(LAST_LEVEL),
    last: STATES.length - 1,
  };
  const uniforms = useSharedValue({ ...look, ...landsFrom(0), camera: 0, lit: 0, time: 0 });
  // Side by side with its mirror image, the sky never ends. Wide windows repeat it instead of
  // enlarging it, or the clouds would end up behind the hill.
  const top = view.vanish + (view.height - view.vanish) * view.crest;
  const skyZoom = Math.min(view.width / SKY.width, top / SKY.seen);
  const skyPlace = useDerivedValue(() => [
    { translateX: -uniforms.get().time * SKY.drift * view.unit },
    { scale: skyZoom },
  ]);
  const drawn = useSharedValue({ at: -1000, camera: Number.NaN, clock: 0, last: -1 });

  const frame = useFrameCallback(({ timestamp }) => {
    if (!kit || !ready) return;
    const last = drawn.get();
    const position = camera.get();
    const partyTime = party.get();
    const still = position === last.camera && partyTime < 0;
    const passed = timestamp - last.at;
    if (passed < (still ? IDLE_FRAME_MS : MIN_FRAME_MS)) return;
    // The clock stops with the map, so nothing jumps when the player comes back.
    const elapsed = last.last < 0 ? 0 : Math.min(timestamp - last.last, 100);
    const time = last.clock + elapsed;
    drawn.set({ at: timestamp, camera: position, clock: time, last: timestamp });

    const state = journey.get();
    const touched = pressed.get();
    uniforms.set({
      ...look,
      ...landsFrom(position),
      camera: position,
      lit: litUntil(state, partyTime),
      time: time / 1000,
    });
    back.set(
      createPicture((canvas) => {
        'worklet';
        drawLand(canvas, kit, view, position, time, state, partyTime, touched, true);
      }),
    );
    front.set(
      createPicture((canvas) => {
        'worklet';
        drawLand(canvas, kit, view, position, time, state, partyTime, touched, false);
      }),
    );
  }, false);

  useEffect(() => {
    frame.setActive(active && ready);
    return () => frame.setActive(false);
  }, [frame, active, ready]);

  useEffect(() => {
    if (ready) onReady();
  }, [ready, onReady]);

  if (!ready) return null;

  return (
    // On web, Canvas hands its style straight to a <div>: it has to be a plain object.
    <Canvas style={{ width: view.width, height: view.height }}>
      <Fill>
        <ImageShader image={sky} tx="mirror" ty="clamp" sampling={SMOOTH} transform={skyPlace} />
      </Fill>
      <Picture picture={back} />
      <Fill>
        <Shader source={ground} uniforms={uniforms}>
          <ImageShader image={grass} tx="repeat" ty="repeat" sampling={SMOOTH} />
          <ImageShader image={stone} tx="repeat" ty="repeat" sampling={SMOOTH} />
          <ImageShader image={mosaic} tx="repeat" ty="repeat" sampling={SMOOTH} />
        </Shader>
      </Fill>
      <Picture picture={front} />
    </Canvas>
  );
}
