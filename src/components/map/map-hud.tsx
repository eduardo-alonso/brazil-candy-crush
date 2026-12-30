import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useAccount } from '@/account/account';
import { LAST_LEVEL, LEVELS_PER_STATE } from '@/game/levels';
import { MAX_LIVES, usePurse } from '@/game/purse';
import { useTexts } from '@/i18n';
import { PanelNumber } from '../game/top-panel';

// All in pixels of barra-jogador.webp.
const WIDTH = 1430;
const HEIGHT = 366;
/** Inside the frame of the monster. */
const PHOTO = { left: 67, top: 38, width: 258, height: 206, radius: 36 };
const TRACK = { left: 150, top: 266, width: 227, height: 54 };
const BADGE = { left: 4, top: 210, width: 156, height: 154 };
const HEART = { left: 415, top: 4, width: 200, height: 192 };
const COIN = { left: 905, top: -2, width: 212, height: 216 };

export const PLAYER_BAR_RATIO = WIDTH / HEIGHT;
/** The middle of the coin, from the top left corner of a bar this wide. */
export const coinSpot = (width: number) => ({
  x: ((COIN.left + COIN.width / 2) * width) / WIDTH,
  y: ((COIN.top + COIN.height / 2) * width) / WIDTH,
  size: (COIN.width * width) / WIDTH,
});

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Keeps the last value until it may change in front of the player. */
function useHeld<T>(value: T, live: boolean) {
  const [held, setHeld] = useState(value);
  if (live && held !== value) setHeld(value);
  return live ? value : held;
}

type BarProps = {
  /** How many levels were won. */
  won: number;
  width: number;
  /** The map can be seen: time to come in. */
  shown: boolean;
  /** Off while the player is not looking, or something still has to happen first. */
  live: boolean;
};

/** The player at the top of the map: the state of the trip and how much of it is done, lives and coins. */
export function PlayerBar({ won: wins, width, shown, live }: BarProps) {
  const texts = useTexts();
  const photo = useAccount()?.photo;
  const { lives, coins, wait } = useHeld(usePurse(live), live);
  const won = useHeld(wins, live);
  const unit = width / WIDTH;
  const done = won >= LAST_LEVEL;
  const state = Math.floor(Math.min(won, LAST_LEVEL - 1) / LEVELS_PER_STATE) + 1;
  const part = done ? 1 : (won % LEVELS_PER_STATE) / LEVELS_PER_STATE;

  const enter = useSharedValue(0);
  useEffect(() => {
    if (shown) enter.set(withDelay(250, withSpring(1, { mass: 1, damping: 14, stiffness: 130 })));
  }, [shown, enter]);
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (enter.get() - 1) * HEIGHT * unit * 2 }],
  }));

  const filled = useSharedValue(part);
  useEffect(() => {
    filled.set(withTiming(part, { duration: 700, easing: Easing.out(Easing.quad) }));
  }, [part, filled]);
  const track = TRACK.width * unit;
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (filled.get() - 1) * track }] }));

  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityLabel={texts.player(
        state,
        done ? LEVELS_PER_STATE : won % LEVELS_PER_STATE,
        LEVELS_PER_STATE,
        lives,
        coins,
      )}
      style={[{ width, height: HEIGHT * unit }, slide]}>
      <Image source={require('@/assets/images/map/barra-jogador.webp')} style={StyleSheet.absoluteFill} />
      {photo && (
        // Until it loads, or without internet, the monster stays.
        <Image
          source={photo}
          style={{
            position: 'absolute',
            left: PHOTO.left * unit,
            top: PHOTO.top * unit,
            width: PHOTO.width * unit,
            height: PHOTO.height * unit,
            borderTopLeftRadius: PHOTO.radius * unit,
            borderTopRightRadius: PHOTO.radius * unit,
          }}
          contentFit="cover"
        />
      )}
      <View
        style={[
          styles.track,
          {
            left: TRACK.left * unit,
            top: TRACK.top * unit,
            width: track,
            height: TRACK.height * unit,
            borderRadius: (TRACK.height * unit) / 2,
          },
        ]}>
        <Animated.View style={[{ width: track, height: TRACK.height * unit }, fill]}>
          <Image
            source={require('@/assets/images/game/barra-pontos.webp')}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
          />
        </Animated.View>
      </View>
      <Image
        source={require('@/assets/images/map/selo-nivel.webp')}
        style={{
          position: 'absolute',
          left: BADGE.left * unit,
          top: BADGE.top * unit,
          width: BADGE.width * unit,
          height: BADGE.height * unit,
        }}
      />
      <PanelNumber
        value={state}
        box={[BADGE.left, BADGE.top, BADGE.width, BADGE.height]}
        size={state > 9 ? 62 : 76}
        unit={unit}
        style={styles.badge}
        bump
      />

      <Beat of={lives} box={HEART} unit={unit}>
        <Image source={require('@/assets/images/map/coracao.webp')} style={StyleSheet.absoluteFill} />
        <PanelNumber
          value={lives}
          box={[0, 0, HEART.width, HEART.height - 14]}
          size={78}
          unit={unit}
          style={styles.white}
        />
      </Beat>
      <PanelNumber
        value={lives === MAX_LIVES ? texts.livesFull : clock(wait)}
        box={[618, 42, 264, 122]}
        size={lives === MAX_LIVES ? 76 : 62}
        unit={unit}
        style={styles.pill}
      />
      <Beat of={coins} box={COIN} unit={unit}>
        <Image source={require('@/assets/images/map/moeda.webp')} style={StyleSheet.absoluteFill} />
      </Beat>
      <PanelNumber value={coins} box={[1118, 44, 258, 122]} size={76} unit={unit} style={styles.pill} bump />
    </Animated.View>
  );
}

type BeatProps = {
  /** Beats when this changes. */
  of: number;
  box: { left: number; top: number; width: number; height: number };
  unit: number;
  children: ReactNode;
};

function Beat({ of, box, unit, children }: BeatProps) {
  const scale = useSharedValue(1);
  const last = useRef(of);
  useEffect(() => {
    if (last.current === of) return;
    last.current = of;
    scale.set(
      withSequence(
        withTiming(1.45, { duration: 130, easing: Easing.out(Easing.quad) }),
        withSpring(1, { mass: 1, damping: 9, stiffness: 220 }),
      ),
    );
  }, [of, scale]);
  const beat = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: box.left * unit,
          top: box.top * unit,
          width: box.width * unit,
          height: box.height * unit,
        },
        beat,
      ]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: 'absolute',
    overflow: 'hidden',
  },
  badge: {
    color: '#5E0410',
  },
  white: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(120, 0, 40, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  pill: {
    color: '#5E0418',
  },
});
