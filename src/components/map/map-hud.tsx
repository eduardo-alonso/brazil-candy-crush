import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { LAST_LEVEL, LEVELS_PER_STATE } from '@/game/levels';
import { MAX_LIVES, usePurse } from '@/game/purse';
import { getHintsOn, saveHintsOn } from '@/game/settings';
import { PanelNumber } from '../game/top-panel';
import { RoundButton } from '../round-button';

// All in pixels of barra-jogador.webp.
const WIDTH = 1430;
const HEIGHT = 366;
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
      accessibilityLabel={`Estado ${state}, ${done ? LEVELS_PER_STATE : won % LEVELS_PER_STATE} de ${LEVELS_PER_STATE} fases, ${lives} vidas, ${coins} moedas`}
      style={[{ width, height: HEIGHT * unit }, slide]}>
      <Image source={require('@/assets/images/map/barra-jogador.webp')} style={StyleSheet.absoluteFill} />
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
        value={lives === MAX_LIVES ? 'Full' : clock(wait)}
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

// In pixels of canto.webp, which has a border of a few empty ones.
const CORNER = { width: 238, height: 248, left: 2, bottom: 4 };
const COG = { left: 14, top: 80, size: 148 };

type CornerProps = { size: number; /** Space the phone keeps for itself below. */ inset: number; onHome: () => void };

/** The gear in the corner, with its little menu. */
export function CornerMenu({ size, inset, onHome }: CornerProps) {
  const [open, setOpen] = useState(false);
  const unit = size / CORNER.width;
  const height = CORNER.height * unit;
  const button = size * 0.66;
  const padding = size * 0.08;
  const menuHeight = button * 2 + padding * 3;

  const turn = useSharedValue(0);
  const press = useSharedValue(0);
  useEffect(() => {
    turn.set(withSpring(open ? 1 : 0, { mass: 1, damping: 10, stiffness: 120 }));
  }, [open, turn]);
  const cog = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get() * 120}deg` }, { scale: 1 + press.get() * 0.12 }],
  }));

  return (
    <>
      {open && (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setOpen(false)}
          accessibilityLabel="Fechar as opções"
        />
      )}
      {/* Tall enough for the menu too: Android ignores touches outside the parent. */}
      <View
        pointerEvents="box-none"
        style={[styles.corner, { width: size, height: height + inset + menuHeight + padding * 2 }]}>
        {open && (
          <Menu
            button={button}
            padding={padding}
            bottom={height + inset + padding}
            height={menuHeight}
            onHome={() => {
              setOpen(false);
              onHome();
            }}
          />
        )}
        <Pressable
          onPress={() => setOpen(!open)}
          onPressIn={() => press.set(withTiming(1, { duration: 70 }))}
          onPressOut={() => press.set(withSpring(0, { damping: 8, stiffness: 260 }))}
          accessibilityRole="button"
          accessibilityLabel="Opções"
          accessibilityState={{ expanded: open }}
          style={[styles.corner, { width: size, height: height + inset }]}>
          {inset > 0 && (
            <View
              style={[
                styles.foot,
                { width: (CORNER.width - CORNER.left * 2 - 2) * unit, height: inset + CORNER.bottom * unit + 1 },
              ]}
            />
          )}
          <Image
            source={require('@/assets/images/map/canto.webp')}
            style={{
              position: 'absolute',
              left: -CORNER.left * unit,
              bottom: inset - CORNER.bottom * unit,
              width: size,
              height,
            }}
          />
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: (COG.left - CORNER.left) * unit,
                top: (COG.top + CORNER.bottom) * unit,
                width: COG.size * unit,
                height: COG.size * unit,
              },
              cog,
            ]}>
            <Image
              source={require('@/assets/images/map/canto-engrenagem.webp')}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </Pressable>
      </View>
    </>
  );
}

type MenuProps = { button: number; padding: number; bottom: number; height: number; onHome: () => void };

function Menu({ button, padding, bottom, height, onHome }: MenuProps) {
  const [hintsOn, setHintsOn] = useState(getHintsOn);
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.set(withSpring(1, { mass: 1, damping: 15, stiffness: 230 }));
  }, [grow]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: grow.get() }] }));

  return (
    <Animated.View
      style={[
        styles.menu,
        { left: padding, bottom, width: button + padding * 2, height, borderRadius: button, padding },
        pop,
      ]}>
      <RoundButton
        icon={require('@/assets/images/map/icone-casa.webp')}
        label="Tela inicial"
        size={button}
        onPress={onHome}
      />
      <RoundButton
        icon={require('@/assets/images/game/icone-dica.webp')}
        label="Mostrar dicas"
        size={button}
        dimmed={!hintsOn}
        checked={hintsOn}
        onPress={() => {
          setHintsOn(!hintsOn);
          saveHintsOn(!hintsOn);
        }}
      />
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
  corner: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
  foot: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: '#D00008',
  },
  menu: {
    position: 'absolute',
    justifyContent: 'space-between',
    transformOrigin: 'bottom',
    backgroundColor: '#DE2438',
    borderWidth: 1,
    borderColor: '#F7707C',
    boxShadow: '0 2px 5px rgba(90, 0, 20, 0.45)',
  },
});
