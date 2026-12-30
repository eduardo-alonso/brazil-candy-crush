import type { Booster, BoosterState } from '@/game/boosters';
import type { Texts } from '@/i18n';

export const BOOSTER_ICONS: Record<Booster, number> = {
  color: require('@/assets/images/game/beijinho.webp'),
  pair: require('@/assets/images/game/icone-dupla.webp'),
  moves: require('@/assets/images/game/icone-jogadas.webp'),
  smash: require('@/assets/images/game/icone-martelo.webp'),
  switch: require('@/assets/images/game/icone-troca.webp'),
  brush: require('@/assets/images/game/icone-pincel.webp'),
  ufo: require('@/assets/images/game/icone-disco.webp'),
  popper: require('@/assets/images/game/icone-festa.webp'),
};

/** Why a booster can not be used now, or null. */
export function whyNot({ opensAt, count }: BoosterState, texts: Texts): string | null {
  if (opensAt !== null) return texts.unlocksAt(opensAt);
  return count === 0 ? texts.usedAll : null;
}
