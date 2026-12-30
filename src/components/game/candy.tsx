import { Image } from 'expo-image';
import { memo, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { BOMB_FUSE_MS, type Special } from '@/game/engine';
import { CLEAR_MS, fallMs, LAND_MS, SHUFFLE_MS, SWAP_MS } from '@/game/timing';
import type { ViewPiece } from '@/game/use-game';

type ImageSet = Record<Exclude<Special, 'color'> | 'plain', number>;

export const CANDY_IMAGES: ImageSet[] = [
  {
    plain: require('@/assets/images/game/pacoca.webp'),
    row: require('@/assets/images/game/pacoca-linha.webp'),
    col: require('@/assets/images/game/pacoca-coluna.webp'),
    bomb: require('@/assets/images/game/pacoca-embalado.webp'),
  },
  {
    plain: require('@/assets/images/game/sonho.webp'),
    row: require('@/assets/images/game/sonho-linha.webp'),
    col: require('@/assets/images/game/sonho-coluna.webp'),
    bomb: require('@/assets/images/game/sonho-embalado.webp'),
  },
  {
    plain: require('@/assets/images/game/bolinho.webp'),
    row: require('@/assets/images/game/bolinho-linha.webp'),
    col: require('@/assets/images/game/bolinho-coluna.webp'),
    bomb: require('@/assets/images/game/bolinho-embalado.webp'),
  },
  {
    plain: require('@/assets/images/game/pudim.webp'),
    row: require('@/assets/images/game/pudim-linha.webp'),
    col: require('@/assets/images/game/pudim-coluna.webp'),
    bomb: require('@/assets/images/game/pudim-embalado.webp'),
  },
  {
    plain: require('@/assets/images/game/brigadeiro.webp'),
    row: require('@/assets/images/game/brigadeiro-linha.webp'),
    col: require('@/assets/images/game/brigadeiro-coluna.webp'),
    bomb: require('@/assets/images/game/brigadeiro-embalado.webp'),
  },
];

export const COLOR_BOMB: number = require('@/assets/images/game/beijinho.webp');

export const candyImage = (kind: number, special: Special | null) =>
  special === 'color' ? COLOR_BOMB : CANDY_IMAGES[kind][special ?? 'plain'];

type Props = {
  piece: ViewPiece;
  cell: number;
  /** Which cells of its column are not holes, from the top. */
  column: boolean[];
  selected: boolean;
  hinted: boolean;
};

/** Most candies stay put in any given step: only the ones that change are rendered again. */
export const Candy = memo(CandyView, (a, b) => {
  const [p, q] = [a.piece, b.piece];
  return (
    a.cell === b.cell &&
    a.column === b.column &&
    a.selected === b.selected &&
    a.hinted === b.hinted &&
    p.row === q.row &&
    p.col === q.col &&
    p.special === q.special &&
    p.clearing === q.clearing &&
    p.delay === q.delay &&
    p.pop === q.pop
  );
});

/** Candies fade as they fall past a hole of the board, and into it from above. */
function visibility(column: boolean[], y: number) {
  'worklet';
  const row = Math.floor(y);
  const part = y - row;
  return (column[row] ? 1 - part : 0) + (part > 0 && column[row + 1] ? part : 0);
}

function CandyView({ piece, cell, column, selected, hinted }: Props) {
  const { row, col, motion, clearing, collected, delay, special, entryRow, pop } = piece;
  const startRow = entryRow ?? row;
  const previousRow = useRef(startRow);

  const x = useSharedValue(col);
  const y = useSharedValue(startRow);
  const scale = useSharedValue(pop ? 0 : 1);
  const squash = useSharedValue(0);
  const pulse = useSharedValue(0);
  const wiggle = useSharedValue(0);

  useEffect(() => {
    const distance = row - previousRow.current;
    previousRow.current = row;
    if (motion === 'fall') {
      x.set(col);
      if (distance <= 0) {
        y.set(row);
        return;
      }
      const duration = fallMs(distance);
      y.set(withTiming(row, { duration, easing: Easing.in(Easing.quad) }));
      squash.set(
        withDelay(
          duration,
          withSequence(withTiming(1, { duration: LAND_MS / 2 }), withTiming(0, { duration: LAND_MS })),
        ),
      );
      return;
    }
    const far = Math.abs(distance) > 1;
    const duration = motion === 'merge' ? CLEAR_MS * 0.7 : far ? SHUFFLE_MS : SWAP_MS;
    const timing = { duration, easing: Easing.inOut(Easing.quad) };
    x.set(withTiming(col, timing));
    y.set(withTiming(row, timing));
  }, [row, col, motion, x, y, squash]);

  useEffect(() => {
    if (collected) {
      // The flier that takes its place is already there, on top of it.
      scale.set(withDelay(delay + 20, withTiming(0, { duration: 0 })));
    } else if (clearing) {
      // A wrapped candy swells before it goes off; the others wait for the blast to reach them.
      const fuse = special === 'bomb' && delay >= BOMB_FUSE_MS ? BOMB_FUSE_MS : 0;
      scale.set(
        withDelay(
          delay - fuse,
          withSequence(
            withTiming(fuse ? 1.45 : 1.16, { duration: fuse || CLEAR_MS * 0.2 }),
            withTiming(0.3, { duration: CLEAR_MS * 0.35, easing: Easing.in(Easing.quad) }),
            withTiming(0, { duration: CLEAR_MS * 0.1 }),
          ),
        ),
      );
    } else if (pop) {
      scale.set(
        withDelay(
          CLEAR_MS * 0.35,
          withTiming(1, { duration: CLEAR_MS, easing: Easing.out(Easing.back(2.5)) }),
        ),
      );
    }
  }, [clearing, collected, delay, special, pop, scale]);

  useEffect(() => {
    if (!selected) return;
    pulse.set(withRepeat(withTiming(1, { duration: 320 }), -1, true));
    return () => {
      cancelAnimation(pulse);
      pulse.set(withTiming(0, { duration: 120 }));
    };
  }, [selected, pulse]);

  useEffect(() => {
    if (!hinted) return;
    wiggle.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 90 }),
          withTiming(-1, { duration: 180 }),
          withTiming(1, { duration: 180 }),
          withTiming(0, { duration: 90 }),
          withDelay(700, withTiming(0, { duration: 1 })),
        ),
        -1,
      ),
    );
    return () => {
      cancelAnimation(wiggle);
      wiggle.set(withTiming(0, { duration: 120 }));
    };
  }, [hinted, wiggle]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: visibility(column, y.get()),
    transform: [
      { translateX: x.get() * cell },
      { translateY: y.get() * cell + squash.get() * cell * 0.06 },
      { rotate: `${wiggle.get() * 9}deg` },
      { scaleX: scale.get() * (1 + pulse.get() * 0.12 + squash.get() * 0.1) },
      { scaleY: scale.get() * (1 + pulse.get() * 0.12 - squash.get() * 0.12) },
    ],
  }));

  return (
    // The board handles touches; on web, images would otherwise start a native drag.
    <Animated.View
      pointerEvents="none"
      style={[styles.cell, { width: cell, height: cell, zIndex: selected ? 1 : 0 }, animatedStyle]}>
      <Image
        source={candyImage(piece.kind, piece.special)}
        style={styles.image}
        contentFit="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cell: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '88%',
    height: '88%',
  },
});
