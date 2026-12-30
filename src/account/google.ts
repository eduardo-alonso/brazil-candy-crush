import { Platform, TurboModuleRegistry } from 'react-native';

import { IOS_CLIENT_ID, WEB_CLIENT_ID, type SignIn } from './google-config';

/** The library, or null where the app was built without it. There, just importing it would throw. */
function load() {
  if (!TurboModuleRegistry.get('RNGoogleSignin')) return null;
  const { GoogleSignin } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
  return GoogleSignin;
}

/** Nothing to get ready on phones. */
export function prepareGoogle() {}

/** Asks the player for a Google account. */
export async function signIn(): Promise<SignIn> {
  const google = load();
  if (!google) return { type: 'unavailable' };
  if (!WEB_CLIENT_ID || (Platform.OS === 'ios' && !IOS_CLIENT_ID)) return { type: 'setup' };
  try {
    google.configure({
      webClientId: WEB_CLIENT_ID,
      iosClientId: IOS_CLIENT_ID,
      scopes: ['profile'],
      profileImageSize: 256,
    });
    await google.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const answer = await google.signIn();
    if (answer.type !== 'success') return { type: 'cancelled' };
    const { name, givenName, photo } = answer.data.user;
    return { type: 'done', account: { name: name ?? givenName ?? 'Google', photo } };
  } catch (error) {
    console.warn('Google sign-in failed.', error);
    return { type: 'failed' };
  }
}

export async function signOut() {
  try {
    await load()?.signOut();
  } catch {
    // The game forgets the account anyway.
  }
}
