import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';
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

import { getLevel, STARS, type Booster } from '@/game/levels';
import { POWER_PRICE, usePurse } from '@/game/purse';
import { CANDY_IMAGES } from '../game/candy';
import { TITLE_FONT } from '../game/palette';
import { PanelNumber } from '../game/top-panel';
import { PlayButton } from '../play-button';

// All in pixels of janela.webp: left, top, width and height.
type Box = [number, number, number, number];
const WIDTH = 1164;
const HEIGHT = 1351;
export const LEVEL_PANEL_RATIO = WIDTH / HEIGHT;
const STAR_BOXES: Box[] = [
  [262, 256, 202, 192],
  [480, 248, 202, 192],
  [698, 256, 202, 192],
];
const PLAY: Box = [244, 1034, 666, 232];
const CLOSE: Box = [925, 86, 168, 168];
/** Shown instead of the button while there is no life to play with. */
const WAIT: Box = [312, 1062, 530, 164];
/** In pixels from the corner of a power. */
const PRICE: Box = [-6, 196, 132, 66];
const CANDY: Box = [690, 474, 96, 96];
const POWERS: { type: Booster; image: number; label: string; box: Box; badge: Box }[] = [
  {
    type: 'smash',
    image: require('@/assets/images/map/poder-colher.webp'),
    label: 'Levar mais uma colher',
    box: [144, 718, 276, 288],
    badge: [151, 165, 108, 108],
  },
  {
    type: 'col',
    image: require('@/assets/images/map/poder-peneira.webp'),
    label: 'Levar mais uma peneira',
    box: [437, 718, 276, 288],
    badge: [154, 165, 108, 108],
  },
  {
    type: 'bomb',
    image: require('@/assets/images/map/poder-coco.webp'),
    label: 'Levar mais um coco',
    box: [728, 718, 276, 288],
    badge: [155, 165, 108, 108],
  },
];

/** Shown before the window opens, so it opens complete. */
export const LEVEL_PANEL_IMAGES: number[] = [
  require('@/assets/images/map/janela.webp'),
  require('@/assets/images/map/janela-estrela.webp'),
  require('@/assets/images/map/janela-estrela-cheia.webp'),
  require('@/assets/images/map/janela-fechar.webp'),
  require('@/assets/images/map/janela-jogar.webp'),
  require('@/assets/images/map/poder-escolhido.webp'),
  require('@/assets/images/map/moeda.webp'),
  require('@/assets/images/map/coracao.webp'),
  ...POWERS.map(({ image }) => image),
];

// When each part shows up, in ms after the window starts to fall.
const FALL_MS = 300;
const STARS_AT = 330;
const POWERS_AT = 520;
const PLAY_AT = 720;
const LEAVE_MS = 210;

const place = ([left, top, width, height]: Box, unit: number) =>
  ({
    position: 'absolute',
    left: left * unit,
    top: top * unit,
    width: width * unit,
    height: height * unit,
  }) as const;

type Props = {
  level: number;
  /** Best result so far. */
  stars: number;
  width: number;
  /** How far up the window starts to fall from. */
  drop: number;
  onPlay: (powers: Booster[]) => void;
  onClose: () => void;
};

/** Shown over the map before a level: its number, stars, goal and the powers to take. */
export function LevelPanel({ level, stars, width, drop, onPlay, onClose }: Props) {
  const { goal } = getLevel(level);
  const unit = width / WIDTH;
  const { lives, coins, wait } = usePurse();
  const [picked, setPicked] = useState<Booster[]>([]);
  const canPay = coins >= (picked.length + 1) * POWER_PRICE;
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
          withTiming(0.11, { duration: 80, easing: Easing.out(Easing.quad) }),
          withSpring(0, { mass: 1, damping: 9, stiffness: 300 }),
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

  const close = () => {
    if (leaving) return;
    setLeaving(true);
    shade.set(withTiming(0, { duration: LEAVE_MS }));
    exit.set(
      withTiming(1, { duration: LEAVE_MS, easing: Easing.in(Easing.back(1.6)) }, () => {
        'worklet';
        scheduleOnRN(onClose);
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

  const toggle = (type: Booster) =>
    setPicked(picked.includes(type) ? picked.filter((other) => other !== type) : [...picked, type]);

  return (
    <View style={styles.screen} accessibilityViewIsModal pointerEvents={leaving ? 'none' : 'auto'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shadeStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Fechar" />
      </Animated.View>
      <Animated.View style={[styles.window, { width, height: HEIGHT * unit }, windowStyle]}>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel={`Fase ${level}, ${stars} de 3 estrelas, meta de ${goal.count} doces. Escolha seus poderes`}>
          <Image source={require('@/assets/images/map/janela.webp')} style={StyleSheet.absoluteFill} />
          <PanelNumber
            value={`FASE ${level}`}
            box={[378, 70, 440, 150]}
            size={level > 99 ? 82 : level > 9 ? 94 : 104}
            unit={unit}
            style={styles.title}
          />
          {STARS.map((at, i) => (
            <PanelStar key={at} lit={i < stars} index={i} unit={unit} />
          ))}
          <PanelNumber
            value={`META: ${goal.count}`}
            box={[350, 467, 340, 110]}
            size={68}
            unit={unit}
            style={styles.goal}
          />
          <Pop delay={STARS_AT + 120} style={place(CANDY, unit)}>
            <Image
              source={CANDY_IMAGES[goal.kind].plain}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          </Pop>
        </View>

        {POWERS.map((power, i) => (
          <Pop key={power.type} delay={POWERS_AT + i * 80} style={place(power.box, unit)}>
            <Power
              image={power.image}
              label={power.label}
              badge={power.badge}
              unit={unit}
              picked={picked.includes(power.type)}
              canPay={canPay}
              onPress={() => toggle(power.type)}
            />
          </Pop>
        ))}

        {lives > 0 ? (
          <Pop delay={PLAY_AT} style={place(PLAY, unit)}>
            <PlayButton
              source={require('@/assets/images/map/janela-jogar.webp')}
              ratio={PLAY[2] / PLAY[3]}
              width={PLAY[2] * unit}
              onPress={() => onPlay(picked)}
            />
          </Pop>
        ) : (
          <Pop delay={PLAY_AT} style={place(WAIT, unit)}>
            <NoLives wait={wait} unit={unit} />
          </Pop>
        )}

        <PressScale onPress={close} label="Fechar" style={place(CLOSE, unit)}>
          <Image source={require('@/assets/images/map/janela-fechar.webp')} style={StyleSheet.absoluteFill} />
        </PressScale>
      </Animated.View>
    </View>
  );
}

/** An empty heart, and how long until it fills. */
function NoLives({ wait, unit }: { wait: number; unit: number }) {
  const minutes = Math.floor(wait / 60);
  const seconds = wait % 60;
  return (
    <View
      style={[styles.wait, { borderRadius: WAIT[3] * unit, borderWidth: 7 * unit }]}
      accessible
      accessibilityLabel={`Sem vidas. A próxima chega em ${minutes} minutos e ${seconds} segundos`}>
      <Image
        source={require('@/assets/images/map/coracao.webp')}
        style={[place([-22, -26, 200, 192], unit), styles.empty]}
      />
      <PanelNumber value={0} box={[-29, -33, 200, 178]} size={84} unit={unit} style={styles.white} />
      <PanelNumber
        value={`${minutes}:${String(seconds).padStart(2, '0')}`}
        box={[170, -7, 330, 164]}
        size={82}
        unit={unit}
        style={styles.white}
      />
    </View>
  );
}

/** Jumps out of nowhere after a while, a little too big at first. */
function Pop({
  delay,
  style,
  children,
}: {
  delay: number;
  style: ReturnType<typeof place>;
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
function PressScale({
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
  style: ReturnType<typeof place> | typeof StyleSheet.absoluteFill;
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

type PowerProps = {
  image: number;
  label: string;
  badge: Box;
  unit: number;
  picked: boolean;
  /** There are coins for one more. */
  canPay: boolean;
  onPress: () => void;
};

/** A power to start the level with one more of. The plus turns into a check. */
function Power({ image, label, badge, unit, picked, canPay, onPress }: PowerProps) {
  const blocked = !picked && !canPay;
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() * 14 * unit }] }));
  const press = () => {
    if (!blocked) {
      onPress();
      return;
    }
    // No: there are not enough coins.
    const swing = (to: number) => withTiming(to, { duration: 55 });
    shake.set(withSequence(swing(-1), swing(1), swing(-0.7), swing(0.5), swing(0)));
  };
  const check = useSharedValue(0);
  useEffect(() => {
    check.set(picked ? withSpring(1, { mass: 1, damping: 11, stiffness: 300 }) : withTiming(0, { duration: 120 }));
  }, [picked, check]);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: check.get() }] }));

  return (
    <PressScale
      onPress={press}
      label={`${label}, ${POWER_PRICE} moedas`}
      checked={picked}
      style={StyleSheet.absoluteFill}>
      <Image source={image} style={[StyleSheet.absoluteFill, blocked && styles.blocked]} />
      <Animated.View
        style={[
          place(PRICE, unit),
          styles.price,
          { borderRadius: PRICE[3] * unit, borderWidth: 4 * unit },
          shakeStyle,
        ]}>
        <Image source={require('@/assets/images/map/moeda.webp')} style={place([-10, -10, 74, 76], unit)} />
        <PanelNumber
          value={POWER_PRICE}
          box={[58, -4, 62, 66]}
          size={48}
          unit={unit}
          style={blocked ? styles.short : styles.white}
        />
      </Animated.View>
      <Animated.View style={[place(badge, unit), checkStyle]}>
        <Image source={require('@/assets/images/map/poder-escolhido.webp')} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </PressScale>
  );
}

function PanelStar({ lit, index, unit }: { lit: boolean; index: number; unit: number }) {
  const delay = STARS_AT + index * 90;
  const shine = useSharedValue(0);
  useEffect(() => {
    if (!lit) return;
    shine.set(withDelay(delay + 230, withSpring(1, { mass: 1, damping: 13, stiffness: 190 })));
  }, [lit, delay, shine]);
  const shineStyle = useAnimatedStyle(() => ({
    opacity: Math.min(shine.get() * 3, 1),
    // Lands on the outline from above, turning.
    transform: [{ scale: 1.9 - shine.get() * 0.9 }, { rotate: `${(1 - shine.get()) * -70}deg` }],
  }));

  return (
    <Pop delay={delay} style={place(STAR_BOXES[index], unit)}>
      <Image source={require('@/assets/images/map/janela-estrela.webp')} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, shineStyle]}>
        <Image
          source={require('@/assets/images/map/janela-estrela-cheia.webp')}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Pop>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shade: {
    backgroundColor: 'rgba(20, 30, 60, 0.55)',
  },
  window: {
    transformOrigin: 'bottom',
  },
  title: {
    fontFamily: TITLE_FONT,
    color: '#870A14',
  },
  white: {
    color: '#FFFFFF',
  },
  short: {
    color: '#FF9C9C',
  },
  blocked: {
    opacity: 0.45,
  },
  price: {
    backgroundColor: '#064B70',
    borderColor: '#F5B81E',
  },
  wait: {
    flex: 1,
    backgroundColor: '#8E0416',
    borderColor: '#F5B81E',
  },
  empty: {
    opacity: 0.55,
  },
  goal: {
    fontFamily: TITLE_FONT,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 20, 40, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
});
