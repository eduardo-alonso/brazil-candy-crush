import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useLanguage, useTexts, type Language } from '@/i18n';

/** Width over height of jogar.webp. */
export const PLAY_BUTTON_RATIO = 900 / 338;

/** The word is part of the picture: each language has its own. */
const LOOKS: Record<'home' | 'window', { ratio: number; source: Record<Language, number> }> = {
  home: {
    ratio: PLAY_BUTTON_RATIO,
    source: {
      en: require('@/assets/images/game/jogar.webp'),
      pt: require('@/assets/images/game/jogar-pt.webp'),
    },
  },
  window: {
    ratio: 666 / 232,
    source: {
      en: require('@/assets/images/map/janela-play.webp'),
      pt: require('@/assets/images/map/janela-jogar.webp'),
    },
  },
};
export const WINDOW_PLAY_IMAGES = Object.values(LOOKS.window.source);

type Props = {
  width: number;
  onPress: () => void;
  look?: keyof typeof LOOKS;
  style?: StyleProp<ViewStyle>;
};

/** Breathes slowly while it waits, and sinks under the finger. */
export function PlayButton({ width, onPress, look = 'home', style }: Props) {
  const { ratio, source } = LOOKS[look];
  const language = useLanguage();
  const { play } = useTexts();
  const breath = useSharedValue(0);
  const press = useSharedValue(0);
  useEffect(() => {
    breath.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [breath]);
  const scale = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breath.get() * 0.05 - press.get() * 0.1 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => press.set(withTiming(1, { duration: 70 }))}
      onPressOut={() => press.set(withSpring(0, { damping: 8, stiffness: 260 }))}
      accessibilityRole="button"
      accessibilityLabel={play}
      style={[{ width, aspectRatio: ratio }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, scale]}>
        <Image source={source[language]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </Pressable>
  );
}
