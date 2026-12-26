import { pick, randInt, shuffle, type Rng } from '../rng';

/** Whispering Woods: a small word search. Words run right, down, or diagonally downwards. */
export interface ForageGame {
  cols: number;
  rows: number;
  cells: string[];
  words: string[];
}

export const FORAGE_SECONDS = 100;
export const FORAGE_WORDS = 6;

const FORAGE_POOL = [
  'acorn apple aspen badger bark basil bee berry birch bloom bough bracken bramble briar brook',
  'buds burrow cedar clover cone creek daisy deer dew elder elm fern fir flower foliage forest',
  'fox frog fungi glade grove hazel hedge heron holly honey honeycomb ivy leaf lichen log maple',
  'meadow mint moss moth mulch mushroom nest nettle nut oak owl path petal pine plum puddle quail',
  'rabbit rain robin root rosehip sage sapling seed shade snail sorrel sparrow spore sprig sprout',
  'squirrel stag stone stream stump thicket thistle thorn thyme toad toadstool trail tree truffle',
  'twig vine violet walnut wasp willow wolf wood woodpecker wren',
]
  .join(' ')
  .split(' ')
  .filter((w, i, all) => w.length >= 4 && w.length <= 7 && all.indexOf(w) === i);

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
] as const;

/** Consonants only, so the filling never spells anything by accident. */
const FILLER = 'bcdfghklmnprstvwy';

export function createForage(rng: Rng, cols = 7, rows = 8): ForageGame {
  for (;;) {
    const cells: string[] = new Array(cols * rows).fill('');
    const words: string[] = [];
    for (const word of shuffle(rng, FORAGE_POOL)) {
      if (words.length === FORAGE_WORDS) break;
      // One word hiding inside another would be found twice.
      if (words.some((w) => w.includes(word) || word.includes(w))) continue;
      if (place(cells, cols, rows, word, rng)) words.push(word);
    }
    if (words.length < FORAGE_WORDS) continue;
    return {
      cols,
      rows,
      cells: cells.map((c) => c || pick(rng, FILLER.split(''))),
      words: words.sort((a, b) => a.length - b.length || a.localeCompare(b)),
    };
  }
}

function place(cells: string[], cols: number, rows: number, word: string, rng: Rng): boolean {
  for (let attempt = 0; attempt < 40; attempt++) {
    const [dx, dy] = pick(rng, DIRECTIONS);
    const reach = word.length - 1;
    const x0 = dx < 0 ? reach : 0;
    const x1 = cols - 1 - (dx > 0 ? reach : 0);
    const y1 = rows - 1 - dy * reach;
    if (x1 < x0 || y1 < 0) continue;
    const x = randInt(rng, x0, x1);
    const y = randInt(rng, 0, y1);
    const spots = word.split('').map((ch, i) => ({ ch, at: (y + dy * i) * cols + x + dx * i }));
    if (spots.some((s) => cells[s.at] && cells[s.at] !== s.ch)) continue;
    for (const s of spots) cells[s.at] = s.ch;
    return true;
  }
  return false;
}

/** The straight run of cells between two cells, or just the first if they don't line up. */
export function lineBetween(game: ForageGame, from: number, to: number): number[] {
  const { cols } = game;
  const dx = (to % cols) - (from % cols);
  const dy = Math.floor(to / cols) - Math.floor(from / cols);
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0 || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy))) return [from];
  const step = Math.sign(dy) * cols + Math.sign(dx);
  return Array.from({ length: steps + 1 }, (_, i) => from + step * i);
}

/** The listed word along these cells (either way round), if there is one. */
export function wordAlong(game: ForageGame, line: readonly number[]): string | undefined {
  const text = line.map((i) => game.cells[i]).join('');
  const reversed = text.split('').reverse().join('');
  return game.words.find((w) => w === text || w === reversed);
}

export function forageStars(found: number): 0 | 1 | 2 | 3 {
  return found >= FORAGE_WORDS ? 3 : found >= 4 ? 2 : found >= 2 ? 1 : 0;
}
