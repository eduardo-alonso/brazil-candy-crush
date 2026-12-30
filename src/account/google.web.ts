// On web, Google's own script opens the window where the player picks an account.

import { WEB_CLIENT_ID, type SignIn } from './google-config';

type Token = { access_token?: string; error?: string };
type Google = {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        callback: (token: Token) => void;
        error_callback: (error: { type: string }) => void;
      }) => { requestAccessToken: () => void };
    };
  };
};

const SCRIPT = 'https://accounts.google.com/gsi/client';
const PROFILE = 'https://www.googleapis.com/oauth2/v3/userinfo';

const getGoogle = () => (globalThis as { google?: Google }).google;
let loading: Promise<void> | null = null;

/** Loads the script before it is needed: browsers block windows that open long after the click. */
export function prepareGoogle() {
  if (!WEB_CLIENT_ID || getGoogle()) return;
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      // The next click tries again.
      loading = null;
      script.remove();
      reject(new Error('The script of Google did not load.'));
    };
    document.head.append(script);
  });
  loading.catch(() => {});
}

export async function signIn(): Promise<SignIn> {
  const id = WEB_CLIENT_ID;
  if (!id) return { type: 'setup' };
  try {
    prepareGoogle();
    if (!getGoogle()) await loading;
    const token = await new Promise<string | null>((resolve, reject) => {
      getGoogle()!
        .accounts.oauth2.initTokenClient({
          client_id: id,
          scope: 'openid profile',
          callback: ({ access_token, error }) => {
            if (access_token) resolve(access_token);
            else if (error === 'access_denied') resolve(null);
            else reject(new Error(error));
          },
          error_callback: ({ type }) =>
            type === 'popup_closed' ? resolve(null) : reject(new Error(type)),
        })
        .requestAccessToken();
    });
    if (token === null) return { type: 'cancelled' };
    const answer = await fetch(PROFILE, { headers: { Authorization: `Bearer ${token}` } });
    if (!answer.ok) throw new Error(`Google answered ${answer.status}.`);
    const { name, picture } = (await answer.json()) as { name?: string; picture?: string };
    return { type: 'done', account: { name: name ?? 'Google', photo: picture ?? null } };
  } catch (error) {
    console.warn('Google sign-in failed.', error);
    return { type: 'failed' };
  }
}

/** The page keeps no token: there is nothing to close. */
export async function signOut() {}
