import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Palette } from '@/components/game/palette';
import { useNumberFont } from '@/components/game/use-number-font';
import { LevelMap } from '@/components/map/level-map';

export default function MapScreen() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useNumberFont();

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <View
        style={styles.root}
        onLayout={({ nativeEvent: { layout } }) => {
          // On web, a screen under another one measures zero: the map must stay as it was.
          if (layout.width > 0 && layout.height > 0) {
            setSize({ width: layout.width, height: layout.height });
          }
        }}>
        {size.width > 0 && <LevelMap width={size.width} height={size.height} />}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.sky,
    overflow: 'hidden',
  },
});
