import { useRef, useState } from 'preact/hooks';
import { exposeGame, finishGame, outingRng } from '../../app/outings';
import { dictionary } from '../../app/state';
import {
  blast,
  createRockfall,
  fall,
  ROCKFALL_GOALS,
  ROCKFALL_SECONDS,
  rockfallStars,
  SHAFT_COLS,
  SHAFT_ROWS,
  spell,
} from '../../game/minigames/rockfall';
import { audio } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { Icon } from '../art/Icons';
import { useClock, useTyping } from './clock';
import { GameBar } from './GameBar';

export function RockfallGame() {
  const game = useRef(createRockfall(outingRng));
  const picked = useRef<number[]>([]);
  const [, redraw] = useState(0);
  const [note, setNote] = useState<{ id: number; text: string; good: boolean } | null>(null);
  const over = useRef(false);
  const g = game.current;
  exposeGame(() => game.current);

  const end = () => {
    if (over.current) return;
    over.current = true;
    finishGame(rockfallStars(game.current.score));
  };
  const left = useClock(
    ROCKFALL_SECONDS,
    (seconds) => {
      if (over.current) return;
      const before = game.current;
      game.current = fall(before, seconds, outingRng);
      if (game.current.nextId !== before.nextId) redraw((n) => n + 1);
      if (game.current.full) {
        audio.play('bad');
        haptics.thud();
        end();
      }
    },
    end,
  );

  const toggle = (id: number) => {
    const at = picked.current.indexOf(id);
    // Tapping a picked rock lets go of it and everything after it.
    picked.current = at >= 0 ? picked.current.slice(0, at) : [...picked.current, id];
    audio.play('tile', picked.current.length - 1);
    haptics.tick();
    redraw((n) => n + 1);
  };
  const clear = () => {
    picked.current = [];
    redraw((n) => n + 1);
  };
  const go = () => {
    const dict = dictionary.value;
    if (!dict || over.current || picked.current.length === 0) return;
    const word = spell(game.current, picked.current).toUpperCase();
    const before = game.current.score;
    const out = blast(game.current, picked.current, dict);
    game.current = out.game;
    picked.current = [];
    const good = out.outcome === 'cleared';
    setNote({
      id: Math.random(),
      good,
      text: good
        ? `${word} +${out.game.score - before}`
        : out.outcome === 'short'
          ? 'Three letters at least!'
          : `${word}? The mountain grumbles.`,
    });
    audio.play(good ? 'word' : 'bad');
    if (good) haptics.success();
    else haptics.error();
  };
  useTyping((key) => {
    if (key === 'Enter') go();
    else if (key === 'Backspace') {
      picked.current = picked.current.slice(0, -1);
      redraw((n) => n + 1);
    } else {
      const rock = game.current.columns
        .flat()
        .find((r) => r.letter === key && !picked.current.includes(r.id));
      if (rock) toggle(rock.id);
    }
  });

  const stars = rockfallStars(g.score);
  const word = spell(g, picked.current);
  const tallest = Math.max(...g.columns.map((c) => c.length));
  return (
    <div class="game rockfall">
      <GameBar
        left={left}
        label={`${g.score}${stars < 3 ? ` / ${ROCKFALL_GOALS[stars as 0 | 1 | 2]}` : ''} points`}
        stars={stars}
        onDone={end}
      />
      <div
        class={`shaft ${tallest >= SHAFT_ROWS - 1 ? 'is-danger' : ''}`}
        style={{ '--cols': SHAFT_COLS, '--rows': SHAFT_ROWS }}
      >
        {g.columns.flatMap((col, c) =>
          col.map((r, row) => {
            const at = picked.current.indexOf(r.id);
            return (
              <button
                key={r.id}
                class={`rock shape-${r.id % 3} ${at >= 0 ? 'is-picked' : ''}`}
                style={{
                  left: `${(c / SHAFT_COLS) * 100}%`,
                  bottom: `${(row / SHAFT_ROWS) * 100}%`,
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  toggle(r.id);
                }}
                aria-label={`Rock ${r.letter.toUpperCase()}`}
              >
                <span>{r.letter.toUpperCase()}</span>
              </button>
            );
          }),
        )}
      </div>
      <div class="rock-word">
        {word ? (
          <>
            <button class="rock-btn" onClick={clear} aria-label="Clear letters">
              <Icon name="close" size={20} />
            </button>
            <strong>{word.toUpperCase()}</strong>
            <button class="rock-btn is-go" onClick={go} aria-label={`Blast the word ${word}`}>
              <Icon name="check" size={22} />
            </button>
          </>
        ) : note ? (
          <span key={note.id} class={`rock-note ${note.good ? 'is-good' : 'is-bad'}`}>
            {note.text}
          </span>
        ) : (
          <span class="rock-note">Tap rocks to spell a word</span>
        )}
      </div>
    </div>
  );
}
