import type { GameContent } from '../content';
import { applyLevelUps, type LevelNews } from './night';
import { addToPantry, type Pantry } from './pantry';
import { levelFromXp } from './progression';
import { pickWeighted, type Rng } from './rng';
import { recordErrand } from './errands';
import type { SaveData } from './save';
import type { DialogueLine, IngredientId, PortraitSpec } from './types';

export type PlaceId = 'woods' | 'lake' | 'market' | 'mine' | 'ruins';
export type MinigameId = 'forage' | 'fishing' | 'pairs' | 'rockfall' | 'door';

export interface PlaceDef {
  id: PlaceId;
  name: string;
  blurb: string;
  level: number;
  game: MinigameId;
  gameName: string;
  howTo: string;
  host: { name: string; title: string; portrait: PortraitSpec };
  /** What can turn up in the basket, and how often. */
  finds: Partial<Record<IngredientId, number>>;
  /** First meeting, played once. */
  hello: DialogueLine[];
  /** One more conversation unlocks after every other visit. */
  tales: DialogueLine[][];
  cheers: string[];
}

/** Outings a day. The Moonstone Door is free: it has its own once-a-day riddle. */
export function outingsPerDay(level: number): number {
  return level >= 4 ? 3 : 2;
}

export function outingsLeft(save: SaveData): number {
  const total = outingsPerDay(levelFromXp(save.xp));
  if (save.explore.day !== save.day) return total;
  return Math.max(0, total + (save.explore.extra ? 1 : 0) - save.explore.used);
}

function today(save: SaveData): SaveData['explore'] {
  const e = save.explore;
  return e.day === save.day ? e : { ...e, day: save.day, used: 0, extra: false };
}

export function startOuting(save: SaveData): SaveData {
  const e = today(save);
  return { ...save, explore: { ...e, used: e.used + 1 } };
}

export function canHaveExtraOuting(save: SaveData): boolean {
  return outingsLeft(save) === 0 && !today(save).extra;
}

export function grantExtraOuting(save: SaveData): SaveData {
  return { ...save, explore: { ...today(save), extra: true } };
}

export type StarRating = 0 | 1 | 2 | 3;

/** Every outing brings something home, even a soggy one. */
export const FINDS_BY_STARS: Record<StarRating, number> = { 0: 1, 1: 2, 2: 4, 3: 6 };

export function gather(finds: PlaceDef['finds'], count: number, rng: Rng): IngredientId[] {
  const ids = Object.keys(finds) as IngredientId[];
  return Array.from({ length: count }, () => pickWeighted(rng, ids, (id) => finds[id] ?? 0));
}

export interface OutingResult {
  stars: StarRating;
  haul: IngredientId[];
  coins: number;
  xp: number;
}

export function finishOuting(
  save: SaveData,
  place: PlaceDef,
  stars: StarRating,
  content: GameContent,
  rng: Rng,
): { save: SaveData; result: OutingResult; news: LevelNews[] } {
  const level = levelFromXp(save.xp);
  const result: OutingResult = {
    stars,
    haul: gather(place.finds, FINDS_BY_STARS[stars], rng),
    coins: stars * (4 + level),
    xp: 3 + stars * 4,
  };
  let next: SaveData = {
    ...save,
    coins: save.coins + result.coins,
    xp: save.xp + result.xp,
    stats: { ...save.stats, coinsEarned: save.stats.coinsEarned + result.coins },
    pantry: addToPantry(save.pantry, result.haul),
    explore: {
      ...save.explore,
      visits: { ...save.explore.visits, [place.id]: (save.explore.visits[place.id] ?? 0) + 1 },
      best: {
        ...save.explore.best,
        [place.id]: Math.max(save.explore.best[place.id] ?? 0, stars),
      },
    },
  };
  next = recordErrand(next, 'outings');
  const levels = applyLevelUps(next, save.xp, content);
  return { save: levels.save, result, news: levels.news };
}

export const taleFlag = (place: PlaceDef, index: number) => `tale:${place.id}:${index}`;

/** The host's next untold tale; one comes due with every second visit. */
export function dueTale(save: SaveData, place: PlaceDef): number | undefined {
  const visits = save.explore.visits[place.id] ?? 0;
  const next = place.tales.findIndex((_, i) => !save.flags[taleFlag(place, i)]);
  return next >= 0 && visits >= 2 * (next + 1) ? next : undefined;
}

export function groupHaul(items: readonly IngredientId[]): Array<[IngredientId, number]> {
  return Object.entries(addToPantry({} as Pantry, items)) as Array<[IngredientId, number]>;
}
