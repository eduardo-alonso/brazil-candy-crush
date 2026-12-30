import { Image } from 'expo-image';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { CANDY_IMAGES } from '../game/candy';
import { curtainClosed, curtainOpened, getPhase, subscribe, useCurtainReset } from './travel';

const CLOSE_MS = 460;
const OPEN_MS = 520;
/** Width over height of the pictures. */
const DRIPS = 1080 / 330;
const WAVES = 1080 / 200;
const SIGN = 900 / 600;
const HOP_MS = 620;

const serverPhase = () => 'open' as const;

/** Red syrup runs down over the screen, with the sign of the game and candies hopping, and runs off. */
export function Curtain() {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const phase = useSyncExternalStore(subscribe, getPhase, serverPhase);
  useCurtainReset();

  /** 0 above the screen, 1 covering it, 2 below. */
  const fall = useSharedValue(0);
  const show = useSharedValue(0);
  const swing = useSharedValue(0);
  const hop = useSharedValue(0);

  useEffect(() => {
    if (phase === 'closing') {
      show.set(0);
      fall.set(0);
      fall.set(
        withTiming(1, { duration: CLOSE_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) }, () => {
          'worklet';
          scheduleOnRN(curtainClosed);
        }),
      );
      show.set(withDelay(CLOSE_MS * 0.55, withSpring(1, { mass: 1, damping: 13, stiffness: 170 })));
      swing.set(
        withDelay(
          CLOSE_MS * 0.55,
          withSequence(
            withTiming(5, { duration: 200, easing: Easing.out(Easing.quad) }),
            withSpring(0, { mass: 1, damping: 3, stiffness: 60 }),
          ),
        ),
      );
      hop.set(0);
      hop.set(withRepeat(withTiming(1, { duration: HOP_MS, easing: Easing.linear }), -1));
    } else if (phase === 'opening') {
      fall.set(
        withTiming(2, { duration: OPEN_MS, easing: Easing.bezier(0.5, 0, 0.7, 0.6) }, () => {
          'worklet';
          scheduleOnRN(curtainOpened);
        }),
      );
    } else if (phase === 'open') {
      cancelAnimation(hop);
      cancelAnimation(swing);
      fall.set(0);
    }
  }, [phase, fall, show, swing, hop]);

  // Wide windows would stretch the drips down half the screen.
  const drips = Math.min(width / DRIPS, height * 0.22);
  const waves = Math.min(width / WAVES, height * 0.12);
  const travel = height + drips + waves;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (fall.get() - 1) * travel }] }));

  const signWidth = Math.min(width * 0.86, height * 0.62, 460);
  const signHeight = signWidth / SIGN;
  const signStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (show.get() - 1) * signHeight * 1.2 },
      { rotate: `${swing.get()}deg` },
    ],
  }));
  const candy = Math.min(width * 0.17, height * 0.12, 92);

  return (
    <View
      style={styles.stage}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      pointerEvents={phase === 'open' ? 'none' : 'auto'}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.curtain, { top: -waves, height: travel }, slide]}>
        <Image
          source={require('@/assets/images/map/cortina-cima.webp')}
          style={{ width, height: waves }}
          contentFit="fill"
        />
        {/* One point over each edge, so no line shows between the pieces. */}
        <View style={[styles.syrup, { top: waves - 1, height: height + 2 }]} />
        <Image
          source={require('@/assets/images/map/cortina-raios.webp')}
          style={{ position: 'absolute', top: waves, width, height }}
          contentFit="fill"
        />
        <Image
          source={require('@/assets/images/map/cortina-baixo.webp')}
          style={{ position: 'absolute', bottom: 0, width, height: drips }}
          contentFit="fill"
        />
        <Animated.View
          style={[
            styles.sign,
            { top: waves, left: (width - signWidth) / 2, width: signWidth, height: signHeight },
            signStyle,
          ]}>
          <Image source={require('@/assets/images/map/placa.webp')} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <View style={[styles.candies, { top: waves + signHeight + (height - signHeight) * 0.4 - candy / 2 }]}>
          {CANDY_IMAGES.map(({ plain }, i) => (
            <Hopper key={plain} source={plain} index={i} size={candy} show={show} hop={hop} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

type HopperProps = {
  source: number;
  index: number;
  size: number;
  show: SharedValue<number>;
  hop: SharedValue<number>;
};

/** A candy that hops in turns with the others, squashed when it lands. */
function Hopper({ source, index, size, show, hop }: HopperProps) {
  const style = useAnimatedStyle(() => {
    const turn = (hop.get() - index * 0.13 + 1) % 1;
    // In the air for the first 60% of its turn.
    const air = Math.min(turn / 0.6, 1);
    const height = 4 * air * (1 - air);
    const landed = Math.max(turn - 0.6, 0) / 0.4;
    const squash = Math.sin(landed * Math.PI) * 0.16;
    return {
      transform: [
        { translateY: -height * size * 0.7 + (squash * size) / 2 },
        { scaleX: show.get() * (1 + squash - height * 0.06) },
        { scaleY: show.get() * (1 - squash + height * 0.08) },
      ],
    };
  });
  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 10,
  },
  curtain: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  syrup: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#D60E24',
  },
  sign: {
    position: 'absolute',
    transformOrigin: 'top',
  },
  candies: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
});
