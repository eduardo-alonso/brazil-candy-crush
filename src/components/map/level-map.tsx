import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useAccount } from '@/account/account';
import { getStars, nextLevel, takeLoss, takeWin, useStars } from '@/game/saved-progress';
import { useTexts } from '@/i18n';
import { travel, useBackButton, useScreenReady, whenSeen } from '../curtain/travel';
import { Preload, PreloadGame } from '../game/preload';
import { RoundButton } from '../round-button';
import { CoinRain } from './coin-rain';
import { Footer, FOOTER_HEIGHT, FOOTER_IMAGES, FOOTER_RADIUS } from './footer';
import { HOP_AT, HOP_MS, PARTY_MS, type Journey } from './journey';
import { LEVEL_PANEL_IMAGES, LEVEL_PANEL_RATIO, LevelPanel } from './level-panel';
import { coinSpot, PLAYER_BAR_RATIO, PlayerBar } from './map-hud';
import { MapLayer } from './map-layer';
import { SettingsPanel, SETTINGS_RATIO } from './settings-panel';
import { MARKER_FACE } from './sprites';
import { StateBanner } from './state-banner';
import { STATES } from './states';
import { cameraFor, cameraLimits, createView, levelUnder, regionInView } from './world';

/** Dragging near the crest would fling the map away: there it moves as if closer. */
const SLOWEST_SCALE = 0.62;
/** Further than this from the current level, a button to go back to it shows up. */
const AWAY = 420;
const MARGIN = 12;
/** Width over height of marcador.webp. */
const MARKER_RATIO = 180 / 226;
const MAX_BAR_WIDTH = 480;
/** The curtain has to be out of the way before the celebration starts. */
const CURTAIN_MS = 350;
/** After a loss, the heart beats before the level is offered again. */
const LOSS_MS = 1300;

const IMAGES = [...LEVEL_PANEL_IMAGES, ...FOOTER_IMAGES, require('@/assets/images/map/placa-estado.webp')];

const goHome = () => travel(() => (router.canGoBack() ? router.back() : router.replace('/')));

const settled = (stars: number[]): Journey => ({
  stars,
  current: nextLevel(stars),
  won: 0,
  isNew: false,
});

type Props = { width: number; height: number };

/** The path of levels. It scrolls up towards the next ones. */
export function LevelMap({ width, height }: Props) {
  const insets = useSafeAreaInsets();
  /** The map ends behind the round corners of the footer. */
  const mapHeight = height - FOOTER_HEIGHT - insets.bottom + FOOTER_RADIUS;
  const view = useMemo(() => createView(width, mapHeight), [width, mapHeight]);
  const photo = useAccount()?.photo ?? null;
  const stars = useStars();
  const current = nextLevel(stars);
  const [from, to] = cameraLimits(view);

  const [first] = useState(getStars);
  const camera = useSharedValue(cameraFor(view, nextLevel(first)) + 520);
  const pressed = useSharedValue(0);
  const journey = useSharedValue(settled(first));
  const party = useSharedValue(-1);
  const shown = useSharedValue(0);
  /** On while the map glides to the current level by itself. */
  const arriving = useSharedValue(true);

  const [open, setOpen] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const [away, setAway] = useState(false);
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState(false);
  /** Lives and coins may change in front of the player. */
  const [live, setLive] = useState(false);
  /** The state on the screen, to show its name. */
  const [region, setRegion] = useState<number | null>(null);
  /** Coins on their way to the bar, and the level to offer once they land. */
  const [rain, setRain] = useState<{ next: number | null } | null>(null);
  useScreenReady(ready);
  useBackButton(goHome);
  const focused = useIsFocused();

  // Glides to the current level when the map shows up, and stays on it if the window changes size.
  const arrived = useRef(false);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    if (!ready) return;
    shown.set(withTiming(1, { duration: 260 }));
    return whenSeen(() => {
      setSeen(true);
      const target = cameraFor(view, nextLevel(getStars()));
      camera.set(
        arrived.current
          ? target
          : withDelay(
              120,
              withTiming(target, { duration: 1100, easing: Easing.out(Easing.cubic) }, () => {
                'worklet';
                arriving.set(false);
              }),
            ),
      );
      arrived.current = true;
    });
  }, [ready, view, camera, shown, arriving]);

  // Back from a level: celebrate it, walk to the next one and offer to play it.
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const giveUp = whenSeen(() => {
        const win = takeWin();
        setLive(!win?.isStateDone);
        if (!win) {
          const lost = takeLoss();
          if (lost > 0) timer = setTimeout(() => setOpen(lost), LOSS_MS);
          return;
        }
        const saved = getStars();
        const next = nextLevel(saved);
        journey.set({ stars: saved, current: next, won: win.level, isNew: win.isNew });
        party.set(0);
        party.set(
          withDelay(CURTAIN_MS, withTiming(PARTY_MS, { duration: PARTY_MS, easing: Easing.linear })),
        );
        camera.set(
          withSequence(
            withTiming(cameraFor(view, win.level), { duration: 250 }),
            withDelay(
              CURTAIN_MS + HOP_AT - 250,
              withTiming(cameraFor(view, win.isNew ? next : win.level), {
                duration: HOP_MS + 200,
                easing: Easing.inOut(Easing.quad),
              }),
            ),
          ),
        );
        timer = setTimeout(() => {
          timer = undefined;
          party.set(-1);
          journey.set(settled(saved));
          const offered = win.isNew ? next : null;
          if (win.isStateDone) setRain({ next: offered });
          else setOpen(offered);
        }, CURTAIN_MS + PARTY_MS);
      });
      return () => {
        giveUp();
        setLive(false);
        setRain(null);
        if (timer === undefined) return;
        clearTimeout(timer);
        party.set(-1);
        journey.set(settled(getStars()));
      };
    }, [camera, journey, party, view]),
  );

  useAnimatedReaction(
    () => Math.abs(camera.get() - cameraFor(view, current)) > AWAY && party.get() < 0,
    (isAway, before) => {
      if (isAway !== before) scheduleOnRN(setAway, isAway);
    },
  );

  useAnimatedReaction(
    () => (arriving.get() ? -1 : regionInView(view, camera.get())),
    (now, before) => {
      if (now >= 0 && now !== before) scheduleOnRN(setRegion, now);
    },
  );

  const onRainDone = useCallback(() => {
    setLive(true);
    setRain(null);
    if (rain && rain.next !== null) setOpen(rain.next);
  }, [rain]);

  const pan = usePanGesture({
    minDistance: 10,
    onActivate: () => {
      'worklet';
      cancelAnimation(camera);
      pressed.set(0);
    },
    onUpdate: (event) => {
      'worklet';
      if (party.get() >= 0) return;
      // The ground sticks to the finger: further away, the same drag covers more of it.
      const seen = (event.y - view.vanish) / (view.height - view.vanish);
      const scale = Math.max(seen, SLOWEST_SCALE);
      const moved = (event.changeY * view.half) / ((view.height - view.vanish) * scale * scale);
      const position = camera.get();
      // The top gives a little and springs back. Level 1 is a firm floor.
      const beyond = position > to && moved > 0;
      camera.set(Math.max(position + moved * (beyond ? 0.3 : 1), from));
    },
    onDeactivate: (event) => {
      'worklet';
      if (party.get() >= 0) return;
      const pace = view.half / ((view.height - view.vanish) * 0.55);
      const velocity = event.velocityY * pace;
      const glide = { velocity, deceleration: 0.9965, clamp: [from, to] as [number, number] };
      const springs = velocity > 0 || camera.get() > to;
      camera.set(
        withDecay(springs ? { ...glide, rubberBandEffect: true, rubberBandFactor: 0.9 } : glide),
      );
    },
  });

  const choose = (level: number) => {
    if (level <= current) setOpen(level);
  };
  const tap = useTapGesture({
    // A slow, careful press still counts.
    maxDuration: 1500,
    onBegin: (event) => {
      'worklet';
      if (party.get() >= 0) return;
      // Putting the finger down stops the map, as in any list.
      // The first glide goes on, or a hasty tap would leave the map half way.
      if (!arriving.get()) cancelAnimation(camera);
      pressed.set(levelUnder(view, camera.get(), event.x, event.y));
    },
    onActivate: () => {
      'worklet';
      const level = pressed.get();
      if (level > 0) scheduleOnRN(choose, level);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(0);
    },
  });
  const gesture = useCompetingGestures(pan, tap);

  const goToCurrent = () => {
    // The celebration moves the map by itself.
    if (party.get() >= 0) return;
    camera.set(
      withTiming(cameraFor(view, current), { duration: 800, easing: Easing.inOut(Easing.cubic) }),
    );
  };

  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const buttonSize = Math.min(60 * view.unit, 76);
  const barWidth = Math.min(width - MARGIN, MAX_BAR_WIDTH);
  const barTop = insets.top + MARGIN / 2;
  const coin = coinSpot(barWidth);

  return (
    <>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.map, fade]} collapsable={false}>
          <MapLayer
            view={view}
            camera={camera}
            pressed={pressed}
            journey={journey}
            party={party}
            photo={photo}
            active={focused}
            onReady={onReady}
          />
        </Animated.View>
      </GestureDetector>
      {/* The board opens complete when a level is chosen. */}
      {ready && (
        <>
          <PreloadGame />
          <Preload images={IMAGES} />
        </>
      )}

      <View style={[styles.top, { top: barTop }]} pointerEvents="none">
        <PlayerBar won={stars.length} width={barWidth} shown={seen} live={live && focused} />
      </View>
      {region !== null && (
        <View
          style={[styles.top, { top: barTop + barWidth / PLAYER_BAR_RATIO + MARGIN / 2 }]}
          pointerEvents="none">
          <StateBanner key={region} name={STATES[region].name} width={barWidth * 0.8} />
        </View>
      )}
      <View
        style={[styles.over, { right: insets.right + MARGIN, bottom: FOOTER_HEIGHT + insets.bottom + MARGIN }]}
        pointerEvents="box-none">
        <GoToCurrent
          shown={away}
          size={buttonSize * 1.1}
          photo={photo}
          onPress={goToCurrent}
        />
      </View>

      <Footer
        width={width}
        inset={insets.bottom}
        onSettings={() => setSettings(true)}
        onMap={goToCurrent}
      />

      {rain && (
        <CoinRain
          from={{ x: width / 2, y: height * 0.6 }}
          to={{ x: (width - barWidth) / 2 + coin.x, y: barTop + coin.y, size: coin.size }}
          onDone={onRainDone}
        />
      )}

      {open !== null && (
        <LevelPanel
          key={open}
          level={open}
          width={Math.min(width * 0.95, height * 0.8 * LEVEL_PANEL_RATIO, 480)}
          drop={height}
          onPlay={(boosters) =>
            travel(() => {
              setOpen(null);
              router.push({
                pathname: '/game',
                params: { level: String(open), boosters: boosters.join(',') },
              });
            })
          }
          onClose={() => setOpen(null)}
        />
      )}

      {settings && (
        <SettingsPanel
          width={Math.min(width * 0.95, height * 0.8 * SETTINGS_RATIO, 480)}
          drop={height}
          onHome={() => {
            setSettings(false);
            goHome();
          }}
          onClose={() => setSettings(false)}
        />
      )}
    </>
  );
}

type GoToCurrentProps = { shown: boolean; size: number; photo: string | null; onPress: () => void };

function GoToCurrent({ shown, size, photo, onPress }: GoToCurrentProps) {
  const { goToCurrent } = useTexts();
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.set(shown ? withSpring(1, { damping: 11, stiffness: 190 }) : withTiming(0, { duration: 140 }));
  }, [shown, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={pop} pointerEvents={shown ? 'auto' : 'none'} aria-hidden={!shown}>
      <RoundButton
        icon={require('@/assets/images/map/marcador.webp')}
        label={goToCurrent}
        size={size}
        onPress={onPress}>
        {photo && <Image source={photo} style={[styles.face, faceIn(size * 0.74)]} contentFit="cover" />}
      </RoundButton>
    </Animated.View>
  );
}

/** Where the face of marcador.webp is, in a square this big. */
function faceIn(size: number) {
  const width = size * MARKER_RATIO;
  const radius = MARKER_FACE.radius * width;
  return {
    left: size / 2 - radius,
    top: MARKER_FACE.y * width - radius,
    width: radius * 2,
    height: radius * 2,
    borderRadius: radius,
  };
}

const styles = StyleSheet.create({
  face: {
    position: 'absolute',
  },
  map: {
    // On web, the browser must leave the drag to the map.
    userSelect: 'none',
  },
  over: {
    position: 'absolute',
  },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
