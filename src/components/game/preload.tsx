import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { TOOLS } from '@/game/boosters';
import { BOOSTER_ICONS } from '../booster-info';
import { CANDY_IMAGES } from './candy';

const GAME_IMAGES: number[] = [
  require('@/assets/images/game/fundo.webp'),
  ...CANDY_IMAGES.map(({ plain }) => plain),
  require('@/assets/images/game/painel-topo.webp'),
  require('@/assets/images/game/painel-base.webp'),
  require('@/assets/images/game/barra-pontos.webp'),
  require('@/assets/images/game/estrela.webp'),
  require('@/assets/images/game/engrenagem.webp'),
  require('@/assets/images/game/botao.webp'),
  require('@/assets/images/game/contador.webp'),
  ...TOOLS.map((type) => BOOSTER_ICONS[type]),
];

/** Loads what the game shows first, unseen, so it opens complete. */
export function PreloadGame() {
  return <Preload images={GAME_IMAGES} />;
}

export function Preload({ images }: { images: number[] }) {
  return (
    <View style={styles.hidden} pointerEvents="none">
      {images.map((source) => (
        <Image key={source} source={source} style={styles.image} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    opacity: 0,
  },
  image: {
    position: 'absolute',
    width: 44,
    height: 44,
  },
});
