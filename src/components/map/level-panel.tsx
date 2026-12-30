import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { START_BOOSTERS, type StartBooster } from '@/game/boosters';
import { getLevel } from '@/game/levels';
import { usePurse } from '@/game/purse';
import { useTexts } from '@/i18n';
import { Balloon, useBalloon } from '../balloon';
import { BoosterButton } from '../booster-button';
import { BOOSTER_ICONS, whyNot } from '../booster-info';
import { CANDY_IMAGES } from '../game/candy';
import { PanelNumber } from '../game/top-panel';
import { PlayButton, WINDOW_PLAY_IMAGES } from '../play-button';
import { place, Pop, Window, WINDOW_IMAGES, WINDOW_WIDTH, type Box } from '../window';

// All in units of the window.
const HEIGHT = 1236;
export const LEVEL_PANEL_RATIO = WINDOW_WIDTH / HEIGHT;
const ORDER: Box = [60, 178, 880, 100];
const CANDY: Box = [368, 284, 264, 264];
const PICK: Box = [60, 568, 880, 84];
const BOOSTER = { top: 668, size: 244, centers: [204, 500, 796] };
/** As parts of a button. */
const BADGE = { x: 0.64, y: 0.62, size: 0.4 };
const BALLOON = { width: 560, fontSize: 48 };
const PLAY: Box = [166, 962, 668, 233];
/** Shown instead of the button while there is no life to play with. */
const WAIT: Box = [235, 988, 530, 164];

/** Shown before the window opens, so it opens complete. */
export const LEVEL_PANEL_IMAGES: number[] = [
  ...WINDOW_IMAGES,
  ...WINDOW_PLAY_IMAGES,
  require('@/assets/images/map/poder-escolhido.webp'),
  require('@/assets/images/map/coracao.webp'),
  require('@/assets/images/game/botao.webp'),
  require('@/assets/images/game/contador.webp'),
  ...START_BOOSTERS.map((type) => BOOSTER_ICONS[type]),
];

// When each part shows up, in ms after the window starts to fall.
const GOAL_AT = 330;
const BOOSTERS_AT = 430;
const PLAY_AT = 610;

type Props = {
  level: number;
  width: number;
  /** How far up the window starts to fall from. */
  drop: number;
  onPlay: (boosters: StartBooster[]) => void;
  onClose: () => void;
};

/** Shown over the map before a level: the candy to collect and the boosters to take. */
export function LevelPanel({ level, width, drop, onPlay, onClose }: Props) {
  const texts = useTexts();
  const { goal } = getLevel(level);
  const unit = width / WINDOW_WIDTH;
  const { lives, wait } = usePurse();
  const [picked, setPicked] = useState<StartBooster[]>([]);
  const [said, say] = useBalloon<{ type: StartBooster; text: string }>();

  const toggle = (type: StartBooster) =>
    setPicked((all) => (all.includes(type) ? all.filter((other) => other !== type) : [...all, type]));

  return (
    <Window
      title={texts.level(level)}
      width={width}
      height={HEIGHT}
      drop={drop}
      label={`${texts.level(level)}. ${texts.toCollect(goal.count)}`}
      onClose={onClose}>
      {() => (
        <>
          <PanelNumber value={texts.collect} box={ORDER} size={64} unit={unit} style={styles.text} />
          <Pop delay={GOAL_AT} style={place(CANDY, unit)}>
            <Image source={CANDY_IMAGES[goal.kind].plain} style={StyleSheet.absoluteFill} contentFit="contain" />
          </Pop>

          <PanelNumber value={texts.pickBoosters} box={PICK} size={56} unit={unit} style={styles.text} />
          {START_BOOSTERS.map((type, i) => (
            <Pop
              key={type}
              delay={BOOSTERS_AT + i * 80}
              style={place([BOOSTER.centers[i] - BOOSTER.size / 2, BOOSTER.top, BOOSTER.size, BOOSTER.size], unit)}>
              <BoosterButton
                type={type}
                size={BOOSTER.size * unit}
                picked={picked.includes(type)}
                badge={BADGE}
                onPress={(state) => {
                  const reason = whyNot(state, texts);
                  if (reason === null) toggle(type);
                  if (reason !== null) say({ type, text: reason });
                  else say(picked.includes(type) ? null : { type, text: texts.boosters[type].about });
                }}
                style={null}
              />
            </Pop>
          ))}

          {lives > 0 ? (
            <Pop delay={PLAY_AT} style={place(PLAY, unit)}>
              <PlayButton look="window" width={PLAY[2] * unit} onPress={() => onPlay(picked)} />
            </Pop>
          ) : (
            <Pop delay={PLAY_AT} style={place(WAIT, unit)}>
              <NoLives wait={wait} unit={unit} />
            </Pop>
          )}

          {said && (
            <Balloon
              key={said.type + said.text}
              text={said.text}
              x={BOOSTER.centers[START_BOOSTERS.indexOf(said.type)] * unit}
              bottom={(HEIGHT - BOOSTER.top) * unit}
              width={BALLOON.width * unit}
              from={50 * unit}
              to={950 * unit}
              fontSize={BALLOON.fontSize * unit}
            />
          )}
        </>
      )}
    </Window>
  );
}

/** An empty heart, and how long until it fills. */
function NoLives({ wait, unit }: { wait: number; unit: number }) {
  const texts = useTexts();
  const minutes = Math.floor(wait / 60);
  const seconds = wait % 60;
  return (
    <View
      style={[styles.wait, { borderRadius: WAIT[3] * unit, borderWidth: 7 * unit }]}
      accessible
      accessibilityLabel={texts.noLives(minutes, seconds)}>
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

const styles = StyleSheet.create({
  text: {
    color: '#870A14',
  },
  white: {
    color: '#FFFFFF',
  },
  wait: {
    flex: 1,
    backgroundColor: '#8E0416',
    borderColor: '#F5B81E',
  },
  empty: {
    opacity: 0.55,
  },
});
