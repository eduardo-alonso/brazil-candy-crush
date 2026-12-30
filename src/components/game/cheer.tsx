import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Cheer as CheerKind } from '@/game/cheers';
import { PARTY_WORDS_MS } from '@/game/timing';
import { useTexts } from '@/i18n';
import { GAME_FONT } from './palette';

/** Letters and their outline, louder with each word. */
const COLORS: Record<CheerKind, [string, string]> = {
  0: ['#FF8AC4', '#8A0F4E'],
  1: ['#FFB42B', '#8A2E00'],
  2: ['#A6EC4F', '#1D5A0C'],
  3: ['#FFE75E', '#A3122A'],
  party: ['#FFE75E', '#B3122B'],
};
const LETTER_MS = 32;
const HOLD_MS = 850;
const LEAVE_MS = 260;
/** Without these animations the words would be gone before anyone could read them. */
const ALWAYS = ReduceMotion.Never;
/** Around a letter, to draw its outline: phones have no outlined text. */
const AROUND = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i / 8) * Math.PI * 2),
  Math.sin((i / 8) * Math.PI * 2),
]);
/** Average width of a letter of the font, next to its size. */
const LETTER = 0.62;

/** Words that jump over the board after a good move. They leave by themselves. */
export function Cheer({ cheer, width }: { cheer: CheerKind; width: number }) {
  const party = cheer === 'party';
  const texts = useTexts();
  const lines = party ? texts.party : [texts.cheers[cheer]];
  const longest = Math.max(...lines.map((line) => line.length));
  const size = Math.min((width * 0.94) / (longest * LETTER), width * (party ? 0.27 : 0.17 + cheer * 0.012));
  const [color, outline] = COLORS[cheer];

  const leave = useSharedValue(0);
  useEffect(() => {
    const hold = party ? PARTY_WORDS_MS - LEAVE_MS : HOLD_MS;
    const away = { duration: LEAVE_MS, easing: Easing.in(Easing.quad), reduceMotion: ALWAYS };
    leave.set(withDelay(hold, withTiming(1, away), ALWAYS));
  }, [party, leave]);
  const leaving = useAnimatedStyle(() => ({
    opacity: 1 - leave.get(),
    transform: [{ translateY: -leave.get() * size * 0.7 }, { scale: 1 + leave.get() * 0.25 }],
  }));

  return (
    <Animated.View
      style={[styles.words, leaving]}
      pointerEvents="none"
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={lines.join(' ')}>
      {lines.map((line, row) => (
        <View key={line} style={[styles.line, { height: size * 1.12 }]}>
          {[...line].map((letter, i) => (
            <Letter
              key={i}
              letter={letter}
              size={size}
              color={color}
              outline={outline}
              // The word curves like a smile upside down.
              tilt={i - (line.length - 1) / 2}
              delay={(row * lines[0].length + i) * LETTER_MS}
            />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

type LetterProps = {
  letter: string;
  size: number;
  color: string;
  outline: string;
  /** How far it is from the middle of the word, in letters. */
  tilt: number;
  delay: number;
};

function Letter({ letter, size, color, outline, tilt, delay }: LetterProps) {
  const shown = useSharedValue(0);
  useEffect(() => {
    const jump = { mass: 1, damping: 11, stiffness: 260, reduceMotion: ALWAYS };
    shown.set(withDelay(delay, withSpring(1, jump), ALWAYS));
  }, [delay, shown]);
  const drop = tilt * tilt * size * 0.012;
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(shown.get() * 4, 1),
    transform: [
      { translateY: drop + (1 - shown.get()) * size * 0.5 },
      { rotate: `${tilt * 2.4}deg` },
      { scale: shown.get() },
    ],
  }));

  // Phones cut what leans out of the box of a text: the padding keeps the slanted letters whole.
  const lean = size * 0.25;
  const font = { fontSize: size, lineHeight: size * 1.4, paddingHorizontal: lean };
  const thick = size * 0.075;
  return (
    <Animated.View style={[{ marginHorizontal: -lean }, pop]}>
      {AROUND.map(([x, y], i) => (
        <Text
          key={i}
          allowFontScaling={false}
          style={[styles.letter, styles.outline, font, { color: outline, left: x * thick, top: y * thick + thick * 0.5 }]}>
          {letter}
        </Text>
      ))}
      <Text allowFontScaling={false} style={[styles.letter, font, { color }]}>
        {letter}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  words: {
    alignItems: 'center',
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  letter: {
    fontFamily: GAME_FONT,
    includeFontPadding: false,
  },
  outline: {
    position: 'absolute',
  },
});
