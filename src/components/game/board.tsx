import { Image } from 'expo-image';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { type Blast, type Pos } from '@/game/engine';
import type { Shape } from '@/game/boards';
import type { useGame } from '@/game/use-game';
import { BoardTiles } from './board-tiles';
import { Candy, CANDY_IMAGES, COLOR_BOMB } from './candy';
import { FxLayer } from './fx/fx-layer';
import { GiantCandy } from './giant-candy';

/** Small boards get bigger candies, but not bigger than on a board with this many. */
const FEWEST = 7;

/** Where the board goes in a square of this size, in points. */
export function boardFrame(shape: Shape, size: number) {
  const [rows, cols] = [shape.length, shape[0].length];
  const cell = Math.floor(size / Math.max(rows, cols, FEWEST));
  const [width, height] = [cell * cols, cell * rows];
  return { cell, width, height, left: (size - width) / 2, top: (size - height) / 2 };
}

const isAt = (pos: Pos | null | undefined, row: number, col: number) =>
  pos?.row === row && pos.col === col;

export function Board({ game, size }: { game: ReturnType<typeof useGame>; size: number }) {
  const { shape, pieces, event, selected, hint, swipe, tap } = game;
  const { cell, ...gridFrame } = boardFrame(shape, size);
  const columns = useMemo(() => shape[0].map((_, col) => shape.map((line) => line[col])), [shape]);

  const dragged = useRef<Pos | null>(null);
  const cellAt = (x: number, y: number): Pos => {
    const clamp = (value: number, count: number) => Math.min(Math.max(Math.floor(value / cell), 0), count - 1);
    return { row: clamp(y, shape.length), col: clamp(x, shape[0].length) };
  };

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    onBegin: (event) => {
      dragged.current = cellAt(event.x, event.y);
    },
    onUpdate: ({ translationX, translationY }) => {
      const from = dragged.current;
      if (!from || Math.max(Math.abs(translationX), Math.abs(translationY)) < cell * 0.3) return;
      dragged.current = null;
      const horizontal = Math.abs(translationX) > Math.abs(translationY);
      swipe(from, {
        row: from.row + (horizontal ? 0 : Math.sign(translationY)),
        col: from.col + (horizontal ? Math.sign(translationX) : 0),
      });
    },
  });
  const press = useTapGesture({
    runOnJS: true,
    onActivate: (event) => tap(cellAt(event.x, event.y)),
  });
  const gesture = useCompetingGestures(pan, press);

  // The board kicks along the direction of the strongest blast and settles, instead of jittering.
  const kick = useSharedValue(0);
  const kickX = useSharedValue(0);
  const kickY = useSharedValue(0);
  useEffect(() => {
    if (!event || event.step.blasts.length === 0) return;
    const power = (blast: Blast) => (blast.type === 'row' || blast.type === 'col' ? 4 : 7) + blast.radius * 3;
    const strongest = event.step.blasts.reduce((a, b) => (power(b) > power(a) ? b : a));
    const together = event.step.blasts.filter((blast) => blast.start === strongest.start);
    kickX.set(together.some((blast) => blast.type !== 'col') ? power(strongest) : 0);
    kickY.set(together.some((blast) => blast.type !== 'row') ? power(strongest) : 0);
    kick.set(
      withDelay(
        strongest.start,
        withSequence(
          withTiming(1, { duration: 0 }),
          withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) }),
        ),
      ),
    );
  }, [event, kick, kickX, kickY]);
  const shakeStyle = useAnimatedStyle(() => {
    const left = kick.get();
    return {
      transform: [
        { translateX: kickX.get() * left * Math.sin(left * 24) },
        { translateY: kickY.get() * left * Math.cos(left * 21) * Math.min(1, left * 4) },
      ],
    };
  });

  return (
    <Animated.View style={[{ width: size, height: size }, shakeStyle]}>
      <View style={[styles.effects, gridFrame]} pointerEvents="none">
        <BoardTiles shape={shape} cell={cell} />
      </View>

      {/* Decodes the special candies ahead of time, so they never pop in blank. */}
      <View style={styles.preload} pointerEvents="none">
        <Image source={COLOR_BOMB} style={styles.preloadImage} />
        {CANDY_IMAGES.flatMap((set, kind) =>
          Object.entries(set).map(([name, source]) => (
            <Image key={`${kind}-${name}`} source={source} style={styles.preloadImage} />
          )),
        )}
      </View>

      <GestureDetector gesture={gesture}>
        <View style={[styles.grid, gridFrame]} collapsable={false}>
          {selected && (
            <View
              style={[
                styles.selection,
                { left: selected.col * cell, top: selected.row * cell, width: cell, height: cell },
              ]}
            />
          )}
          {pieces.map((piece) => (
            <Candy
              key={piece.id}
              piece={piece}
              cell={cell}
              column={columns[piece.col]}
              selected={isAt(selected, piece.row, piece.col)}
              hinted={isAt(hint?.from, piece.row, piece.col) || isAt(hint?.to, piece.row, piece.col)}
            />
          ))}
        </View>
      </GestureDetector>

      <View style={[styles.effects, gridFrame]} pointerEvents="none">
        {event?.step.combo && <GiantCandy key={event.id} combo={event.step.combo} cell={cell} />}
        <FxLayer event={event} cell={cell} width={gridFrame.width} height={gridFrame.height} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: {
    position: 'absolute',
    overflow: 'hidden',
  },
  effects: {
    position: 'absolute',
  },
  selection: {
    position: 'absolute',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 246, 220, 0.55)',
  },
  preload: {
    position: 'absolute',
    opacity: 0,
  },
  preloadImage: {
    position: 'absolute',
    width: 44,
    height: 44,
  },
});
