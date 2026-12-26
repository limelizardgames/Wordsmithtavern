import { useRef, useState } from 'preact/hooks';
import { exposeGame, finishGame, outingRng } from '../../app/outings';
import {
  createFishing,
  FISHING_SECONDS,
  FISHING_WORDS,
  fishingDone,
  fishingStars,
  hook,
  LANES,
  swim,
} from '../../game/minigames/fishing';
import { audio } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { useClock, useTyping } from './clock';
import { GameBar } from './GameBar';

const COLOURS = ['#f0a04b', '#7fc4d8', '#e58a8a', '#a8d08d', '#c9a6e0'];

function FishArt({ colour }: { colour: string }) {
  return (
    <svg viewBox="0 0 84 52" aria-hidden="true">
      <path d="M20 26 L2 8 Q8 26 2 44 Z" fill={colour} stroke="#1d2b33" stroke-width="2.5" />
      <path d="M36 9 Q48 -4 58 9 Z" fill={colour} stroke="#1d2b33" stroke-width="2.5" />
      <ellipse cx="48" cy="27" rx="33" ry="20" fill={colour} stroke="#1d2b33" stroke-width="2.5" />
      <ellipse cx="46" cy="36" rx="24" ry="9" fill="#fff" opacity="0.35" />
      <circle cx="70" cy="21" r="4.6" fill="#fff" stroke="#1d2b33" stroke-width="1.5" />
      <circle cx="71.5" cy="21" r="2.2" fill="#1d2b33" />
      <path d="M73 32 q-4 4 -8 2" fill="none" stroke="#1d2b33" stroke-width="2" />
    </svg>
  );
}

export function FishingGame() {
  const game = useRef(createFishing(outingRng));
  const [, redraw] = useState(0);
  const [splash, setSplash] = useState<{ id: number; x: number; lane: number } | null>(null);
  const over = useRef(false);
  const g = game.current;
  exposeGame(() => game.current);

  const end = () => {
    if (over.current) return;
    over.current = true;
    finishGame(fishingStars(game.current.word));
  };
  const left = useClock(
    FISHING_SECONDS,
    (seconds) => {
      if (over.current) return;
      game.current = swim(game.current, seconds, outingRng);
      redraw((n) => n + 1);
    },
    end,
  );

  const cast = (id: number) => {
    const fish = game.current.fish.find((f) => f.id === id);
    if (!fish || over.current || fishingDone(game.current)) return;
    const out = hook(game.current, id);
    game.current = out.game;
    if (out.outcome === 'wrong') {
      setSplash({ id: game.current.misses, x: fish.x, lane: fish.lane });
      audio.play('bad');
      haptics.warning();
      return;
    }
    audio.play(out.outcome === 'landed' ? 'word' : 'tile', out.game.hooked);
    haptics.success();
    if (fishingDone(game.current)) setTimeout(end, 700);
  };
  useTyping((key) => {
    const fish = game.current.fish.find((f) => f.letter === key && f.x > 0 && f.x < 1);
    if (fish) cast(fish.id);
  });

  const word = g.words[Math.min(g.word, g.words.length - 1)]!;
  const hooked = fishingDone(g) ? word.length : g.hooked;
  return (
    <div class="game fishing">
      <GameBar
        left={left}
        label={`${g.word} of ${FISHING_WORDS} landed`}
        stars={fishingStars(g.word)}
        onDone={end}
      />
      <div class="fishing-word" aria-label={`Spell ${word}`}>
        {word.split('').map((ch, i) => (
          <span class={i < hooked ? 'is-hooked' : i === hooked ? 'is-next' : ''}>
            {ch.toUpperCase()}
          </span>
        ))}
      </div>
      <div class="water">
        {g.fish.map((f) => (
          <button
            key={f.id}
            class={`fish ${f.speed < 0 ? 'is-left' : ''}`}
            style={{ left: `${f.x * 100}%`, top: `${((f.lane + 0.5) / LANES) * 100}%` }}
            onPointerDown={(e) => {
              e.preventDefault();
              cast(f.id);
            }}
            aria-label={`Fish ${f.letter.toUpperCase()}`}
          >
            <FishArt colour={COLOURS[f.id % COLOURS.length]!} />
            <span>{f.letter.toUpperCase()}</span>
          </button>
        ))}
        {splash && (
          <span
            key={splash.id}
            class="splash"
            style={{ left: `${splash.x * 100}%`, top: `${((splash.lane + 0.5) / LANES) * 100}%` }}
          >
            Hee hee!
          </span>
        )}
      </div>
    </div>
  );
}
