import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { travel, useBackButton, useScreenReady } from '@/components/curtain/travel';
import { Board } from '@/components/game/board';
import { BottomPanel } from '@/components/game/bottom-panel';
import { TopPanel } from '@/components/game/top-panel';
import { useNumberFont } from '@/components/game/use-number-font';
import { Scene } from '@/components/scene';
import { BOOSTERS } from '@/game/levels';
import { addCoins, getPurse, POWER_PRICE, returnLife, STATE_COINS } from '@/game/purse';
import { getStars, nextLevel, saveLoss, saveWin } from '@/game/saved-progress';
import { useGame } from '@/game/use-game';

// fundo.webp has an empty area meant for the board. All in pixels of that picture.
const PICTURE = { width: 921, height: 1707 };
const BOARD = { centerY: 908, size: 740 };
const PANEL_MARGIN = 6;
const MAX_PANEL_WIDTH = 620;

/** The map is waiting underneath, unless the app was opened straight on this screen. */
const backToMap = () => travel(() => (router.canGoBack() ? router.back() : router.replace('/map')));

export default function GameScreen() {
  const params = useLocalSearchParams<{ level?: string; powers?: string }>();
  // Levels not open yet lead to the last one that is.
  const [level] = useState(() =>
    Math.min(Math.max(Math.floor(Number(params.level)) || 1, 1), nextLevel(getStars())),
  );
  const [powers] = useState(() =>
    BOOSTERS.map(({ type }) => type)
      .filter((type) => params.powers?.split(',').includes(type))
      .slice(0, Math.floor(getPurse().coins / POWER_PRICE)),
  );
  const game = useGame(level, powers, {
    onWin: (stars) => {
      returnLife();
      if (saveWin(level, stars)?.isStateDone) addCoins(STATE_COINS);
      backToMap();
    },
    onLose: () => {
      saveLoss(level);
      backToMap();
    },
  });
  const fontReady = useNumberFont();
  useScreenReady(fontReady);
  useBackButton(backToMap);
  const insets = useSafeAreaInsets();

  return (
    <GestureHandlerRootView style={styles.root}>
      <Scene source={require('@/assets/images/game/fundo.webp')} picture={PICTURE}>
        {({ screen, scale, width, top }) => {
          if (!fontReady) return null;
          const boardSize = Math.floor(Math.min(BOARD.size * scale, screen.width));
          const panelWidth = Math.min(screen.width, width, MAX_PANEL_WIDTH) - PANEL_MARGIN * 2;
          const panelLeft = (screen.width - panelWidth) / 2;
          return (
            <>
              {/* Before the board, so the effects fly over it. */}
              <TopPanel
                progress={game.progress}
                width={panelWidth}
                style={[styles.over, { left: panelLeft, top: insets.top + PANEL_MARGIN }]}
              />
              <View
                style={[
                  styles.over,
                  { left: (screen.width - boardSize) / 2, top: top + BOARD.centerY * scale - boardSize / 2 },
                ]}>
                <Board game={game} size={boardSize} />
              </View>
              <BottomPanel
                game={game}
                width={panelWidth}
                onLeave={backToMap}
                style={[styles.over, { left: panelLeft, bottom: insets.bottom + PANEL_MARGIN }]}
              />
            </>
          );
        }}
      </Scene>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  over: {
    position: 'absolute',
  },
});
