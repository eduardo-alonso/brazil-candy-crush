import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { COMBO_WINDUP_MS, type Combo } from '@/game/engine';
import { CANDY_IMAGES } from './candy';

/** Winds up over the board when two special candies are combined, then bursts with the blast. */
export function GiantCandy({ combo, cell }: { combo: Combo; cell: number }) {
  // 0 to 1 grows, 1 to 2 bursts.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withSequence(
        withTiming(1, { duration: COMBO_WINDUP_MS, easing: Easing.out(Easing.back(1.8)) }),
        withTiming(2, { duration: 130, easing: Easing.out(Easing.quad) }),
      ),
    );
  }, [progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [1.1, 2], [1, 0], 'clamp'),
      transform: [
        { rotate: `${Math.sin(Math.min(p, 1) * Math.PI * 5) * 7}deg` },
        { scale: p <= 1.1 ? 0.3 + p * 0.7 : interpolate(p, [1.1, 2], [1.07, 1.5]) },
      ],
    };
  });

  const size = cell * 3.2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.giant,
        {
          left: (combo.col + 0.5) * cell - size / 2,
          top: (combo.row + 0.5) * cell - size / 2,
          width: size,
          height: size,
        },
        style,
      ]}>
      <Image source={CANDY_IMAGES[combo.kind][combo.special]} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  giant: {
    position: 'absolute',
  },
});
