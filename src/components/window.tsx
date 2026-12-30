import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTexts } from '@/i18n';
import { PanelNumber } from './game/top-panel';

/** Every window is drawn this many units wide, whatever its size on the screen. */
export const WINDOW_WIDTH = 1000;
/** Left, top, width and height, in units of the window. */
export type Box = [number, number, number, number];

const PLAQUE: Box = [200, 0, 600, 150];
const CLOSE: Box = [846, 34, 146, 146];
/** The frame hangs from the middle of the plaque. */
const FRAME_TOP = 62;

const FALL_MS = 300;
const LEAVE_MS = 210;

export const WINDOW_IMAGES: number[] = [require('@/assets/images/map/janela-fechar.webp')];

export const place = ([left, top, width, height]: Box, unit: number) =>
  ({
    position: 'absolute',
    left: left * unit,
    top: top * unit,
    width: width * unit,
    height: height * unit,
  }) as const;

type Props = {
  title: string;
  /** In points. */
  width: number;
  /** In units. */
  height: number;
  /** How far up it starts to fall from. */
  drop: number;
  /** Read aloud when the window opens. */
  label: string;
  /** The window has already left the screen. */
  onClose: () => void;
  /** `close` makes the window leave, and then may do something else than `onClose`. */
  children: (close: (then?: () => void) => void) => ReactNode;
};

/** A window over the whole screen. It drops from above and bounces on the floor. */
export function Window({ title, width, height, drop, label, onClose, children }: Props) {
  const unit = width / WINDOW_WIDTH;
  const texts = useTexts();
  const [leaving, setLeaving] = useState(false);

  const shade = useSharedValue(0);
  const fall = useSharedValue(0);
  /** Above zero the window is squashed against the floor, below it is stretched. */
  const squash = useSharedValue(-0.08);
  const exit = useSharedValue(0);
  useEffect(() => {
    shade.set(withTiming(1, { duration: 220 }));
    fall.set(withTiming(1, { duration: FALL_MS, easing: Easing.in(Easing.quad) }));
    squash.set(
      withDelay(
        FALL_MS,
        withSequence(
          withTiming(0.09, { duration: 80, easing: Easing.out(Easing.quad) }),
          withSpring(0, { mass: 1, damping: 12, stiffness: 300 }),
        ),
      ),
    );
  }, [shade, fall, squash]);
  const shadeStyle = useAnimatedStyle(() => ({ opacity: shade.get() }));
  const windowStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.get(),
    transform: [
      { translateY: (fall.get() - 1) * drop + exit.get() * 60 },
      { scaleX: (1 + squash.get()) * (1 - exit.get() * 0.35) },
      { scaleY: (1 - squash.get()) * (1 - exit.get() * 0.35) },
    ],
  }));

  const close = (then: () => void = onClose) => {
    if (leaving) return;
    setLeaving(true);
    shade.set(withTiming(0, { duration: LEAVE_MS }));
    exit.set(
      withTiming(1, { duration: LEAVE_MS, easing: Easing.in(Easing.back(1.6)) }, () => {
        'worklet';
        scheduleOnRN(then);
      }),
    );
  };

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  });

  return (
    <View style={styles.screen} accessibilityViewIsModal pointerEvents={leaving ? 'none' : 'auto'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shadeStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel={texts.close} />
      </Animated.View>
      <Animated.View style={[styles.window, { width, height: height * unit }, windowStyle]}>
        <View style={StyleSheet.absoluteFill} accessible accessibilityLabel={label}>
          <View
            style={[
              styles.frame,
              { top: FRAME_TOP * unit, borderRadius: 104 * unit, padding: 30 * unit, borderWidth: 5 * unit },
            ]}>
            <View style={[styles.paper, { borderRadius: 72 * unit, borderWidth: 9 * unit }]} />
          </View>
          <View style={[styles.plaque, place(PLAQUE, unit), { borderRadius: 75 * unit, borderWidth: 7 * unit }]}>
            <View
              style={[styles.shine, { left: 48 * unit, right: 48 * unit, top: 14 * unit, height: 26 * unit, borderRadius: 13 * unit }]}
            />
          </View>
          <PanelNumber value={title} box={PLAQUE} size={titleSize(title)} unit={unit} style={styles.title} />
        </View>

        {children(close)}

        <PressScale onPress={() => close()} label={texts.close} style={place(CLOSE, unit)}>
          <Image source={require('@/assets/images/map/janela-fechar.webp')} style={StyleSheet.absoluteFill} />
        </PressScale>
      </Animated.View>
    </View>
  );
}

/** Long titles get smaller letters. */
const titleSize = (title: string) => Math.min(92, 800 / title.length);

/** Jumps out of nowhere after a while, a little too big at first. */
export function Pop({
  delay,
  style,
  children,
}: {
  delay: number;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.set(withDelay(delay, withSpring(1, { mass: 1, damping: 14, stiffness: 230 })));
  }, [delay, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={[style, pop]}>{children}</Animated.View>;
}

/** Grows under the finger. */
export function PressScale({
  onPress,
  label,
  checked,
  style,
  children,
}: {
  onPress: () => void;
  label: string;
  /** Only for things that can be picked. */
  checked?: boolean;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const press = useSharedValue(0);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 + press.get() * 0.08 }] }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => press.set(withTiming(1, { duration: 70 }))}
      onPressOut={() => press.set(withSpring(0, { damping: 8, stiffness: 260 }))}
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={style}>
      <Animated.View style={[StyleSheet.absoluteFill, scale]}>{children}</Animated.View>
    </Pressable>
  );
}

type ChoiceProps = {
  label: string;
  /** What it is about, read aloud before the label. */
  hint?: string;
  box: Box;
  unit: number;
  size: number;
  look: 'green' | 'red' | 'plain';
  checked?: boolean;
  onPress: () => void;
};

/** A wide button of a window. */
export function Choice({ label, hint, box, unit, size, look, checked, onPress }: ChoiceProps) {
  const [, , width, height] = box;
  return (
    <PressScale
      onPress={onPress}
      label={hint ? `${hint}: ${label}` : label}
      checked={checked}
      style={place(box, unit)}>
      <View
        style={[StyleSheet.absoluteFill, styles[look], { borderRadius: height * unit, borderWidth: 6 * unit }]}
      />
      <PanelNumber
        value={label}
        box={[0, 0, width, height]}
        size={size}
        unit={unit}
        style={[styles.choice, look === 'plain' && styles.onPlain]}
      />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  choice: {
    color: '#FFFFFF',
  },
  onPlain: {
    color: '#B00E24',
  },
  green: {
    backgroundColor: '#2E9E2A',
    backgroundImage: 'linear-gradient(180deg, #4FBF3A 0%, #2A9428 55%, #1C7A20 100%)',
    borderColor: '#145C18',
    boxShadow: '0 3px 6px rgba(40, 40, 0, 0.35)',
  },
  red: {
    backgroundColor: '#D4142E',
    backgroundImage: 'linear-gradient(180deg, #EE3A50 0%, #D4142E 45%, #AE0A22 100%)',
    borderColor: '#8E0416',
    boxShadow: '0 3px 6px rgba(90, 0, 20, 0.35)',
  },
  plain: {
    backgroundColor: '#FFF6E3',
    borderColor: '#C8102A',
  },
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shade: {
    backgroundColor: 'rgba(20, 30, 60, 0.6)',
  },
  window: {
    transformOrigin: 'bottom',
  },
  frame: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#C8102A',
    backgroundImage: 'linear-gradient(180deg, #E5304A 0%, #C8102A 30%, #A50A20 100%)',
    borderColor: '#8E0416',
    boxShadow: '0 6px 14px rgba(60, 0, 20, 0.45)',
  },
  paper: {
    flex: 1,
    backgroundColor: '#FDF0D5',
    backgroundImage: 'linear-gradient(180deg, #FFF6E3 0%, #FDF0D5 60%, #F9D99B 100%)',
    borderColor: '#F2B01E',
  },
  plaque: {
    backgroundColor: '#FFC814',
    backgroundImage: 'linear-gradient(180deg, #FFDC3C 0%, #FFC814 55%, #F2A80C 100%)',
    borderColor: '#D98A06',
    boxShadow: '0 3px 6px rgba(110, 50, 0, 0.4)',
  },
  shine: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  title: {
    color: '#870A14',
  },
});
