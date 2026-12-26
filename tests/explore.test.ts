import { describe, expect, it } from 'vitest';
import { CONTENT } from '../src/content';
import {
  canHaveExtraOuting,
  dueTale,
  FINDS_BY_STARS,
  finishOuting,
  grantExtraOuting,
  outingsLeft,
  startOuting,
  taleFlag,
} from '../src/game/explore';
import {
  DOOR_TRIES,
  doorCoins,
  doorStatus,
  doorToday,
  doorWord,
  guessDoor,
  readMoons,
} from '../src/game/minigames/door';
import {
  createFishing,
  fishingDone,
  fishingStars,
  hook,
  neededLetter,
  swim,
} from '../src/game/minigames/fishing';
import {
  createForage,
  FORAGE_WORDS,
  forageStars,
  lineBetween,
  wordAlong,
} from '../src/game/minigames/forage';
import {
  cover,
  createPairs,
  flip,
  PAIRS,
  pairsDone,
  pairsStars,
} from '../src/game/minigames/pairs';
import {
  anyWord,
  blast,
  createRockfall,
  fall,
  rockfallStars,
  SHAFT_COLS,
  SHAFT_ROWS,
} from '../src/game/minigames/rockfall';
import { pantryTotal } from '../src/game/pantry';
import { createRng } from '../src/game/rng';
import { createNewSave } from '../src/game/save';
import { loadTestDictionary } from './helpers';

const dict = loadTestDictionary();
const woods = CONTENT.placeList.find((p) => p.id === 'woods')!;
const fresh = () => createNewSave(CONTENT.newGame);

describe('outings', () => {
  it('are limited per tavern day, with one extra for an ad', () => {
    let s = fresh();
    expect(outingsLeft(s)).toBe(2);
    expect(canHaveExtraOuting(s)).toBe(false);
    s = startOuting(startOuting(s));
    expect(outingsLeft(s)).toBe(0);
    s = grantExtraOuting(s);
    expect(outingsLeft(s)).toBe(1);
    s = startOuting(s);
    expect(canHaveExtraOuting(s)).toBe(false);
    expect(outingsLeft({ ...s, day: s.day + 1 })).toBe(2);
  });

  it('always bring something home, and more for more stars', () => {
    for (const stars of [0, 1, 2, 3] as const) {
      const out = finishOuting(startOuting(fresh()), woods, stars, CONTENT, createRng(3));
      expect(out.result.haul).toHaveLength(FINDS_BY_STARS[stars]);
      expect(pantryTotal(out.save.pantry)).toBe(FINDS_BY_STARS[stars]);
      expect(out.save.explore.best.woods ?? 0).toBe(stars);
      expect(out.save.explore.visits.woods).toBe(1);
    }
  });

  it('unlock a tale with every second visit, told once', () => {
    const visited = (n: number) => ({
      ...fresh(),
      explore: { ...fresh().explore, visits: { woods: n } },
    });
    expect(dueTale(visited(1), woods)).toBeUndefined();
    expect(dueTale(visited(2), woods)).toBe(0);
    const told = { ...visited(3), flags: { [taleFlag(woods, 0)]: true } };
    expect(dueTale(told, woods)).toBeUndefined();
  });
});

describe('forage', () => {
  it('hides every listed word in a straight line', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = createForage(createRng(seed));
      expect(g.words).toHaveLength(FORAGE_WORDS);
      const found = new Set<string>();
      for (let a = 0; a < g.cells.length; a++)
        for (let b = 0; b < g.cells.length; b++) {
          const w = wordAlong(g, lineBetween(g, a, b));
          if (w) found.add(w);
        }
      expect([...found].sort(), `seed ${seed}`).toEqual([...g.words].sort());
    }
    expect([0, 2, 4, 6].map(forageStars)).toEqual([0, 1, 2, 3]);
  });
});

describe('letter fishing', () => {
  it('can be won in time by someone who takes a second over every fish', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createRng(seed);
      let g = createFishing(rng);
      let time = 0;
      while (!fishingDone(g) && time < 75) {
        g = swim(g, 1, rng);
        time += 1;
        const f = g.fish.find((x) => x.letter === neededLetter(g) && x.x > 0 && x.x < 1);
        if (f) g = hook(g, f.id).game;
      }
      expect(fishingDone(g), `seed ${seed}`).toBe(true);
    }
    expect([1, 2, 3, 4].map(fishingStars)).toEqual([0, 1, 2, 3]);
  });

  it('laughs at the wrong fish', () => {
    const g = createFishing(createRng(1));
    const out = hook(g, 999);
    expect(out.outcome).toBe('wrong');
    expect(out.game.misses).toBe(1);
  });
});

describe('covered crates', () => {
  it('matches pairs and covers misses again', () => {
    let g = createPairs(
      ['nut', 'egg', 'fish', 'salt', 'moon', 'herb', 'milk', 'meat', 'fire'],
      createRng(2),
    );
    expect(g.cards).toHaveLength(PAIRS * 2);
    const other = g.cards.findIndex((c) => c.item !== g.cards[0]!.item);
    g = flip(g, 0).game;
    const miss = flip(g, other);
    expect(miss.outcome).toBe('miss');
    g = cover(miss.game);
    expect(g.open).toEqual([]);
    g.cards.forEach((c, i) => {
      if (g.cards[i]!.matched) return;
      g = flip(g, i).game;
      const twin = g.cards.findIndex((x, j) => j !== i && x.item === c.item);
      const out = flip(g, twin);
      expect(out.outcome).toBe('match');
      g = out.game;
    });
    expect(pairsDone(g)).toBe(true);
    expect(pairsStars(g.misses)).toBe(3);
  });
});

describe('rockfall', () => {
  it('starts with a playable pile, clears words and fills up if ignored', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = createRng(seed);
      const g = createRockfall(rng);
      const word = anyWord(g, dict, rng)!;
      expect(word, `seed ${seed}`).toBeTruthy();
      const rocks = g.columns.flat();
      const ids: number[] = [];
      for (const ch of word)
        ids.push(rocks.find((r) => r.letter === ch && !ids.includes(r.id))!.id);
      const out = blast(g, ids, dict);
      expect(out.outcome).toBe('cleared');
      expect(out.game.columns.flat()).toHaveLength(rocks.length - word.length);
      expect(out.game.score).toBeGreaterThan(0);
      expect(blast(g, ids.slice(0, 2), dict).outcome).toBe('short');
    }
    const rng = createRng(1);
    let g = createRockfall(rng);
    for (let i = 0; i < 90 && !g.full; i++) g = fall(g, 1, rng);
    expect(g.full).toBe(true);
    expect(g.columns.flat()).toHaveLength(SHAFT_COLS * SHAFT_ROWS);
    expect([9, 10, 24, 40].map(rockfallStars)).toEqual([0, 1, 2, 3]);
  });
});

describe('the Moonstone Door', () => {
  it('reads moons like a careful owl, repeated letters included', () => {
    expect(readMoons('eerie', 'three')).toEqual(['half', 'new', 'full', 'new', 'full']);
    expect(readMoons('table', 'table')).toEqual(Array(5).fill('full'));
  });

  it('has the same word for everyone on a date and a new one the next day', () => {
    const words = new Set<string>();
    for (let d = 1; d <= 28; d++) {
      const date = `2027-02-${String(d).padStart(2, '0')}`;
      const w = doorWord(date, dict);
      expect(w).toBe(doorWord(date, dict));
      expect(w).toHaveLength(5);
      expect(dict.isValid(w)).toBe(true);
      words.add(w);
    }
    expect(words.size).toBe(28);
  });

  it('opens on the answer, shuts after six tries and tracks the streak', () => {
    let s = guessDoor(fresh(), 'table', '2027-02-28', 'table');
    expect(doorStatus(s.door, 'table')).toBe('open');
    expect(guessDoor(s, 'chair', '2027-02-28', 'table')).toBe(s);
    s = guessDoor(s, 'chair', '2027-03-01', 'chair');
    expect(s.door.streak).toBe(2);
    expect(doorToday(s.door, '2027-03-02').streak).toBe(2);
    expect(doorToday(s.door, '2027-03-03').streak).toBe(0);
    for (let i = 0; i < DOOR_TRIES; i++) s = guessDoor(s, `wrong${i}`, '2027-03-02', 'bread');
    expect(doorStatus(s.door, 'bread')).toBe('shut');
    expect(s.door.streak).toBe(0);
    expect(doorCoins(1, 3)).toBeGreaterThan(doorCoins(6, 3));
  });
});
