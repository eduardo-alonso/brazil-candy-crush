import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Shrikhand_400Regular } from '@expo-google-fonts/shrikhand/400Regular';
import { useFonts } from 'expo-font';

import { GAME_FONT, SMALL_FONT } from './palette';

/** Loads the font of the panels. If it cannot load, the texts still show in the system one. */
export function useNumberFont() {
  const [loaded, error] = useFonts({
    [GAME_FONT]: Shrikhand_400Regular,
    [SMALL_FONT]: Fredoka_700Bold,
  });
  return loaded || error !== null;
}
