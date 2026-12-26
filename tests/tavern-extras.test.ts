import { describe, expect, it } from 'vitest';
import { CONTENT } from '../src/content';
import { computePayout } from '../src/game/economy';
import {
  claimErrand,
  ERRAND_SLOTS,
  errandDone,
  errandText,
  fillErrands,
  recordErrand,
  type Errand,
} from '../src/game/errands';
import { HEAT_MAX, heatMiss, heatTipPct, heatUp } from '../src/game/heat';
import { createOrder } from '../src/game/order';
import { addToPantry, hasIngredients, takeFromPantry } from '../src/game/pantry';
import { xpForLevel } from '../src/game/progression';
import { makeRequest, requestMet, requestText } from '../src/game/requests';
import { createRng } from '../src/game/rng';
import { createNewSave, migrateSave } from '../src/game/save';
import { buyRecipe, recipePurchaseBlock } from '../src/game/shop';
import { nightsUntilTheme, themeForNight, THEMES, withTheme } from '../src/game/themes';
import { totalBonuses } from '../src/game/bonuses';

const fresh = () => createNewSave(CONTENT.newGame);
const noBonus = totalBonuses({}, CONTENT.furniture);

describe('pantry', () => {
  it('adds, checks and spends', () => {
    const p = addToPantry({}, ['nut', 'nut', 'herb']);
    expect(p).toEqual({ nut: 2, herb: 1 });
    expect(hasIngredients(p, { nut: 2 })).toBe(true);
    expect(hasIngredients(p, { nut: 3 })).toBe(false);
    expect(takeFromPantry(p, { nut: 2 })).toEqual({ herb: 1 });
  });

  it('gates wild recipes and pays for them', () => {
    const recipe = CONTENT.recipes.get('foragers-salad')!;
    const save = { ...fresh(), xp: xpForLevel(2), coins: 500 };
    expect(recipePurchaseBlock(save, recipe)).toBe('ingredients');
    const stocked = { ...save, pantry: { herb: 3, nut: 2 } };
    const bought = buyRecipe(stocked, recipe);
    expect(bought.recipes).toContain(recipe.id);
    expect(bought.pantry).toEqual({ herb: 1 });
  });
});

describe('kitchen heat', () => {
  it('climbs to a cap and halves on a miss', () => {
    let heat = 0;
    for (let i = 0; i < 15; i++) heat = heatUp(heat);
    expect(heat).toBe(HEAT_MAX);
    expect(heatMiss(heat)).toBe(5);
    expect(heatMiss(0)).toBe(0);
    expect(heatTipPct(4)).toBe(20);
  });

  it('raises the tip, alongside fresh and wish bonuses', () => {
    const recipe = CONTENT.recipeList[0]!;
    const o = createOrder(recipe, { root: 'later', letters: [], familiar: [] }, 100);
    const done = {
      ...o,
      complete: true,
      slots: o.slots.map((s, i) => ({ ...s, word: 'ale', fresh: i === 0 })),
    };
    const input = { recipe, bonuses: noBonus, tipMult: 1, isFavorite: false, relaxed: false };
    const plain = computePayout({ ...input, order: done });
    const wish = { kind: 'double', coins: 9, done: true } as const;
    const hot = computePayout({ ...input, order: { ...done, request: wish }, heatPct: 50 });
    expect(hot.tip).toBeGreaterThan(plain.tip);
    expect(plain.fresh).toBeGreaterThan(0);
    expect(hot.total - plain.total).toBe(9 + hot.tip - plain.tip);
  });
});

describe('special wishes', () => {
  const familiar = ['steel', 'steep', 'sleet', 'sheet', 'east', 'seal', 'sale', 'teal', 'late'];

  it('only asks for what the letters can grant', () => {
    for (let seed = 1; seed < 80; seed++) {
      const r = makeRequest(familiar, 'steelpah'.split(''), 3, 20, createRng(seed))!;
      expect(r.coins).toBe(8);
      expect(requestText(r)).toBeTruthy();
      expect(requestMet(r, { found: familiar, bonus: ['a', 'b'] })).toBe(true);
      expect(requestMet(r, { found: [], bonus: [] })).toBe(false);
    }
  });

  it('makes none when nothing suits', () => {
    expect(makeRequest(['cat'], ['c', 'a', 't'], 2, 20, createRng(1))).toBeUndefined();
  });
});

describe('errands', () => {
  it('keeps three different errands and swaps in a new one once paid', () => {
    const rng = createRng(5);
    let s = fillErrands(fresh(), rng);
    expect(s.errands.list).toHaveLength(ERRAND_SLOTS);
    expect(new Set(s.errands.list.map((e) => e.kind)).size).toBe(ERRAND_SLOTS);
    expect(fillErrands(s, rng)).toBe(s);
    const e = s.errands.list[0]!;
    expect(errandText(e)).toContain(String(e.goal));
    expect(claimErrand(s, e.id, rng)).toBe(s);
    s = recordErrand(s, e.kind, 999);
    expect(s.errands.list[0]!.progress).toBe(e.goal);
    const paid = claimErrand(s, e.id, rng);
    expect(paid.coins).toBe(s.coins + e.coins);
    expect(paid.errands.list).toHaveLength(ERRAND_SLOTS);
    expect(paid.errands.list.some((x) => x.id === e.id)).toBe(false);
  });

  it('keeps the best heat instead of adding it up', () => {
    const heat: Errand = { id: 1, kind: 'heat', goal: 6, progress: 0, coins: 5 };
    let s = { ...fresh(), errands: { nextId: 2, list: [heat] } };
    s = recordErrand(recordErrand(s, 'heat', 4), 'heat', 3);
    expect(s.errands.list[0]!.progress).toBe(4);
    expect(errandDone(recordErrand(s, 'heat', 6).errands.list[0]!)).toBe(true);
  });
});

describe('themed nights', () => {
  it('come round every third night and change the bonuses', () => {
    expect(themeForNight(3)).toBeUndefined();
    expect(themeForNight(4)).toBe(THEMES[0]);
    expect(themeForNight(7)).toBe(THEMES[1]);
    expect(nightsUntilTheme(1)).toBe(3);
    expect(nightsUntilTheme(5)).toBe(2);
    expect(nightsUntilTheme(7)).toBe(0);
    expect(withTheme(noBonus, 7).tipPct).toBe(50);
    expect(withTheme(noBonus, 6)).toEqual(noBonus);
  });
});

describe('saves from before exploring existed', () => {
  it('gain empty pantry, outings, door and errands, and drop damaged ones', () => {
    const old = fresh() as unknown as Record<string, unknown>;
    for (const key of ['pantry', 'explore', 'door', 'errands']) delete old[key];
    const s = migrateSave({ ...old, coins: 77 }, CONTENT.newGame);
    expect(s.coins).toBe(77);
    expect(s.pantry).toEqual({});
    expect(s.explore.used).toBe(0);
    expect(s.errands.list).toEqual([]);
    const bad = migrateSave(
      { ...old, pantry: { nut: 'x', herb: 2.9, egg: -1 }, errands: { list: [{ kind: 'words' }] } },
      CONTENT.newGame,
    );
    expect(bad.pantry).toEqual({ herb: 2 });
    expect(bad.errands.list).toEqual([]);
  });
});
