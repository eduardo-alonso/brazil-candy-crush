import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useBooster, type Booster, type BoosterState } from '@/game/boosters';
import { useTexts } from '@/i18n';
import { BOOSTER_ICONS, whyNot } from './booster-info';
import { PanelNumber } from './game/top-panel';
import { RoundButton } from './round-button';

type Props = {
  type: Booster;
  size: number;
  /** Waiting to be used on the board. */
  active?: boolean;
  /** Going into the level. Only for boosters that are picked before it. */
  picked?: boolean;
  /** Where the counter goes, from the top left corner, as parts of the size. */
  badge: { x: number; y: number; size: number };
  onPress: (state: BoosterState) => void;
  style: StyleProp<ViewStyle>;
};

/** A booster with how many are left. It is only faded until its level is reached. */
export function BoosterButton({ type, size, active, picked, badge, onPress, style }: Props) {
  const state = useBooster(type);
  const texts = useTexts();
  const mark = badge.size * size;
  const reason = whyNot(state, texts);

  return (
    <View style={[{ width: size, height: size }, style]}>
      <RoundButton
        icon={BOOSTER_ICONS[type]}
        label={`${texts.boosters[type].name}. ${reason ?? texts.have(state.count)}`}
        size={size}
        active={active}
        checked={picked}
        dimmed={reason !== null}
        onPress={() => onPress(state)}
      />
      {state.opensAt === null && (
        <View
          style={[styles.over, { left: badge.x * size, top: badge.y * size, width: mark, height: mark }]}
          pointerEvents="none">
          <Image
            source={
              picked
                ? require('@/assets/images/map/poder-escolhido.webp')
                : require('@/assets/images/game/contador.webp')
            }
            style={StyleSheet.absoluteFill}
          />
          {!picked && (
            <PanelNumber value={state.count} box={[0, 0, 66, 66]} size={46} unit={mark / 66} style={styles.count} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  over: {
    position: 'absolute',
    pointerEvents: 'none',
  },
  count: {
    color: '#FFFFFF',
  },
});
