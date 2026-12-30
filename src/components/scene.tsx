import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Palette } from './game/palette';

/** Wider windows than this show the whole picture in the middle instead of cropping it. */
const WIDE = 0.8;

/** Where the picture ended up on the screen. Its pixels times `scale` are screen points. */
export type Frame = {
  screen: { width: number; height: number };
  scale: number;
  width: number;
  top: number;
};

type Props = {
  source: number;
  /** Size of the picture, in pixels. */
  picture: { width: number; height: number };
  /** Which part stays when the height is cropped: 0 keeps the top, 1 the bottom. */
  anchor?: number;
  /** Drawn over the picture, once the size of the screen is known. */
  children: (frame: Frame) => ReactNode;
};

/** A full screen picture with things placed over it. */
export function Scene({ source, picture, anchor = 0.5, children }: Props) {
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const { width, height } = screen;

  const wide = width > height * WIDE;
  const scale = wide ? height / picture.height : Math.max(width / picture.width, height / picture.height);
  const size = { width: picture.width * scale, height: picture.height * scale };
  const top = (height - size.height) * anchor;

  return (
    <View
      style={styles.root}
      onLayout={({ nativeEvent: { layout } }) => setScreen({ width: layout.width, height: layout.height })}>
      <StatusBar style="light" />
      {width > 0 && (
        <>
          {wide && (
            <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={30} />
          )}
          <Image
            source={source}
            style={[styles.picture, size, { left: (width - size.width) / 2, top }]}
            contentFit="fill"
          />
          {children({ screen, scale, width: size.width, top })}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.sky,
    // Effects near the edge must not make the web page scroll.
    overflow: 'hidden',
  },
  picture: {
    position: 'absolute',
  },
});
