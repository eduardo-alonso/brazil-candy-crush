import type { Booster } from '@/game/boosters';

/** Every text of the game. The other languages have to bring the same ones. */
export type Texts = {
  play: string;
  close: string;
  settings: string;
  shop: string;
  map: string;
  shopSoon: string;
  goToCurrent: string;
  livesFull: string;
  player: (state: number, won: number, of: number, lives: number, coins: number) => string;

  language: string;
  hints: string;
  on: string;
  off: string;
  homeScreen: string;
  signIn: string;
  signOut: string;
  signInSetup: string;
  signInUnavailable: string;
  signInFailed: string;

  level: (level: number) => string;
  toCollect: (count: number) => string;
  collect: string;
  pickBoosters: string;
  noLives: (minutes: number, seconds: number) => string;

  boosters: Record<Booster, { name: string; about: string }>;
  unlocksAt: (level: number) => string;
  usedAll: string;
  have: (count: number) => string;

  progress: (level: number, moves: number, score: number, left: number) => string;
  options: string;
  backToMap: string;
  restartLevel: string;
  skip: string;

  restart: string;
  leave: string;
  losesLife: string;
  losesBoosters: string;
  losesProgress: string;
  keepPlaying: string;

  /** From the quietest to the loudest. */
  cheers: [string, string, string, string];
  /** In two lines. */
  party: [string, string];
};

export const en: Texts = {
  play: 'Play',
  close: 'Close',
  settings: 'Settings',
  shop: 'Shop',
  map: 'Map',
  shopSoon: 'The shop is coming soon!',
  goToCurrent: 'Go to the current level',
  livesFull: 'Full',
  player: (state, won, of, lives, coins) =>
    `State ${state}, ${won} of ${of} levels, ${lives} lives, ${coins} coins`,

  language: 'Language',
  hints: 'Hints',
  on: 'On',
  off: 'Off',
  homeScreen: 'Home screen',
  signIn: 'Sign in with Google',
  signOut: 'Sign out',
  signInSetup: 'Google sign-in is not set up yet!',
  signInUnavailable: 'Google sign-in does not work in this version of the app!',
  signInFailed: 'Could not sign in. Try again!',

  level: (level) => `Level ${level}`,
  toCollect: (count) => `Collect ${count} candies`,
  collect: 'Collect all the orders!',
  pickBoosters: 'Select boosters:',
  noLives: (minutes, seconds) =>
    `No lives left. The next one comes in ${minutes} minutes and ${seconds} seconds`,

  boosters: {
    color: { name: 'Beijinho', about: 'Start with a beijinho: it clears every candy of one kind!' },
    pair: { name: 'Striped and wrapped', about: 'Start with a striped and a wrapped candy!' },
    moves: { name: 'Extra moves', about: 'Start with 5 extra moves!' },
    smash: { name: 'Lollipop hammer', about: 'Tap the candy you want to smash!' },
    switch: { name: 'Free switch', about: 'Switch two candies without using a move!' },
    brush: { name: 'Striped brush', about: 'Tap a candy to make it striped!' },
    ufo: { name: 'UFO', about: 'Tap the board to drop 3 wrapped candies!' },
    popper: { name: 'Party popper', about: 'Tap the board to blow everything up!' },
  },
  // The number never goes alone to the next line.
  unlocksAt: (level) => `Unlocks at level\u00a0${level}!`,
  usedAll: 'You have used them all!',
  have: (count) => `You have ${count}.`,

  progress: (level, moves, score, left) =>
    `Level ${level}, ${moves} moves, ${score} points, ${left} candies to go`,
  options: 'Options',
  backToMap: 'Back to the map',
  restartLevel: 'Restart the level',
  skip: 'Tap to skip',

  restart: 'Restart',
  leave: 'Leave level',
  losesLife: 'You will lose 1 life!',
  losesBoosters: 'And the boosters you picked.',
  losesProgress: 'And your progress in the level.',
  keepPlaying: 'Keep playing',

  cheers: ['Sweet!', 'Tasty!', 'Delicious!', 'Divine!'],
  party: ['Sweet', 'Party!'],
};
