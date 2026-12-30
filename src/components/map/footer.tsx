import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { useTexts } from '@/i18n';
import { Balloon, useBalloon } from '../balloon';
import { GAME_FONT } from '../game/palette';
import { PressScale } from '../window';

const MAX_WIDTH = 480;
const PADDING = 8;
const BUTTON_HEIGHT = 60;

/** Without the space the phone keeps for itself below. */
export const FOOTER_HEIGHT = BUTTON_HEIGHT + PADDING * 2;
/** Its round corners let this much of the map be seen behind it. */
export const FOOTER_RADIUS = 22;

export const FOOTER_IMAGES: number[] = [
  require('@/assets/images/map/icone-mapa.webp'),
  require('@/assets/images/map/icone-loja.webp'),
  require('@/assets/images/map/icone-config.webp'),
];

type Props = {
  width: number;
  /** Space the phone keeps for itself below. */
  inset: number;
  onSettings: () => void;
  /** Already on the map: goes back to the current level. */
  onMap: () => void;
};

/** The bar at the bottom of the map, with the way to everything else. */
export function Footer({ width, inset, onSettings, onMap }: Props) {
  const texts = useTexts();
  const [said, say] = useBalloon<string>();
  const [map, shop, settings] = FOOTER_IMAGES;
  // The longest label has to fit, in every language.
  const labelSize = Math.min(width / 31, 14);
  const buttons = [
    { icon: map, label: texts.map, onPress: onMap },
    // There is no shop yet.
    { icon: shop, label: texts.shop, onPress: () => say(texts.shopSoon) },
    { icon: settings, label: texts.settings, onPress: onSettings },
  ];

  return (
    <View style={[styles.bar, { height: FOOTER_HEIGHT + inset, paddingBottom: PADDING + inset }]}>
      <View style={styles.buttons}>
        {buttons.map(({ icon, label, onPress }) => (
          <PressScale key={icon} label={label} onPress={onPress} style={styles.button}>
            <View style={styles.face}>
              <View style={styles.shine} />
              <Image source={icon} style={styles.icon} contentFit="contain" />
              <Text allowFontScaling={false} numberOfLines={1} style={[styles.label, { fontSize: labelSize }]}>
                {label}
              </Text>
            </View>
          </PressScale>
        ))}
      </View>
      {said && (
        <Balloon
          key={said}
          text={said}
          x={width / 2}
          bottom={FOOTER_HEIGHT + inset - PADDING}
          width={240}
          from={0}
          to={width}
          fontSize={17}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: PADDING,
    alignItems: 'center',
    borderTopLeftRadius: FOOTER_RADIUS,
    borderTopRightRadius: FOOTER_RADIUS,
    backgroundColor: '#FDF0D5',
    backgroundImage: 'linear-gradient(180deg, #FFF6E3 0%, #FDF0D5 55%, #F9D99B 100%)',
    boxShadow: '0 -3px 0 #F2B01E, 0 -6px 12px rgba(60, 0, 20, 0.35)',
  },
  buttons: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MAX_WIDTH,
    paddingHorizontal: PADDING + 4,
    gap: PADDING,
  },
  button: {
    flex: 1,
    height: BUTTON_HEIGHT,
  },
  face: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#8E0416',
    backgroundColor: '#D4142E',
    backgroundImage: 'linear-gradient(180deg, #EE3A50 0%, #D4142E 45%, #AE0A22 100%)',
    boxShadow: '0 2px 4px rgba(90, 0, 20, 0.4)',
  },
  shine: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 3,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  icon: {
    width: 32,
    height: 32,
    marginTop: 3,
  },
  label: {
    fontFamily: GAME_FONT,
    includeFontPadding: false,
    lineHeight: 17,
    paddingHorizontal: 3,
    color: '#FFFFFF',
  },
});
