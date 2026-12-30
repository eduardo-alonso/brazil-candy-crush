import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { travel, useBackButton, useScreenReady } from '@/components/curtain/travel';
import { Board, boardFrame } from '@/components/game/board';
import { BottomPanel } from '@/components/game/bottom-panel';
import { Cheer } from '@/components/game/cheer';
import { Flights } from '@/components/game/flights';
import { LeaveWarning } from '@/components/game/leave-warning';
import { SkipParty } from '@/components/game/skip-party';
import { panelSpots, TopPanel } from '@/components/game/top-panel';
import { useNumberFont } from '@/components/game/use-number-font';
import { Scene } from '@/components/scene';
import { getCount, START_BOOSTERS } from '@/game/boosters';
import { addCoins, returnLife, STATE_COINS } from '@/game/purse';
import { getStars, nextLevel, saveLoss, saveWin } from '@/game/saved-progress';
import { useGame } from '@/game/use-game';

// fundo.webp has an empty area meant for the board. All in pixels of that picture.
const PICTURE = { width: 921, height: 1707 };
const BOARD = { centerY: 908, size: 740 };
const PANEL_MARGIN = 6;
const MAX_PANEL_WIDTH = 620;
const MAX_WARNING_WIDTH = 400;
/** The words sit a little above the middle of the board. */
const CHEER_AT = 0.3;

/** The map is waiting underneath, unless the app was opened straight on this screen. */
const backToMap = () => travel(() => (router.canGoBack() ? router.back() : router.replace('/map')));

export default function GameScreen() {
  const params = useLocalSearchParams<{ level?: string; boosters?: string }>();
  // Levels not open yet lead to the last one that is.
  const [level] = useState(() =>
    Math.min(Math.max(Math.floor(Number(params.level)) || 1, 1), nextLevel(getStars())),
  );
  const [boosters] = useState(() =>
    START_BOOSTERS.filter((type) => params.boosters?.split(',').includes(type) && getCount(type) > 0),
  );
  const game = useGame(level, boosters, {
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
  /** What the player asked for, waiting for a yes because it costs a life. */
  const [asking, setAsking] = useState<'leave' | 'restart' | null>(null);
  const ask = (wish: 'leave' | 'restart') => {
    if (game.partying) game.skip();
    else if (game.isAtStake()) setAsking(wish);
    else if (wish === 'leave') backToMap();
    else game.restart();
  };
  useBackButton(() => ask('leave'));
  const insets = useSafeAreaInsets();

  return (
    <GestureHandlerRootView style={styles.root}>
      <Scene source={require('@/assets/images/game/fundo.webp')} picture={PICTURE}>
        {({ screen, scale, width, top }) => {
          if (!fontReady) return null;
          const boardSize = Math.floor(Math.min(BOARD.size * scale, screen.width));
          const panelWidth = Math.min(screen.width, width, MAX_PANEL_WIDTH) - PANEL_MARGIN * 2;
          const panelLeft = (screen.width - panelWidth) / 2;
          const panelTop = insets.top + PANEL_MARGIN;
          const boardLeft = (screen.width - boardSize) / 2;
          const boardTop = top + BOARD.centerY * scale - boardSize / 2;
          const frame = boardFrame(game.shape, boardSize);
          const spots = panelSpots(panelWidth);
          const onScreen = <T extends { x: number; y: number }>(spot: T) => ({
            ...spot,
            x: panelLeft + spot.x,
            y: panelTop + spot.y,
          });
          return (
            <>
              {/* Before the board, so the effects fly over it. */}
              <TopPanel
                progress={game.progress}
                arriving={game.fliers.length}
                width={panelWidth}
                style={[styles.over, { left: panelLeft, top: panelTop }]}
              />
              <View style={[styles.over, { left: boardLeft, top: boardTop }]}>
                <Board game={game} size={boardSize} />
              </View>
              <BottomPanel
                game={game}
                width={panelWidth}
                onLeave={() => ask('leave')}
                onRestart={() => ask('restart')}
                style={[styles.over, { left: panelLeft, bottom: insets.bottom + PANEL_MARGIN }]}
              />
              <Flights
                fliers={game.fliers}
                sparks={game.sparks}
                grid={{ x: boardLeft + frame.left, y: boardTop + frame.top }}
                cell={frame.cell}
                goal={onScreen(spots.goal)}
                moves={onScreen(spots.moves)}
              />
              {game.cheer && (
                <View
                  key={game.cheer.id}
                  style={[styles.over, styles.cheer, { top: boardTop + boardSize * CHEER_AT }]}
                  pointerEvents="none">
                  <Cheer cheer={game.cheer.cheer} width={boardSize} />
                </View>
              )}
              {game.partying && (
                <SkipParty bottom={insets.bottom + panelWidth * 0.2 + PANEL_MARGIN} onSkip={game.skip} />
              )}
              {/* A move still playing may win the level meanwhile: then there is nothing to lose. */}
              {asking && game.progress.left > 0 && (
                <LeaveWarning
                  restarts={asking === 'restart'}
                  losesBoosters={boosters.length > 0 && !game.restarted}
                  width={Math.min(screen.width * 0.9, MAX_WARNING_WIDTH)}
                  drop={screen.height}
                  onStay={() => setAsking(null)}
                  onLeave={() => {
                    setAsking(null);
                    if (asking === 'leave') backToMap();
                    else game.restart();
                  }}
                />
              )}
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
  cheer: {
    left: 0,
    right: 0,
  },
});
