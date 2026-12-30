import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTexts } from '@/i18n';
import { Choice, place, Pop, Window, WINDOW_WIDTH, type Box } from '../window';
import { PanelNumber } from './top-panel';

// All in units of the window.
const HEIGHT = 1090;
const HEART: Box = [330, 200, 340, 326];
const LOSS: Box = [590, 380, 176, 132];
const TEXT: Box = [70, 556, 860, 100];
const MORE: Box = [70, 646, 860, 76];
const STAY: Box = [130, 744, 740, 144];
const LEAVE: Box = [130, 908, 740, 116];

type Props = {
  /** What the player asked for: going back to the map, or starting over. */
  restarts: boolean;
  /** The boosters picked for the level are used up. */
  losesBoosters: boolean;
  width: number;
  drop: number;
  onStay: () => void;
  onLeave: () => void;
};

/** Asks before a level in progress is given up, because it costs a life. */
export function LeaveWarning({ restarts, losesBoosters, width, drop, onStay, onLeave }: Props) {
  const unit = width / WINDOW_WIDTH;
  const texts = useTexts();
  const action = restarts ? texts.restart : texts.leave;
  const warning = texts.losesLife;
  const more = losesBoosters ? texts.losesBoosters : texts.losesProgress;

  // The heart beats, worried.
  const beat = useSharedValue(0);
  useEffect(() => {
    const pump = (to: number, duration: number) => withTiming(to, { duration, easing: Easing.out(Easing.quad) });
    beat.set(
      withDelay(700, withRepeat(withSequence(pump(1, 110), pump(0.2, 130), pump(0.8, 110), pump(0, 260), pump(0, 620)), -1)),
    );
  }, [beat]);
  const beating = useAnimatedStyle(() => ({ transform: [{ scale: 1 + beat.get() * 0.09 }] }));

  return (
    <Window
      title={`${action}?`}
      width={width}
      height={HEIGHT}
      drop={drop}
      label={`${action}? ${warning} ${more}`}
      onClose={onStay}>
      {(close) => (
        <>
          <Animated.View style={[place(HEART, unit), beating]} pointerEvents="none">
            <Image source={require('@/assets/images/map/coracao.webp')} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <Pop delay={520} style={[place(LOSS, unit), styles.loss, { borderRadius: 66 * unit, borderWidth: 7 * unit }]}>
            <PanelNumber value="-1" box={[-7, -7, LOSS[2], LOSS[3]]} size={84} unit={unit} style={styles.white} />
          </Pop>
          <PanelNumber value={warning} box={TEXT} size={66} unit={unit} style={styles.warning} />
          <PanelNumber value={more} box={MORE} size={46} unit={unit} style={styles.more} />

          <Choice label={texts.keepPlaying} box={STAY} unit={unit} size={60} look="green" onPress={() => close()} />
          <Choice label={action} box={LEAVE} unit={unit} size={52} look="plain" onPress={() => close(onLeave)} />
        </>
      )}
    </Window>
  );
}

const styles = StyleSheet.create({
  loss: {
    backgroundColor: '#064B70',
    borderColor: '#F5B81E',
  },
  white: {
    color: '#FFFFFF',
  },
  warning: {
    color: '#870A14',
  },
  more: {
    color: '#8A4B2A',
  },
});
