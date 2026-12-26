import type { Dictionary } from '../dictionary';
import { pick, pickWeighted, shuffle, type Rng } from '../rng';

/** Mount Grumble Mine: lettered rocks pile up; spell words to clear them before the shaft fills. */
export const SHAFT_COLS = 5;
export const SHAFT_ROWS = 7;
export const ROCKFALL_SECONDS = 90;

export interface Rock {
  id: number;
  letter: string;
}

export interface RockfallGame {
  /** Each column from the floor up. */
  columns: Rock[][];
  nextId: number;
  score: number;
  words: string[];
  untilNext: number;
  elapsed: number;
  /** A rock had nowhere left to land. */
  full: boolean;
}

const VOWELS: Record<string, number> = { a: 9, e: 12, i: 8, o: 7, u: 3 };
const CONSONANTS: Record<string, number> = {
  ...{ b: 2, c: 3, d: 4, f: 2, g: 3, h: 3, k: 1, l: 5, m: 3, n: 6 },
  ...{ p: 3, r: 7, s: 6, t: 7, v: 1, w: 2, y: 2 },
};

const letterFrom = (table: Record<string, number>, rng: Rng) =>
  pickWeighted(rng, Object.keys(table), (l) => table[l]!);

const allRocks = (g: Pick<RockfallGame, 'columns'>) => g.columns.flat();

/** Keeps roughly two vowels in every five rocks, so there is always something to spell. */
function nextLetter(g: Pick<RockfallGame, 'columns'>, rng: Rng): string {
  const rocks = allRocks(g);
  const vowels = rocks.filter((r) => r.letter in VOWELS).length;
  const share = rocks.length ? vowels / rocks.length : 0;
  const wantVowel = share < 0.32 ? 0.75 : share > 0.45 ? 0.1 : 0.4;
  return letterFrom(rng() < wantVowel ? VOWELS : CONSONANTS, rng);
}

function drop(g: RockfallGame, rng: Rng, columns = g.columns.map((_, i) => i)): RockfallGame {
  const open = columns.filter((c) => g.columns[c]!.length < SHAFT_ROWS);
  if (open.length === 0) return { ...g, full: true };
  // Shorter piles are likelier targets, so one unlucky column never ends the game early.
  const c = pickWeighted(rng, open, (i) => SHAFT_ROWS + 1 - g.columns[i]!.length);
  const rock = { id: g.nextId, letter: nextLetter(g, rng) };
  return {
    ...g,
    nextId: g.nextId + 1,
    columns: g.columns.map((col, i) => (i === c ? [...col, rock] : col)),
  };
}

export function createRockfall(rng: Rng): RockfallGame {
  let g: RockfallGame = {
    columns: Array.from({ length: SHAFT_COLS }, () => []),
    nextId: 1,
    score: 0,
    words: [],
    untilNext: 3,
    elapsed: 0,
    full: false,
  };
  for (let layer = 0; layer < 3; layer++) {
    for (const c of shuffle(rng, [0, 1, 2, 3, 4])) g = drop(g, rng, [c]);
  }
  return g;
}

/** Seconds between rocks: brisk at first, brisker by the end. */
export const rockInterval = (elapsed: number) => Math.max(1.5, 2.6 - elapsed / 80);

export function fall(g: RockfallGame, seconds: number, rng: Rng): RockfallGame {
  if (g.full) return g;
  let next = { ...g, elapsed: g.elapsed + seconds, untilNext: g.untilNext - seconds };
  while (next.untilNext <= 0 && !next.full) {
    next = drop({ ...next, untilNext: next.untilNext + rockInterval(next.elapsed) }, rng);
  }
  return next;
}

export function spell(g: RockfallGame, ids: readonly number[]): string {
  const rocks = allRocks(g);
  return ids.map((id) => rocks.find((r) => r.id === id)?.letter ?? '').join('');
}

export const wordPoints = (length: number) =>
  length < 3 ? 0 : ([2, 4, 7, 11, 16][length - 3] ?? 20);

export function blast(
  g: RockfallGame,
  ids: readonly number[],
  dict: Dictionary,
): { game: RockfallGame; outcome: 'cleared' | 'short' | 'unknown' } {
  const word = spell(g, ids);
  if (word.length < 3) return { game: g, outcome: 'short' };
  if (!dict.isValid(word)) return { game: g, outcome: 'unknown' };
  const gone = new Set(ids);
  return {
    game: {
      ...g,
      columns: g.columns.map((col) => col.filter((r) => !gone.has(r.id))),
      score: g.score + wordPoints(word.length),
      words: [...g.words, word],
    },
    outcome: 'cleared',
  };
}

export const ROCKFALL_GOALS = [10, 24, 40] as const;

export function rockfallStars(score: number): 0 | 1 | 2 | 3 {
  return ROCKFALL_GOALS.filter((goal) => score >= goal).length as 0 | 1 | 2 | 3;
}

/** For tests and hints: any word the pile can spell. */
export function anyWord(g: RockfallGame, dict: Dictionary, rng: Rng): string | undefined {
  const words = dict.familiarSubwords(
    allRocks(g)
      .map((r) => r.letter)
      .join(''),
  );
  return words.length ? pick(rng, words) : undefined;
}
