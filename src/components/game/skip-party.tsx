import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTexts } from '@/i18n';
import { GAME_FONT } from './palette';

/** Covers the screen while the end of a won level plays: a touch anywhere skips it. */
export function SkipParty({ bottom, onSkip }: { bottom: number; onSkip: () => void }) {
  const { skip } = useTexts();
  const shown = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(350, withTiming(1, { duration: 200 })));
    pulse.set(withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [shown, pulse]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ scale: 1 + pulse.get() * 0.05 }],
  }));

  return (
    <Pressable
      style={[StyleSheet.absoluteFill, styles.screen, { paddingBottom: bottom }]}
      onPress={onSkip}
      accessibilityRole="button"
      accessibilityLabel={skip}>
      <Animated.View style={[styles.pill, style]}>
        <Text allowFontScaling={false} style={styles.text}>
          {skip}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  pill: {
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 24,
    backgroundColor: 'rgba(6, 60, 92, 0.88)',
  },
  text: {
    fontFamily: GAME_FONT,
    fontSize: 19,
    paddingHorizontal: 4,
    color: '#FFFFFF',
  },
});
