import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BOOSTERS, type Booster } from '@/game/levels';
import type { useGame } from '@/game/use-game';
import { RoundButton } from '../round-button';
import { PanelNumber } from './top-panel';

// All in pixels of the original picture; painel-base.webp starts at 160.
const WIDTH = 1200;
const HEIGHT = 200;
const BUTTON = { top: 10, size: 168, centers: [280, 477, 679, 879, 1083] };
const BADGE = { top: 4, size: 66, centers: [237, 439, 640, 836, 1041] };
const GEAR = { left: -1, top: 32, width: 156, height: 160 };
const MENU = { height: 590, bottom: 182, padding: 16 };

const TOOLS: Record<Booster, { icon: number; label: string }> = {
  smash: { icon: require('@/assets/images/game/icone-colher.webp'), label: 'Quebrar um doce' },
  col: { icon: require('@/assets/images/game/icone-peneira.webp'), label: 'Limpar uma coluna' },
  bomb: { icon: require('@/assets/images/game/icone-coco.webp'), label: 'Explodir em volta de um doce' },
  shuffle: { icon: require('@/assets/images/game/icone-fue.webp'), label: 'Misturar os doces' },
  row: { icon: require('@/assets/images/game/icone-rolo.webp'), label: 'Limpar uma linha' },
};

type Props = {
  game: ReturnType<typeof useGame>;
  width: number;
  /** Leaves the level and goes back to the map. */
  onLeave: () => void;
  style: StyleProp<ViewStyle>;
};

/** The gear, with its little menu, and the boosters. */
export function BottomPanel({ game, width, onLeave, style }: Props) {
  const { progress, armed, hintsOn, pickBooster, restart, toggleHints } = game;
  const [open, setOpen] = useState(false);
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

        {BOOSTERS.map(({ type }, i) => {
          const count = progress.boosters[i];
          const badge = BADGE.size * unit;
          return (
            <View key={type} style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <RoundButton
                icon={TOOLS[type].icon}
                label={TOOLS[type].label}
                size={buttonSize}
                active={armed === i}
                dimmed={count === 0}
                disabled={count === 0}
                onPress={() => pickBooster(i)}
                style={{
                  position: 'absolute',
                  left: BUTTON.centers[i] * unit - buttonSize / 2,
                  top: BUTTON.top * unit,
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: BADGE.centers[i] * unit - badge / 2,
                  top: BADGE.top * unit,
                  width: badge,
                  height: badge,
                }}>
                <Image
                  source={require('@/assets/images/game/contador.webp')}
                  style={StyleSheet.absoluteFill}
                />
                <PanelNumber
                  value={count}
                  box={[0, 0, BADGE.size, BADGE.size]}
                  size={46}
                  unit={unit}
                  style={styles.count}
                />
              </View>
            </View>
          );
        })}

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
            label="Voltar ao mapa"
            size={buttonSize}
            onPress={onLeave}
          />
          <RoundButton
            icon={require('@/assets/images/game/icone-recomecar.webp')}
            label="Recomeçar a fase"
            size={buttonSize}
            onPress={() => {
              setOpen(false);
              restart();
            }}
          />
          <RoundButton
            icon={require('@/assets/images/game/icone-dica.webp')}
            label="Mostrar dicas"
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
      accessibilityLabel="Opções"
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
  count: {
    color: '#FFFFFF',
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
