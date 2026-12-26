import type { Dictionary } from '../dictionary';
import { createRng, shuffle } from '../rng';
import type { DoorState, SaveData } from '../save';
import { localDateKey } from '../daily';

/** The Moonstone Door: everyone gets the same secret five-letter word each day, and six tries. */
export const DOOR_LETTERS = 5;
export const DOOR_TRIES = 6;

/** full: right letter, right place. half: right letter, wrong place. new: not in the word. */
export type Moon = 'full' | 'half' | 'new';

const EPOCH = Date.UTC(2026, 0, 1);

export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000);
}

/** Works through the whole word list in a fixed shuffled order, so words don't repeat for ages. */
export function doorWord(date: string, dict: Dictionary): string {
  const words = dict.rootsOfLength(DOOR_LETTERS).filter((w) => dict.tierOf(w) === 'core');
  const order = shuffle(createRng(0x6d6f6f6e), words);
  const n = dayNumber(date);
  return order[((n % order.length) + order.length) % order.length]!;
}

export function readMoons(guess: string, answer: string): Moon[] {
  const moons: Moon[] = guess.split('').map((ch, i) => (answer[i] === ch ? 'full' : 'new'));
  const spare = answer.split('').filter((ch, i) => guess[i] !== ch);
  guess.split('').forEach((ch, i) => {
    if (moons[i] === 'full') return;
    const at = spare.indexOf(ch);
    if (at < 0) return;
    moons[i] = 'half';
    spare.splice(at, 1);
  });
  return moons;
}

/** Today's riddle: old guesses are wiped, and the streak survives only if yesterday was solved. */
export function doorToday(door: DoorState, date: string): DoorState {
  if (door.date === date) return door;
  const streak = door.lastWin === dayBefore(date) ? door.streak : 0;
  return { ...door, date, guesses: [], rewarded: false, streak };
}

export function doorStatus(door: DoorState, answer: string): 'open' | 'playing' | 'shut' {
  if (door.guesses.includes(answer)) return 'open';
  return door.guesses.length >= DOOR_TRIES ? 'shut' : 'playing';
}

function dayBefore(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return localDateKey(new Date(y, m - 1, d - 1));
}

export const doorCoins = (tries: number, streak: number) =>
  20 + (DOOR_TRIES - tries) * 8 + Math.min(streak, 7) * 5;

export function guessDoor(save: SaveData, guess: string, date: string, answer: string): SaveData {
  const door = doorToday(save.door, date);
  if (doorStatus(door, answer) !== 'playing') return save;
  const next = { ...door, guesses: [...door.guesses, guess] };
  if (guess === answer) {
    next.streak = door.lastWin === dayBefore(date) ? door.streak + 1 : 1;
    next.lastWin = date;
  } else if (next.guesses.length >= DOOR_TRIES) {
    next.streak = 0;
  }
  return { ...save, door: next };
}
