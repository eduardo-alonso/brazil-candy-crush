import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { STATE_COINS } from '@/game/purse';
import { chance } from './world';

const FLIGHT_MS = 1500;
/** Part of the flight each coin takes; the rest is the wait for its turn. */
const TURN = 0.62;
const COINS = Array.from({ length: STATE_COINS }, (_, i) => i);

type Spot = { x: number; y: number };
type Props = {
  from: Spot;
  /** Middle of the coin of the bar, and its size. */
  to: Spot & { size: number };
  onDone: () => void;
};

/** The coins of a finished state: they burst out of its last level and fly to the bar. */
export function CoinRain({ from, to, onDone }: Props) {
  const flight = useSharedValue(0);
  useEffect(() => {
    flight.set(
      withTiming(1, { duration: FLIGHT_MS, easing: Easing.linear }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onDone);
      }),
    );
  }, [flight, onDone]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {COINS.map((index) => (
        <Coin key={index} index={index} from={from} to={to} flight={flight} />
      ))}
    </View>
  );
}

type CoinProps = Pick<Props, 'from' | 'to'> & { index: number; flight: SharedValue<number> };

function Coin({ index, from, to, flight }: CoinProps) {
  const angle = (index / COINS.length) * Math.PI * 2 + chance(index) * 0.5;
  const reach = to.size * (1.3 + chance(index + 20) * 1.1);
  const burst = { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach * 0.8 };
  const start = (index / (COINS.length - 1)) * (1 - TURN);

  const style = useAnimatedStyle(() => {
    const p = Math.min(Math.max((flight.get() - start) / TURN, 0), 1);
    // Out of the level first, a moment in the air, then faster and faster to the bar.
    const out = 1 - (1 - Math.min(p / 0.35, 1)) ** 3;
    const go = Math.max((p - 0.42) / 0.58, 0) ** 2;
    const x = from.x + (burst.x - from.x) * out;
    const y = from.y + (burst.y - from.y) * out;
    return {
      opacity: p > 0 && p < 1 ? 1 : 0,
      transform: [
        { translateX: x + (to.x - x) * go - to.size / 2 },
        { translateY: y + (to.y - y) * go - to.size / 2 },
        { scale: Math.min(p * 6, 1) * 1.15 - go * 0.15 },
        // Turning in the air.
        { scaleX: Math.abs(Math.cos((1 - go) * p * 14 + index)) * (1 - go) + go },
      ],
    };
  });

  return (
    <Animated.View style={[styles.coin, { width: to.size, height: to.size }, style]}>
      <Image source={require('@/assets/images/map/moeda.webp')} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  coin: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
