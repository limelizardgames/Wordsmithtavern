import type { Bonuses } from './types';
import { addBonuses } from './bonuses';

/** Special nights: every third night from night four has a theme that changes the rules a little. */
export interface NightTheme {
  id: string;
  name: string;
  blurb: string;
  bonus: Partial<Bonuses>;
}

export const THEMES: readonly NightTheme[] = [
  {
    id: 'bard-night',
    name: 'Bard Night',
    blurb: 'Everyone loves clever words: bonus words pay 2 extra coins.',
    bonus: { bonusWordCoins: 2 },
  },
  {
    id: 'payday',
    name: 'Payday',
    blurb: 'Pockets are jingling: tips are up by half.',
    bonus: { tipPct: 50 },
  },
  {
    id: 'full-moon',
    name: 'Full Moon',
    blurb: 'Strange nights make great stories: 50% more renown.',
    bonus: { xpPct: 50 },
  },
  {
    id: 'rainy-night',
    name: 'Rainy Night',
    blurb: 'Nobody wants to leave the fire: guests are 50% more patient.',
    bonus: { patiencePct: 50 },
  },
  {
    id: 'harvest-feast',
    name: 'Harvest Feast',
    blurb: 'Everything tastes better tonight: menu prices are up 25%.',
    bonus: { pricePct: 25 },
  },
  {
    id: 'open-house',
    name: 'Open House',
    blurb: 'Word got around: one more guest than usual.',
    bonus: { extraCustomers: 1 },
  },
];

const FIRST = 4;
const EVERY = 3;

export function themeForNight(day: number): NightTheme | undefined {
  if (day < FIRST || (day - FIRST) % EVERY !== 0) return undefined;
  return THEMES[((day - FIRST) / EVERY) % THEMES.length];
}

/** Nights until the next themed one (0 = tonight). */
export function nightsUntilTheme(day: number): number {
  if (day <= FIRST) return FIRST - day;
  return (EVERY - ((day - FIRST) % EVERY)) % EVERY;
}

export function withTheme(bonuses: Bonuses, day: number): Bonuses {
  const theme = themeForNight(day);
  return theme ? addBonuses(bonuses, theme.bonus) : bonuses;
}
