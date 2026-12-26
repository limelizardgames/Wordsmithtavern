import { levelFromXp } from './progression';
import { pick, type Rng } from './rng';
import type { SaveData } from './save';

/** Barley's to-do list: three small goals at a time, paid in coins. */
export type ErrandKind =
  'words' | 'bonus' | 'long' | 'orders' | 'fiveStar' | 'heat' | 'requests' | 'outings' | 'fresh';

export interface Errand {
  id: number;
  kind: ErrandKind;
  goal: number;
  progress: number;
  coins: number;
}

export const ERRAND_SLOTS = 3;
/** Letters a word needs to count as "long". */
export const LONG_WORD = 5;

interface Template {
  kind: ErrandKind;
  goals: number[];
  coins: number;
  level: number;
  text: (goal: number) => string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const TEMPLATES: Template[] = [
  { kind: 'words', goals: [15, 20, 25], coins: 25, level: 1, text: (n) => `Forge ${n} words` },
  {
    kind: 'bonus',
    goals: [5, 8, 10],
    coins: 30,
    level: 1,
    text: (n) => `Put ${n} bonus words in the tip jar`,
  },
  {
    kind: 'long',
    goals: [3, 5, 7],
    coins: 30,
    level: 1,
    text: (n) => `Forge ${n} words of ${LONG_WORD} letters or more`,
  },
  {
    kind: 'orders',
    goals: [4, 6, 8],
    coins: 25,
    level: 1,
    text: (n) => `Serve ${n} orders in full`,
  },
  {
    kind: 'fiveStar',
    goals: [2, 3, 4],
    coins: 35,
    level: 1,
    text: (n) => `Earn ${plural(n, 'five-star review')}`,
  },
  {
    kind: 'heat',
    goals: [6, 8, 10],
    coins: 35,
    level: 1,
    text: (n) => `Reach kitchen heat ${n}`,
  },
  {
    kind: 'outings',
    goals: [1, 2, 3],
    coins: 30,
    level: 1,
    text: (n) => `Go on ${plural(n, 'outing')}`,
  },
  {
    kind: 'fresh',
    goals: [2, 3, 5],
    coins: 30,
    level: 2,
    text: (n) => `Cook with ${plural(n, 'fresh ingredient')}`,
  },
  {
    kind: 'requests',
    goals: [1, 2, 3],
    coins: 35,
    level: 2,
    text: (n) => `Grant ${plural(n, 'special wish', 'special wishes')}`,
  },
];

export function errandText(e: Errand): string {
  return TEMPLATES.find((t) => t.kind === e.kind)?.text(e.goal) ?? 'Look busy';
}

export const errandDone = (e: Errand) => e.progress >= e.goal;

function newErrand(save: SaveData, taken: readonly Errand[], rng: Rng): Errand {
  const level = levelFromXp(save.xp);
  const used = new Set(taken.map((e) => e.kind));
  const pool = TEMPLATES.filter((t) => t.level <= level && !used.has(t.kind));
  const t = pick(rng, pool);
  const step = Math.floor(rng() * t.goals.length);
  return {
    id: save.errands.nextId,
    kind: t.kind,
    goal: t.goals[step]!,
    progress: 0,
    coins: t.coins + step * 10 + level * 3,
  };
}

/** Tops the list back up to three errands. Returns the same save if nothing was missing. */
export function fillErrands(save: SaveData, rng: Rng): SaveData {
  let next = save;
  while (next.errands.list.length < ERRAND_SLOTS) {
    const e = newErrand(next, next.errands.list, rng);
    next = {
      ...next,
      errands: { nextId: e.id + 1, list: [...next.errands.list, e] },
    };
  }
  return next;
}

/** Counts towards matching errands. Heat keeps the best value; everything else adds up. */
export function recordErrand(save: SaveData, kind: ErrandKind, amount = 1): SaveData {
  if (amount <= 0 || !save.errands.list.some((e) => e.kind === kind && !errandDone(e))) return save;
  return {
    ...save,
    errands: {
      ...save.errands,
      list: save.errands.list.map((e) => {
        if (e.kind !== kind) return e;
        const value = kind === 'heat' ? Math.max(e.progress, amount) : e.progress + amount;
        return { ...e, progress: Math.min(e.goal, value) };
      }),
    },
  };
}

/** Pays out a finished errand and writes a new one in its place. */
export function claimErrand(save: SaveData, id: number, rng: Rng): SaveData {
  const e = save.errands.list.find((x) => x.id === id);
  if (!e || !errandDone(e)) return save;
  const list = save.errands.list;
  const fresh = newErrand(save, list, rng);
  return {
    ...save,
    coins: save.coins + e.coins,
    stats: { ...save.stats, coinsEarned: save.stats.coinsEarned + e.coins },
    errands: { nextId: fresh.id + 1, list: list.map((x) => (x.id === id ? fresh : x)) },
  };
}
