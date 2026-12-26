import type { SaveData } from './save';
import type { IngredientId } from './types';

/** Fresh ingredients brought home from outings. */
export type Pantry = Partial<Record<IngredientId, number>>;

export const PANTRY_MAX = 99;

export function pantryCount(pantry: Pantry, id: IngredientId): number {
  return pantry[id] ?? 0;
}

export function pantryTotal(pantry: Pantry): number {
  return Object.values(pantry).reduce((sum, n) => sum + (n ?? 0), 0);
}

export function addToPantry(pantry: Pantry, items: readonly IngredientId[]): Pantry {
  const next = { ...pantry };
  for (const id of items) next[id] = Math.min(PANTRY_MAX, (next[id] ?? 0) + 1);
  return next;
}

export function hasIngredients(pantry: Pantry, needs: Pantry): boolean {
  return Object.entries(needs).every(
    ([id, n]) => pantryCount(pantry, id as IngredientId) >= (n ?? 0),
  );
}

export function takeFromPantry(pantry: Pantry, needs: Pantry): Pantry {
  const next = { ...pantry };
  for (const [id, n] of Object.entries(needs) as Array<[IngredientId, number]>) {
    const left = (next[id] ?? 0) - n;
    if (left > 0) next[id] = left;
    else delete next[id];
  }
  return next;
}

export function spendIngredient(save: SaveData, id: IngredientId): SaveData {
  return { ...save, pantry: takeFromPantry(save.pantry, { [id]: 1 }) };
}
