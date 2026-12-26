import { pick, randInt, shuffle, type Rng } from '../rng';

/** Mirror Lake: letter fish swim by; hook them in order to spell the catch of the day. */
export const FISHING_SECONDS = 75;
export const FISHING_WORDS = 4;
export const LANES = 5;

const CATCHES = [
  'carp crab eel gull hook kelp lake line lure mist moon mud net oar pike pond reed rod roe rope',
  'salt sand seal shell shore shrimp snail squid swan tide trout wave weed worm anchor bait barge',
  'boat bream canoe clam coral cork cove dock ferry float heron otter perch pearl raft ripple',
  'sailor salmon turtle',
]
  .join(' ')
  .split(' ')
  .filter((w) => w.length >= 4 && w.length <= 6);

export interface Fish {
  id: number;
  letter: string;
  lane: number;
  /** Position across the water: 0 is the left bank, 1 the right. */
  x: number;
  /** Widths per second; negative swims left. */
  speed: number;
}

export interface FishingGame {
  words: string[];
  /** Word being spelled, and how many of its letters are hooked. */
  word: number;
  hooked: number;
  fish: Fish[];
  nextId: number;
  untilNext: number;
  misses: number;
}

export function createFishing(rng: Rng): FishingGame {
  const words = shuffle(rng, CATCHES)
    .slice(0, FISHING_WORDS)
    .sort((a, b) => a.length - b.length);
  return { words, word: 0, hooked: 0, fish: [], nextId: 1, untilNext: 0, misses: 0 };
}

export const fishingDone = (g: FishingGame) => g.word >= g.words.length;

export function neededLetter(g: FishingGame): string | undefined {
  return g.words[g.word]?.[g.hooked];
}

const EDGE = 0.12;

function spawn(g: FishingGame, rng: Rng): FishingGame {
  const needed = neededLetter(g);
  if (!needed) return g;
  const waiting = g.fish.some((f) => f.letter === needed);
  const word = g.words[g.word]!;
  // The next letter is never far off; the rest are decoys from the same word or the alphabet.
  const letter =
    !waiting && rng() < 0.7
      ? needed
      : rng() < 0.5
        ? pick(rng, word.split(''))
        : pick(rng, 'abcdefghiklmnoprstuw'.split(''));
  const crowd = (lane: number) => g.fish.filter((f) => f.lane === lane).length;
  const lanes = shuffle(
    rng,
    Array.from({ length: LANES }, (_, i) => i),
  );
  const lane = lanes.sort((a, b) => crowd(a) - crowd(b))[0]!;
  // Fish in a lane all swim the same way, so they never overlap head-on.
  const right = lane % 2 === 0;
  const speed = (0.12 + rng() * 0.05 + g.word * 0.012) * (right ? 1 : -1);
  const fish: Fish = { id: g.nextId, letter, lane, x: right ? -EDGE : 1 + EDGE, speed };
  return { ...g, fish: [...g.fish, fish], nextId: g.nextId + 1 };
}

export function swim(g: FishingGame, seconds: number, rng: Rng): FishingGame {
  if (fishingDone(g)) return g;
  let next: FishingGame = {
    ...g,
    untilNext: g.untilNext - seconds,
    fish: g.fish
      .map((f) => ({ ...f, x: f.x + f.speed * seconds }))
      .filter((f) => (f.speed > 0 ? f.x < 1 + EDGE : f.x > -EDGE)),
  };
  while (next.untilNext <= 0) {
    next = spawn({ ...next, untilNext: next.untilNext + randInt(rng, 6, 11) / 10 }, rng);
  }
  return next;
}

export type HookOutcome = 'hooked' | 'landed' | 'wrong';

export function hook(g: FishingGame, id: number): { game: FishingGame; outcome: HookOutcome } {
  const f = g.fish.find((x) => x.id === id);
  if (!f || f.letter !== neededLetter(g)) {
    return { game: { ...g, misses: g.misses + 1 }, outcome: 'wrong' };
  }
  const game = { ...g, fish: g.fish.filter((x) => x.id !== id), hooked: g.hooked + 1 };
  if (game.hooked < g.words[g.word]!.length) return { game, outcome: 'hooked' };
  return { game: { ...game, word: g.word + 1, hooked: 0 }, outcome: 'landed' };
}

export function fishingStars(landed: number): 0 | 1 | 2 | 3 {
  return Math.max(0, Math.min(3, landed - (FISHING_WORDS - 3))) as 0 | 1 | 2 | 3;
}
