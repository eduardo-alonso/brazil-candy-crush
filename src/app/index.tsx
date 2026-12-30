import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccount } from '@/account/account';
import { travel, useScreenReady } from '@/components/curtain/travel';
import { PreloadGame } from '@/components/game/preload';
import { useNumberFont } from '@/components/game/use-number-font';
import { AccountTag, GoogleButton } from '@/components/google-button';
import { PLAY_BUTTON_RATIO, PlayButton } from '@/components/play-button';
import { Scene } from '@/components/scene';

// inicio.webp has a lawn in the middle, where the button goes. All in pixels of that picture.
const PICTURE = { width: 841, height: 1870 };
const BUTTON = { centerY: 1265, width: 520 };
const MAX_BUTTON_WIDTH = 380;
/** The Google button under it, next to the size of the play button. */
const GOOGLE = { width: 0.94, height: 0.48, gap: 0.15 };
/** Short screens lose more of the path at the bottom than of the sign at the top. */
const ANCHOR = 0.3;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const account = useAccount();
  // Ready by the time the game opens.
  useNumberFont();
  useScreenReady(true);

  return (
    <Scene source={require('@/assets/images/game/inicio.webp')} picture={PICTURE} anchor={ANCHOR}>
      {({ screen, scale, top }) => {
        const width = Math.min(BUTTON.width * scale, MAX_BUTTON_WIDTH);
        const height = width / PLAY_BUTTON_RATIO;
        const google = { width: width * GOOGLE.width, height: height * GOOGLE.height };
        const both = height * (1 + GOOGLE.gap) + google.height;
        const lowest = screen.height - insets.bottom - both - height * 0.3;
        const place = Math.min(top + BUTTON.centerY * scale - height / 2, lowest);
        const below = {
          left: (screen.width - google.width) / 2,
          top: place + height * (1 + GOOGLE.gap),
        };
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
                  top: place,
                },
              ]}
            />
            {account ? (
              <AccountTag account={account} {...google} style={[styles.button, below]} />
            ) : (
              <GoogleButton {...google} style={[styles.button, below]} />
            )}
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
