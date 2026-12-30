import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { getLevel, STARS, type Progress } from '@/game/levels';
import { useTexts } from '@/i18n';
import { CANDY_IMAGES } from './candy';
import { GAME_FONT } from './palette';

// All in pixels of painel-topo.webp.
const WIDTH = 1200;
const TOP_PANEL_RATIO = WIDTH / 230;
const BAR = { left: 35, top: 97, width: 407, height: 59 };
const STAR = { top: 30, size: 68, centers: [166, 306, 410] };
const LOW_MOVES = 5;
const MOVES: [number, number, number, number] = [500, 66, 204, 100];
const GOAL = { left: 815, top: 48, size: 120 };

/** Where things that fly to and from the panel meet it, from its top left corner. */
export function panelSpots(width: number) {
  const unit = width / WIDTH;
  return {
    moves: { x: (MOVES[0] + MOVES[2] / 2) * unit, y: (MOVES[1] + MOVES[3] / 2) * unit },
    goal: {
      x: (GOAL.left + GOAL.size / 2) * unit,
      y: (GOAL.top + GOAL.size / 2) * unit,
      size: GOAL.size * unit,
    },
  };
}

type Props = {
  progress: Progress;
  /** Candies that already count for the goal, but are still on their way to the panel. */
  arriving: number;
  width: number;
  style: StyleProp<ViewStyle>;
};

/** Score and stars on the left, level and moves in the middle, goal on the right. */
export function TopPanel({ progress, arriving, width, style }: Props) {
  const texts = useTexts();
  const { level, moves, score } = progress;
  const left = progress.left + arriving;
  const { goal, fullScore } = getLevel(level);
  const unit = width / WIDTH;
  const filled = Math.min(score / fullScore, 1);

  return (
    <View
      style={[{ width, aspectRatio: TOP_PANEL_RATIO }, style]}
      accessible
      accessibilityLabel={texts.progress(level, moves, score, left)}>
      <Image source={require('@/assets/images/game/painel-topo.webp')} style={StyleSheet.absoluteFill} />

      <ScoreBar filled={filled} unit={unit} />
      {STARS.map((at, i) => (
        <Star key={at} lit={filled >= at} center={STAR.centers[i] * unit} unit={unit} />
      ))}
      <PanelNumber
        value={score}
        box={[BAR.left, BAR.top, BAR.width, BAR.height]}
        size={46}
        unit={unit}
        style={styles.white}
      />

      <PanelNumber value={level} box={[520, 8, 164, 42]} size={42} unit={unit} style={styles.engraved} />
      <PanelNumber
        value={moves}
        box={MOVES}
        size={84}
        unit={unit}
        style={styles.moves}
        bump={moves <= LOW_MOVES}
      />

      <Image
        source={CANDY_IMAGES[goal.kind].plain}
        style={{
          position: 'absolute',
          left: GOAL.left * unit,
          top: GOAL.top * unit,
          width: GOAL.size * unit,
          height: GOAL.size * unit,
        }}
        contentFit="contain"
      />
      <PanelNumber value={left} box={[945, 58, 180, 100]} size={78} unit={unit} style={styles.white} bump />
    </View>
  );
}

function ScoreBar({ filled, unit }: { filled: number; unit: number }) {
  const width = BAR.width * unit;
  const progress = useSharedValue(filled);
  useEffect(() => {
    progress.set(withTiming(filled, { duration: 450, easing: Easing.out(Easing.quad) }));
  }, [filled, progress]);
  // The full bar slides in from the left, so its end stays round.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.get() - 1) * width }] }));
  const height = BAR.height * unit;

  return (
    <View
      style={[
        styles.bar,
        { left: BAR.left * unit, top: BAR.top * unit, width, height, borderRadius: height / 2 },
      ]}>
      <Animated.View style={[{ width, height }, slide]}>
        <Image
          source={require('@/assets/images/game/barra-pontos.webp')}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
        />
      </Animated.View>
    </View>
  );
}

function Star({ lit, center, unit }: { lit: boolean; center: number; unit: number }) {
  const size = STAR.size * unit;
  const scale = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    scale.set(lit ? withSpring(1, { damping: 7, stiffness: 180 }) : withTiming(0, { duration: 200 }));
  }, [lit, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: center - size / 2, top: STAR.top * unit, width: size, height: size },
        pop,
      ]}>
      <Image source={require('@/assets/images/game/estrela.webp')} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

type NumberProps = {
  value: number | string;
  /** left, top, width and height, in pixels of the picture. */
  box: [number, number, number, number];
  size: number;
  unit: number;
  style: StyleProp<TextStyle>;
  /** Jumps whenever the value changes. */
  bump?: boolean;
};

export function PanelNumber({
  value,
  box: [left, top, width, height],
  size,
  unit,
  style,
  bump,
}: NumberProps) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!bump) return;
    scale.set(withSequence(withTiming(1.25, { duration: 90 }), withTiming(1, { duration: 200 })));
  }, [value, bump, scale]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.number,
        { left: left * unit, top: top * unit, width: width * unit, height: height * unit },
        jump,
      ]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[styles.digits, { fontSize: size * unit, lineHeight: size * unit * 1.45, paddingHorizontal: size * unit * 0.2 }, style]}>
        {value}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    overflow: 'hidden',
  },
  number: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digits: {
    // The slanted digits lean out of their box: the padding set above keeps them whole.
    fontFamily: GAME_FONT,
    includeFontPadding: false,
    textAlign: 'center',
  },
  white: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(60, 0, 20, 0.6)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  engraved: {
    color: '#B3182B',
    textShadowColor: 'rgba(255, 190, 190, 0.7)',
    textShadowOffset: { width: 0, height: 0.7 },
    textShadowRadius: 0.5,
  },
  moves: {
    color: '#7D0512',
    textShadowColor: 'rgba(255, 190, 190, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0.5,
  },
});
