import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { SMALL_FONT } from './game/palette';

const SHOWN_MS = 2600;

/** What a balloon is saying, until it goes away by itself. */
export function useBalloon<T>() {
  const [shown, setShown] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (next: T | null) => {
    clearTimeout(timer.current);
    setShown(next);
    if (next !== null) timer.current = setTimeout(() => setShown(null), SHOWN_MS);
  };
  return [shown, show] as const;
}

type Props = {
  text: string;
  /** What it points at, from the left of its parent, and how far from the bottom the tip is. */
  x: number;
  bottom: number;
  width: number;
  /** The balloon stays between these two. */
  from: number;
  to: number;
  fontSize: number;
};

/** A speech balloon over something, with its tip on it. */
export function Balloon({ text, x, bottom, width, from, to, fontSize }: Props) {
  const left = Math.min(Math.max(x - width / 2, from), to - width);
  const tip = fontSize * 0.9;
  const scale = useSharedValue(0.4);
  useEffect(() => {
    scale.set(withSpring(1, { mass: 1, damping: 13, stiffness: 320 }));
  }, [scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.balloon,
        { left, width, bottom: bottom + tip * 0.6, transformOrigin: [x - left, '100%', 0] },
        pop,
      ]}>
      <View
        style={[styles.tip, { left: x - left - tip / 2, bottom: -tip * 0.42, width: tip, height: tip }]}
      />
      <View
        style={[
          styles.bubble,
          { borderRadius: fontSize, paddingHorizontal: fontSize * 0.8, paddingVertical: fontSize * 0.5 },
        ]}>
        <Text allowFontScaling={false} style={[styles.text, { fontSize, lineHeight: fontSize * 1.25 }]}>
          {text}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  balloon: {
    position: 'absolute',
  },
  bubble: {
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 8px rgba(60, 0, 20, 0.4)',
  },
  tip: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
    boxShadow: '0 3px 8px rgba(60, 0, 20, 0.4)',
  },
  text: {
    fontFamily: SMALL_FONT,
    includeFontPadding: false,
    textAlign: 'center',
    color: '#870A14',
  },
});
