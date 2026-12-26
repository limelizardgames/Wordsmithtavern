import { computed, signal } from '@preact/signals';
import { CONTENT } from '../content';
import { EXPLORE_INTRO } from '../content/places';
import { localDateKey } from '../game/daily';
import {
  dueTale,
  finishOuting,
  gather,
  grantExtraOuting,
  outingsLeft,
  startOuting,
  taleFlag,
  type OutingResult,
  type PlaceDef,
  type StarRating,
} from '../game/explore';
import {
  doorCoins,
  doorStatus,
  doorToday,
  doorWord,
  guessDoor,
  readMoons,
} from '../game/minigames/door';
import { applyLevelUps, type LevelNews } from '../game/night';
import { addToPantry } from '../game/pantry';
import { createRng, randomSeed } from '../game/rng';
import { ads, showRewardedAd } from '../services/ads';
import { noteRewardedWatched } from '../services/ads/policy';
import { audio } from '../services/audio';
import { haptics } from '../services/haptics';
import { flushSave } from '../services/storage';
import {
  appActive,
  dialogue,
  dictionary,
  modal,
  openModal,
  playDialogue,
  save,
  screen,
  setFlag,
  toast,
  updateSave,
} from './state';

export interface Outing {
  /** Changes with every attempt, so a replay starts a fresh game. */
  id: number;
  place: PlaceDef;
  phase: 'ready' | 'play' | 'result';
  result?: OutingResult;
  doubled?: boolean;
  debug?: () => unknown;
}

export const outing = signal<Outing | null>(null);
export const outingRng = createRng(randomSeed());

/** Minigame clocks stop for popups, conversations, ads and the app going to the background. */
export const outingPaused = computed(
  () => !!modal.value || !!dialogue.value || ads.showing.value || !appActive.value,
);

let ids = 0;

export async function openMap() {
  screen.value = 'map';
  if (!save.value.flags.exploreIntro) {
    setFlag('exploreIntro');
    await playDialogue(EXPLORE_INTRO);
  }
}

export async function visit(place: PlaceDef) {
  outing.value = { id: ++ids, place, phase: place.game === 'door' ? 'play' : 'ready' };
  screen.value = 'outing';
  if (!save.value.flags[`met:${place.id}`]) {
    setFlag(`met:${place.id}`);
    await playDialogue(place.hello, place.host);
  }
}

export function startGame() {
  const o = outing.value;
  if (!o) return;
  if (outingsLeft(save.value) === 0) {
    toast('No daylight left today. Open the tavern!', 'info');
    return;
  }
  updateSave(startOuting);
  outing.value = { id: ++ids, place: o.place, phase: 'play' };
  audio.play('bell');
}

/** Lets tests look at the running game. */
export function exposeGame(debug: () => unknown) {
  if (outing.value) outing.value.debug = debug;
}

async function celebrate(news: LevelNews[]) {
  for (const n of news) {
    audio.play('levelup');
    await openModal({ kind: 'levelUp', news: n });
  }
}

export function finishGame(stars: StarRating) {
  const o = outing.value;
  if (!o || o.phase !== 'play') return;
  const out = finishOuting(save.value, o.place, stars, CONTENT, outingRng);
  save.value = out.save;
  outing.value = { ...o, phase: 'result', result: out.result };
  audio.play(stars > 0 ? 'serve' : 'repeat');
  haptics.success();
  void flushSave();
  void celebrate(out.news);
}

export async function doubleHaul() {
  const o = outing.value;
  if (!o?.result || o.doubled) return;
  if (!(await showRewardedAd('double_haul'))) return;
  updateSave((s) => ({
    ...s,
    pantry: addToPantry(s.pantry, o.result!.haul),
    ads: noteRewardedWatched(s.ads, Date.now()),
  }));
  if (outing.value?.id === o.id) outing.value = { ...outing.value, doubled: true };
  audio.play('coin', 4);
}

export async function extraOuting() {
  if (!(await showRewardedAd('extra_outing'))) return;
  updateSave((s) => ({
    ...grantExtraOuting(s),
    ads: noteRewardedWatched(s.ads, Date.now()),
  }));
  toast('The sun stays up a little longer!', 'star');
}

async function backToMap() {
  const o = outing.value;
  const tale = o?.phase === 'result' ? dueTale(save.value, o.place) : undefined;
  if (o && tale !== undefined) {
    setFlag(taleFlag(o.place, tale));
    await playDialogue(o.place.tales[tale]!, o.place.host);
  }
  if (screen.value !== 'outing') return;
  outing.value = null;
  screen.value = 'map';
}

export function leaveOuting() {
  const o = outing.value;
  if (o?.phase === 'play' && o.place.game !== 'door') {
    void openModal({
      kind: 'confirm',
      title: 'Head home already?',
      body: 'This outing will be over and your basket stays empty.',
      confirm: 'Head home',
      onConfirm: () => {
        outing.value = null;
        screen.value = 'map';
      },
    });
    return;
  }
  void backToMap();
}

// ── The Moonstone Door ───────────────────────────────────────────────────
const doorDate = () => localDateKey();

export const door = computed(() => {
  const dict = dictionary.value;
  if (!dict) return null;
  // Read the screen so the riddle refreshes when the player comes back on another day.
  void screen.value;
  const date = doorDate();
  const answer = doorWord(date, dict);
  const state = doorToday(save.value.door, date);
  return {
    date,
    answer,
    state,
    status: doorStatus(state, answer),
    rows: state.guesses.map((word) => ({ word, moons: readMoons(word, answer) })),
  };
});

export type DoorOutcome = 'unknown' | 'repeat' | 'wrong' | 'open' | 'shut';

export function tryDoor(word: string): DoorOutcome {
  const d = door.value;
  const dict = dictionary.value;
  if (!d || !dict || !dict.isValid(word)) return 'unknown';
  if (d.state.guesses.includes(word)) return 'repeat';
  updateSave((s) => guessDoor(s, word, d.date, d.answer));
  const now = door.value!;
  if (now.status === 'playing') return 'wrong';
  if (now.status === 'open') rewardDoor(now.state.guesses.length);
  void flushSave();
  return now.status;
}

function rewardDoor(tries: number) {
  const place = CONTENT.placeList.find((p) => p.game === 'door')!;
  if (save.value.door.rewarded) return;
  const coins = doorCoins(tries, save.value.door.streak);
  const haul = gather(place.finds, 3, outingRng);
  const xpBefore = save.value.xp;
  const paid = {
    ...save.value,
    coins: save.value.coins + coins,
    xp: xpBefore + 12,
    stats: { ...save.value.stats, coinsEarned: save.value.stats.coinsEarned + coins },
    pantry: addToPantry(save.value.pantry, haul),
    door: { ...save.value.door, rewarded: true },
  };
  const levels = applyLevelUps(paid, xpBefore, CONTENT);
  save.value = levels.save;
  if (outing.value) outing.value = { ...outing.value, result: { stars: 3, haul, coins, xp: 12 } };
  audio.play('serve');
  haptics.success();
  void celebrate(levels.news);
}
