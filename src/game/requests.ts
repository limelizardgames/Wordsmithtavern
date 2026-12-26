import { pick, shuffle, type Rng } from './rng';

/** A guest's little extra wish. Granting it pays a bonus; ignoring it costs nothing. */
export type SpecialRequest = {
  /** Bonus coins when it's granted. */
  coins: number;
  done: boolean;
} & (
  | { kind: 'starts'; letter: string }
  | { kind: 'ends'; letter: string }
  | { kind: 'double' }
  | { kind: 'long'; length: number }
  | { kind: 'bonus'; count: number }
);

export const REQUEST_LEVEL = 2;
export const REQUEST_CHANCE = 0.45;
/** A wish is only made when at least this many familiar words would grant it. */
const MIN_WAYS = 3;

const hasDouble = (word: string) => /(.)\1/.test(word);

export function requestText(r: SpecialRequest): string {
  switch (r.kind) {
    case 'starts':
      return `Loves a word starting with ${r.letter.toUpperCase()}`;
    case 'ends':
      return `Loves a word ending in ${r.letter.toUpperCase()}`;
    case 'double':
      return 'Loves a word with a double letter';
    case 'long':
      return `Loves a word of ${r.length} letters or more`;
    case 'bonus':
      return `Hopes for ${r.count} words in the tip jar`;
  }
}

export function requestMet(
  r: SpecialRequest,
  words: { found: readonly string[]; bonus: readonly string[] },
): boolean {
  switch (r.kind) {
    case 'starts':
      return words.found.some((w) => w.startsWith(r.letter));
    case 'ends':
      return words.found.some((w) => w.endsWith(r.letter));
    case 'double':
      return words.found.some(hasDouble);
    case 'long':
      return words.found.some((w) => w.length >= r.length);
    case 'bonus':
      return words.bonus.length >= r.count;
  }
}

/** Invents a wish that these letters can grant, or undefined if nothing suits. */
export function makeRequest(
  familiar: readonly string[],
  letters: readonly string[],
  slotCount: number,
  price: number,
  rng: Rng,
): SpecialRequest | undefined {
  const base = { coins: Math.max(6, Math.round(price * 0.4)), done: false };
  const unique = shuffle(rng, [...new Set(letters)]);
  const ways = (test: (w: string) => boolean) => familiar.filter(test).length;
  const options: SpecialRequest[] = [];
  const start = unique.find((l) => ways((w) => w.startsWith(l)) >= MIN_WAYS);
  if (start) options.push({ ...base, kind: 'starts', letter: start });
  const end = unique.find((l) => ways((w) => w.endsWith(l)) >= MIN_WAYS);
  if (end) options.push({ ...base, kind: 'ends', letter: end });
  if (ways(hasDouble) >= MIN_WAYS) options.push({ ...base, kind: 'double' });
  const long = letters.length - 1;
  if (long >= 5 && ways((w) => w.length >= long) >= MIN_WAYS)
    options.push({ ...base, kind: 'long', length: long });
  if (familiar.length >= slotCount + 6) options.push({ ...base, kind: 'bonus', count: 2 });
  return options.length ? pick(rng, options) : undefined;
}
