import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import type { Pos } from '@/game/engine';
import { FLY_MS, SPARK_MS } from '@/game/timing';
import type { Flier, Spark } from '@/game/use-game';
import { candyImage } from './candy';

/** The trip is the only sign of where the candies went, so it is never cut. */
const ALWAYS = ReduceMotion.Never;

type Point = { x: number; y: number };
type Props = {
  fliers: Flier[];
  sparks: Spark[];
  /** The top left corner of the grid, and the size of its cells, on the screen. */
  grid: Point;
  cell: number;
  /** Where the panel shows the goal and the moves. */
  goal: Point & { size: number };
  moves: Point;
};

/** What travels between the board and the panel, over everything else. */
export function Flights({ fliers, sparks, grid, cell, goal, moves }: Props) {
  const middle = ({ row, col }: Pos) => ({ x: grid.x + (col + 0.5) * cell, y: grid.y + (row + 0.5) * cell });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {fliers.map((flier) => (
        <CandyFlight key={flier.id} flier={flier} from={middle(flier)} to={goal} cell={cell} />
      ))}
      {sparks.map((spark) => (
        <SparkFlight key={spark.id} from={moves} to={middle(spark)} size={cell * 0.5} />
      ))}
    </View>
  );
}

/** Part of the flight spent rising towards the player before it leaves. */
const LIFT = 0.24;

function CandyFlight({ flier, from, to, cell }: { flier: Flier; from: Point; to: Point & { size: number }; cell: number }) {
  const { kind, special, delay, col } = flier;
  const flight = useSharedValue(0);
  useEffect(() => {
    const trip = { duration: FLY_MS, easing: Easing.linear, reduceMotion: ALWAYS };
    flight.set(withDelay(delay, withTiming(1, trip), ALWAYS));
  }, [delay, flight]);

  // Neighbors take slightly different ways up.
  const bend = ((col % 3) - 1) * cell * 0.7 - cell * 0.5;
  const last = (to.size / cell) * 0.8;
  const style = useAnimatedStyle(() => {
    const lift = Math.min(flight.get() / LIFT, 1);
    const way = Math.max((flight.get() - LIFT) / (1 - LIFT), 0);
    const gone = way * way * (1.6 - 0.6 * way);
    return {
      transform: [
        { translateX: from.x + (to.x - from.x) * gone + Math.sin(gone * Math.PI) * bend - cell / 2 },
        { translateY: from.y + (to.y - from.y) * gone - Math.sin(lift * Math.PI * 0.5) * cell * 0.12 * (1 - gone) - cell / 2 },
        { rotate: `${Math.sin(way * Math.PI) * 18}deg` },
        { scale: way > 0 ? interpolate(gone, [0, 1], [1.3, last]) : 1 + 0.3 * lift * (2 - lift) },
      ],
    };
  });

  return (
    <Animated.View style={[styles.flight, { width: cell, height: cell }, style]}>
      <Image source={candyImage(kind, special)} style={styles.candy} contentFit="contain" />
    </Animated.View>
  );
}

function SparkFlight({ from, to, size }: { from: Point; to: Point; size: number }) {
  const flight = useSharedValue(0);
  useEffect(() => {
    flight.set(withTiming(1, { duration: SPARK_MS, easing: Easing.in(Easing.quad), reduceMotion: ALWAYS }));
  }, [flight]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: from.x + (to.x - from.x) * flight.get() - size / 2 },
      { translateY: from.y + (to.y - from.y) * flight.get() - size / 2 },
      { scale: 0.6 + flight.get() * 0.6 },
      { rotate: `${flight.get() * 200}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.flight, { width: size, height: size }, style]}>
      <Image source={require('@/assets/images/game/estrela.webp')} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flight: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  candy: {
    width: '88%',
    height: '88%',
  },
});
