import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { TOOLS, type Tool } from '@/game/boosters';
import type { useGame } from '@/game/use-game';
import { useTexts } from '@/i18n';
import { Balloon, useBalloon } from '../balloon';
import { BoosterButton } from '../booster-button';
import { whyNot } from '../booster-info';
import { RoundButton } from '../round-button';

// All in pixels of the original picture; painel-base.webp starts at 160.
const WIDTH = 1200;
const HEIGHT = 200;
const BUTTON = { top: 10, size: 168, centers: [280, 477, 679, 879, 1083] };
/** As parts of a button. */
const BADGE = { x: -0.05, y: -0.04, size: 0.4 };
const BALLOON = { width: 620, bottom: 176, fontSize: 44 };
const GEAR = { left: -1, top: 32, width: 156, height: 160 };
const MENU = { height: 590, bottom: 182, padding: 16 };

type Props = {
  game: ReturnType<typeof useGame>;
  width: number;
  /** The player wants to go back to the map. */
  onLeave: () => void;
  onRestart: () => void;
  style: StyleProp<ViewStyle>;
};

/** The gear, with its little menu, and the boosters. */
export function BottomPanel({ game, width, onLeave, onRestart, style }: Props) {
  const { armed, hintsOn, pickBooster, toggleHints } = game;
  const texts = useTexts();
  const [open, setOpen] = useState(false);
  /** Why the booster just touched can not be used. */
  const [refused, refuse] = useBalloon<{ type: Tool; text: string }>();
  const said = refused ?? (armed && { type: armed, text: texts.boosters[armed].about });
  const unit = width / WIDTH;
  const buttonSize = BUTTON.size * unit;

  return (
    // Tall enough for the menu too: Android ignores touches outside the parent.
    <View style={[{ width, height: (MENU.bottom + MENU.height) * unit }, style]} pointerEvents="box-none">
      <View style={[styles.panel, { height: HEIGHT * unit }]} pointerEvents="box-none">
        <Image
          source={require('@/assets/images/game/painel-base.webp')}
          style={{
            position: 'absolute',
            left: 160 * unit,
            top: 0,
            width: 1040 * unit,
            height: HEIGHT * unit,
          }}
        />

        {TOOLS.map((type, i) => (
          <BoosterButton
            key={type}
            type={type}
            size={buttonSize}
            active={armed === type}
            badge={BADGE}
            onPress={(state) => {
              const text = whyNot(state, texts);
              refuse(text === null ? null : { type, text });
              if (text === null) pickBooster(type);
            }}
            style={{
              position: 'absolute',
              left: BUTTON.centers[i] * unit - buttonSize / 2,
              top: BUTTON.top * unit,
            }}
          />
        ))}

        {said && (
          <Balloon
            key={said.type + said.text}
            text={said.text}
            x={BUTTON.centers[TOOLS.indexOf(said.type)] * unit}
            bottom={BALLOON.bottom * unit}
            width={BALLOON.width * unit}
            from={0}
            to={width}
            fontSize={BALLOON.fontSize * unit}
          />
        )}

        <Gear open={open} unit={unit} onPress={() => setOpen(!open)} />
      </View>

      {open && (
        <View
          style={[
            styles.menu,
            {
              bottom: MENU.bottom * unit,
              width: buttonSize + MENU.padding * 2 * unit,
              height: MENU.height * unit,
              borderRadius: buttonSize,
              padding: MENU.padding * unit,
            },
          ]}>
          <RoundButton
            icon={require('@/assets/images/map/icone-mapa.webp')}
            label={texts.backToMap}
            size={buttonSize}
            onPress={() => {
              setOpen(false);
              onLeave();
            }}
          />
          <RoundButton
            icon={require('@/assets/images/game/icone-recomecar.webp')}
            label={texts.restartLevel}
            size={buttonSize}
            onPress={() => {
              setOpen(false);
              onRestart();
            }}
          />
          <RoundButton
            icon={require('@/assets/images/game/icone-dica.webp')}
            label={texts.hints}
            size={buttonSize}
            dimmed={!hintsOn}
            checked={hintsOn}
            onPress={toggleHints}
          />
        </View>
      )}
    </View>
  );
}

function Gear({ open, unit, onPress }: { open: boolean; unit: number; onPress: () => void }) {
  const { options } = useTexts();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withSpring(open ? 1 : 0, { damping: 12, stiffness: 140 }));
  }, [open, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 60}deg` }] }));

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={options}
      accessibilityState={{ expanded: open }}
      style={{
        position: 'absolute',
        left: GEAR.left * unit,
        top: GEAR.top * unit,
        width: GEAR.width * unit,
        height: GEAR.height * unit,
      }}>
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <Image source={require('@/assets/images/game/engrenagem.webp')} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  menu: {
    position: 'absolute',
    left: 0,
    justifyContent: 'space-between',
    backgroundColor: '#DE2438',
    borderWidth: 1,
    borderColor: '#F7707C',
    boxShadow: '0 2px 5px rgba(90, 0, 20, 0.45)',
  },
});
