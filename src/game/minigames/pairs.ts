import { shuffle, type Rng } from '../rng';
import type { IngredientId } from '../types';

/** Market Square: turn over two covered crates at a time and match the goods. */
export interface PairsGame {
  cards: Array<{ item: IngredientId; matched: boolean }>;
  /** Face-up, unmatched cards. */
  open: number[];
  misses: number;
}

export const PAIRS = 8;

export function createPairs(items: readonly IngredientId[], rng: Rng): PairsGame {
  const chosen = shuffle(rng, items).slice(0, PAIRS);
  return {
    cards: shuffle(rng, [...chosen, ...chosen]).map((item) => ({ item, matched: false })),
    open: [],
    misses: 0,
  };
}

export const pairsDone = (g: PairsGame) => g.cards.every((c) => c.matched);

/** Turns a card over. With two already open, they are covered up again first. */
export function flip(
  g: PairsGame,
  index: number,
): { game: PairsGame; outcome: 'none' | 'first' | 'match' | 'miss' } {
  const open = g.open.length >= 2 ? [] : g.open;
  if (!g.cards[index] || g.cards[index]!.matched || open.includes(index)) {
    return { game: g, outcome: 'none' };
  }
  if (open.length === 0) return { game: { ...g, open: [index] }, outcome: 'first' };
  const first = open[0]!;
  if (g.cards[first]!.item === g.cards[index]!.item) {
    const cards = g.cards.map((c, i) => (i === first || i === index ? { ...c, matched: true } : c));
    return { game: { ...g, cards, open: [] }, outcome: 'match' };
  }
  return { game: { ...g, open: [first, index], misses: g.misses + 1 }, outcome: 'miss' };
}

export function cover(g: PairsGame): PairsGame {
  return g.open.length >= 2 ? { ...g, open: [] } : g;
}

export function pairsStars(misses: number): 1 | 2 | 3 {
  return misses <= 8 ? 3 : misses <= 14 ? 2 : 1;
}
