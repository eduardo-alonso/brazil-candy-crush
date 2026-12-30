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
  /** Off while another screen is on top. */
  active: boolean;
  /** Called once the pictures are ready. */
  onReady: () => void;
};
