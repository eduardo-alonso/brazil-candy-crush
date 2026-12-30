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

/** Width over height of jogar.webp. */
export const PLAY_BUTTON_RATIO = 900 / 338;

type Props = {
  width: number;
  onPress: () => void;
  /** Another picture for the button, with its width over height. */
  source?: number;
  ratio?: number;
  style?: StyleProp<ViewStyle>;
};

/** Breathes slowly while it waits, and sinks under the finger. */
export function PlayButton({
  width,
  onPress,
  source = require('@/assets/images/game/jogar.webp'),
  ratio = PLAY_BUTTON_RATIO,
  style,
}: Props) {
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
      accessibilityLabel="Jogar"
      style={[{ width, aspectRatio: ratio }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, scale]}>
        <Image source={source} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </Pressable>
  );
}
