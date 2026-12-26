/** Kitchen heat: words in a row without a miss. The hotter the kitchen, the bigger the tips. */

export const HEAT_MAX = 10;
export const HEAT_TIP_PCT = 5;

export function heatUp(heat: number): number {
  return Math.min(HEAT_MAX, heat + 1);
}

/** A miss cools the kitchen by half. It never puts the fire out in one go. */
export function heatMiss(heat: number): number {
  return Math.floor(heat / 2);
}

/** +% on tips at this heat. */
export function heatTipPct(heat: number): number {
  return Math.max(0, Math.min(HEAT_MAX, heat)) * HEAT_TIP_PCT;
}
