import { expect, test, type Page } from '@playwright/test';
import {
  dismissPopups,
  order,
  saveData,
  screenName,
  seasonedSave,
  startWith,
  tapThroughDialogue,
  waitForCooking,
} from './helpers';

const ALL_MET = {
  exploreIntro: true,
  'met:woods': true,
  'met:lake': true,
  'met:market': true,
  'met:ruins': true,
  'met:mine': true,
  'tip:request': true,
  'tip:fresh': true,
  'tip:heat': true,
};
/** Renown 5: every place is open. */
const explorer = (overrides: Record<string, unknown> = {}) => {
  const base = seasonedSave();
  return { ...base, xp: 2000, flags: { ...base.flags, ...ALL_MET }, ...overrides };
};
const minigame = (page: Page) => page.evaluate(() => (window as any).wordsmith.minigame());

async function goTo(page: Page, place: string) {
  await page.locator('.title-screen').click();
  await page.getByRole('button', { name: /^Explore/ }).click();
  await page.locator('.place', { hasText: place }).click();
}

async function expectHaul(page: Page) {
  await expect(page.locator('.outing-panel .haul li').first()).toBeVisible();
  const s = await saveData(page);
  expect(Object.keys(s.pantry).length).toBeGreaterThan(0);
  expect(s.explore.used).toBe(1);
}

test('the first trip out: Barley packs a basket, Nan says hello, foraging fills it', async ({
  page,
}) => {
  await startWith(page, seasonedSave());
  await goToMapFirstTime(page);
  await expect(page.locator('.place.is-locked').last()).toBeVisible();
  await page.locator('.place', { hasText: 'Whispering Woods' }).click();
  await expect(page.locator('.dialogue-name')).toContainText('Nan');
  await tapThroughDialogue(page);
  await page.getByRole('button', { name: 'Let’s go!' }).click();

  const game = await minigame(page);
  const box = (await page.locator('.forage-grid').boundingBox())!;
  const at = (i: number) => ({
    x: box.x + (((i % game.cols) + 0.5) / game.cols) * box.width,
    y: box.y + ((Math.floor(i / game.cols) + 0.5) / game.rows) * box.height,
  });
  for (const word of game.words as string[]) {
    const [from, to] = findWord(game, word);
    await page.mouse.move(at(from).x, at(from).y);
    await page.mouse.down();
    await page.mouse.move(at(to).x, at(to).y, { steps: 5 });
    await page.mouse.up();
  }
  await expectHaul(page);
  await expect(page.locator('.outing-stars .star-row')).toHaveAttribute(
    'aria-label',
    '3 of 3 stars',
  );
  expect((await saveData(page)).explore.best.woods).toBe(3);

  // A rewarded ad doubles the basket.
  await dismissPopups(page);
  const before = sum((await saveData(page)).pantry);
  await page.getByRole('button', { name: /double the basket/ }).click();
  await expect(page.locator('.mock-ad-close')).toBeVisible({ timeout: 8_000 });
  await page.locator('.mock-ad-close').click();
  await expect.poll(async () => sum((await saveData(page)).pantry)).toBe(before * 2);

  await page.getByRole('button', { name: 'Head back' }).click();
  await expect(page.locator('.pantry-items li').first()).toBeVisible();
});

async function goToMapFirstTime(page: Page) {
  await page.locator('.title-screen').click();
  await page.getByRole('button', { name: /^Explore/ }).click();
  await expect(page.locator('.dialogue-name')).toContainText('Barley');
  await tapThroughDialogue(page);
}

const sum = (pantry: Record<string, number>) => Object.values(pantry).reduce((a, b) => a + b, 0);

function findWord(
  g: { cols: number; rows: number; cells: string[] },
  word: string,
): [number, number] {
  for (let y = 0; y < g.rows; y++)
    for (let x = 0; x < g.cols; x++)
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const ex = x + dx * (word.length - 1);
        const ey = y + dy * (word.length - 1);
        if (ex < 0 || ex >= g.cols || ey >= g.rows) continue;
        const cells = word.split('').map((_, i) => (y + dy * i) * g.cols + x + dx * i);
        if (cells.every((c, i) => g.cells[c] === word[i]))
          return [cells[0]!, cells[cells.length - 1]!];
      }
  throw new Error(`${word} is not in the grid`);
}

test('letter fishing: tapping the right fish lands words', async ({ page }) => {
  await startWith(page, explorer());
  await goTo(page, 'Mirror Lake');
  await page.getByRole('button', { name: 'Let’s go!' }).click();
  await expect
    .poll(
      async () => {
        const g = await minigame(page);
        const need = g?.words?.[g.word]?.[g.hooked];
        const fish = g?.fish?.find((f: any) => f.letter === need && f.x > 0.12 && f.x < 0.88);
        if (fish)
          await page
            .locator(`.fish[aria-label="Fish ${need.toUpperCase()}"]`)
            .first()
            .dispatchEvent('pointerdown');
        return (await minigame(page))?.word ?? 0;
      },
      { timeout: 70_000, intervals: [120] },
    )
    .toBeGreaterThanOrEqual(2);
  await page.getByRole('button', { name: 'Pack up' }).click();
  await expectHaul(page);
});

test('covered crates: matching every pair wins the goods', async ({ page }) => {
  await startWith(page, explorer());
  await goTo(page, 'Market Square');
  await page.getByRole('button', { name: 'Let’s go!' }).click();
  await expect(page.locator('.crate')).toHaveCount(16);
  const g = await minigame(page);
  const byItem = new Map<string, number[]>();
  g.cards.forEach((c: any, i: number) => byItem.set(c.item, [...(byItem.get(c.item) ?? []), i]));
  for (const [a, b] of byItem.values()) {
    await page.locator('.crate').nth(a!).click();
    await page.locator('.crate').nth(b!).click();
  }
  await expectHaul(page);
  expect((await saveData(page)).explore.best.market).toBe(3);
});

test('rockfall: words clear rocks, and leaving early asks first', async ({ page }) => {
  await startWith(page, explorer());
  await goTo(page, 'Mount Grumble Mine');
  await page.getByRole('button', { name: 'Let’s go!' }).click();
  await expect(page.locator('.rock').first()).toBeVisible();
  // A word that isn't one is refused.
  const rocks = page.locator('.rock');
  await rocks.nth(0).dispatchEvent('pointerdown');
  await expect(page.locator('.rock-word strong')).toHaveText(/^[A-Z]$/);
  await page.getByRole('button', { name: /Blast the word/ }).click();
  await expect(page.locator('.rock-note')).toHaveText('Three letters at least!');

  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.locator('.modal')).toContainText('Head home already?');
  // The clock stands still behind the question.
  const elapsed = (await minigame(page)).elapsed;
  await page.waitForTimeout(500);
  expect((await minigame(page)).elapsed).toBe(elapsed);
  await page.getByRole('button', { name: 'Head home', exact: true }).click();
  await expect.poll(() => screenName(page)).toBe('map');
});

test('the Moonstone Door opens once a day and remembers it', async ({ page }) => {
  await startWith(page, explorer());
  await goTo(page, 'The Moonstone Door');
  await expect(page.locator('.door-key').first()).toBeVisible();
  const { answer } = await minigame(page);
  const wrong = answer === 'crane' ? 'slide' : 'crane';
  for (const ch of wrong) await page.locator('.door-key', { hasText: ch.toUpperCase() }).click();
  await page.getByRole('button', { name: 'Try the word' }).click();
  await expect(page.locator('.door-row.is-read')).toHaveCount(1);
  await page.keyboard.type(answer);
  await page.keyboard.press('Enter');
  await dismissPopups(page);
  await expect(page.locator('.door-end')).toContainText('swings open');
  const s = await saveData(page);
  expect(s.door).toMatchObject({ streak: 1, rewarded: true });
  expect(s.explore.used).toBe(0);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.locator('.place', { hasText: 'Moonstone' })).toContainText('Back tomorrow');
});

test('fresh ingredients, kitchen heat and errands all pay off in the tavern', async ({ page }) => {
  const stocked = Object.fromEntries(
    ['hops', 'grain', 'honey', 'berry', 'potato', 'meat', 'carrot', 'onion'].map((i) => [i, 5]),
  );
  await startWith(
    page,
    explorer({
      day: 5,
      pantry: { ...stocked, herb: 2, nut: 2 },
      errands: {
        nextId: 9,
        list: [
          { id: 1, kind: 'fresh', goal: 1, progress: 0, coins: 40 },
          { id: 2, kind: 'words', goal: 2, progress: 0, coins: 40 },
          { id: 3, kind: 'orders', goal: 50, progress: 0, coins: 40 },
        ],
      },
    }),
  );
  await page.locator('.title-screen').click();

  // A wild recipe: paid for with coins and the pantry.
  await page.getByRole('button', { name: 'Recipes' }).click();
  await page.locator('.recipe-card', { hasText: 'Forager’s Salad' }).getByRole('button').click();
  await expect.poll(async () => (await saveData(page)).recipes).toContain('foragers-salad');
  expect((await saveData(page)).pantry.herb).toBeUndefined();
  await page.getByRole('button', { name: /Back/ }).click();

  await page.getByRole('button', { name: 'Open for the night' }).click();
  await waitForCooking(page);
  const fresh = page.locator('.slot-fresh').first();
  if (await fresh.count()) {
    await fresh.click();
    await expect(page.locator('.slot.is-fresh')).toHaveCount(1);
  }
  const o = (await order(page))!;
  for (const w of o.familiar.slice(0, 2)) {
    await page.keyboard.type(w);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.tag-heat')).toContainText('+10%');
  expect((await saveData(page)).errands.list[1].progress).toBe(2);
});

test('finished errands pay out from the hub', async ({ page }) => {
  await startWith(
    page,
    explorer({
      errands: {
        nextId: 9,
        list: [
          { id: 1, kind: 'words', goal: 15, progress: 15, coins: 41 },
          { id: 2, kind: 'bonus', goal: 5, progress: 1, coins: 40 },
          { id: 3, kind: 'orders', goal: 4, progress: 0, coins: 40 },
        ],
      },
    }),
  );
  await page.locator('.title-screen').click();
  await expect(page.locator('.hub-theme')).toContainText('Bard Night');
  const before = (await saveData(page)).coins;
  await page.getByRole('button', { name: /^Errands/ }).click();
  await page.getByRole('button', { name: 'Collect 41 coins' }).click();
  expect((await saveData(page)).coins).toBe(before + 41);
  await expect(page.locator('.errand.is-done')).toHaveCount(0);
  await expect(page.locator('.errand')).toHaveCount(3);
});
