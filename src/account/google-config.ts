import type { Account } from './account';

// Made by the owner of the game in the Google Cloud console. See .env.example.
export const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
export const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export type SignIn =
  | { type: 'done'; account: Account }
  /** The player gave up. */
  | { type: 'cancelled' }
  /** No client id, or an app without the native part, as Expo Go. */
  | { type: 'setup' | 'unavailable' | 'failed' };
