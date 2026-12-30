import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { travel, useScreenReady } from '@/components/curtain/travel';
import { PreloadGame } from '@/components/game/preload';
import { useNumberFont } from '@/components/game/use-number-font';
import { PLAY_BUTTON_RATIO, PlayButton } from '@/components/play-button';
import { Scene } from '@/components/scene';

// inicio.webp has a lawn in the middle, where the button goes. All in pixels of that picture.
const PICTURE = { width: 841, height: 1870 };
const BUTTON = { centerY: 1265, width: 520 };
const MAX_BUTTON_WIDTH = 380;
/** Short screens lose more of the path at the bottom than of the sign at the top. */
const ANCHOR = 0.3;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  // Ready by the time the game opens.
  useNumberFont();
  useScreenReady(true);

  return (
    <Scene source={require('@/assets/images/game/inicio.webp')} picture={PICTURE} anchor={ANCHOR}>
      {({ screen, scale, top }) => {
        const width = Math.min(BUTTON.width * scale, MAX_BUTTON_WIDTH);
        const height = width / PLAY_BUTTON_RATIO;
        const lowest = screen.height - insets.bottom - height * 1.4;
        return (
          <>
            <PreloadGame />
            <PlayButton
              width={width}
              onPress={() => travel(() => router.push('/map'))}
              style={[
                styles.button,
                {
                  left: (screen.width - width) / 2,
                  top: Math.min(top + BUTTON.centerY * scale - height / 2, lowest),
                },
              ]}
            />
          </>
        );
      }}
    </Scene>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
  },
});
