import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { GAME_FONT } from '../game/palette';

// All in pixels of placa-estado.webp.
const WIDTH = 644;
const HEIGHT = 248;
const TEXT = { left: 160, top: 74, width: 440, height: 142 };
/** Width of a capital letter of the font, next to its size. */
const LETTER = 0.76;
/** Longer names take two lines. */
const ONE_LINE = 12;
const STAY_MS = 2600;

function linesOf(name: string) {
  if (name.length <= ONE_LINE) return [name];
  // Broken at the space nearest to the middle.
  const spaces = [...name.matchAll(/ /g)].map(({ index }) => index);
  if (spaces.length === 0) return [name];
  const middle = name.length / 2;
  const at = spaces.reduce((best, i) => (Math.abs(i - middle) < Math.abs(best - middle) ? i : best));
  return [name.slice(0, at), name.slice(at + 1)];
}

/** The name of a state, dropped from above when the player gets there. It leaves by itself. */
export function StateBanner({ name, width }: { name: string; width: number }) {
  const unit = width / WIDTH;
  const lines = linesOf(name.toLocaleUpperCase('pt-BR'));
  const longest = Math.max(...lines.map((line) => line.length));
  const size = Math.min(lines.length > 1 ? 60 : 88, TEXT.width / (longest * LETTER)) * unit;

  const drop = useSharedValue(0);
  const away = useSharedValue(0);
  useEffect(() => {
    drop.set(withSpring(1, { mass: 1, damping: 12, stiffness: 150 }));
    away.set(
      withDelay(
        STAY_MS,
        withSequence(
          withTiming(-0.12, { duration: 120 }),
          withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }),
        ),
      ),
    );
  }, [drop, away]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(drop.get() * 3, 1) * (1 - Math.max(away.get(), 0)),
    transform: [
      { translateY: (drop.get() - 1 - away.get()) * HEIGHT * unit },
      { scale: 0.6 + drop.get() * 0.4 },
      { rotate: `${(1 - drop.get()) * -9}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[{ width, height: HEIGHT * unit }, style]}
      pointerEvents="none"
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={name}>
      <Image source={require('@/assets/images/map/placa-estado.webp')} style={StyleSheet.absoluteFill} />
      <View
        style={[
          styles.text,
          {
            left: TEXT.left * unit,
            top: TEXT.top * unit,
            width: TEXT.width * unit,
            height: TEXT.height * unit,
          },
        ]}>
        {lines.map((line) => (
          <Text
            key={line}
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.name, { fontSize: size, lineHeight: size * 1.15, paddingHorizontal: size * 0.2 }]}>
            {line}
          </Text>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: GAME_FONT,
    includeFontPadding: false,
    color: '#870A14',
  },
});
