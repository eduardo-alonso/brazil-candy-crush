// The words that cheer a good move, louder the longer the chain reaction. Pure, like the engine.

/** 0 to 3 are the words of a combo. 'party' opens the end of a level that was won. */
export type Cheer = 0 | 1 | 2 | 3 | 'party';

/** How good a move has to be for each word. */
const FROM = [3, 4, 6, 8];
/** A big blast counts like one more link of the chain. */
const CANDIES_PER_LINK = 12;

/** The word a move deserves, by its chain reactions and the candies it broke, or null. */
export function cheerOf(chain: number, broken: number): Cheer | null {
  const links = chain + Math.floor(broken / CANDIES_PER_LINK);
  const best = FROM.filter((from) => links >= from).length - 1;
  return best < 0 ? null : (best as Cheer);
}
