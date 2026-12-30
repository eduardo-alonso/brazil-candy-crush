import type { SharedValue } from 'react-native-reanimated';

import type { Journey } from './journey';
import type { View } from './world';

export type MapProps = {
  view: View;
  /** How far the player has scrolled, in units of the ground. */
  camera: SharedValue<number>;
  /** Level under the finger, or 0. */
  pressed: SharedValue<number>;
  journey: SharedValue<Journey>;
  /** Ms since the celebration of a win began, or -1. */
  party: SharedValue<number>;
  /** Address of the photo of the player, for the marker, or null for the monster. */
  photo: string | null;
  /** Off while another screen is on top. */
  active: boolean;
  /** Called once the pictures are ready. */
  onReady: () => void;
};
