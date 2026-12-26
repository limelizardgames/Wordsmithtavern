import { useState } from 'preact/hooks';
import { door, exposeGame, outing, tryDoor } from '../../app/outings';
import { save } from '../../app/state';
import { DOOR_LETTERS, DOOR_TRIES, type Moon } from '../../game/minigames/door';
import { audio } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { Icon } from '../art/Icons';
import { useTyping } from './clock';
import { Haul } from './Haul';

const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const MOON_NAMES: Record<Moon, string> = {
  full: 'right place',
  half: 'wrong place',
  new: 'not in the word',
};

export function DoorGame() {
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const d = door.value;
  exposeGame(() => ({ answer: door.value?.answer, status: door.value?.status }));

  const press = (key: string) => {
    if (!d || d.status !== 'playing') return;
    if (key === 'Backspace') {
      setTyped((t) => t.slice(0, -1));
      return;
    }
    if (key !== 'Enter') {
      if (typed.length >= DOOR_LETTERS) return;
      audio.play('tile', typed.length);
      haptics.tick();
      setTyped((t) => (t + key).slice(0, DOOR_LETTERS));
      return;
    }
    if (typed.length < DOOR_LETTERS) {
      setNote(`The door wants ${DOOR_LETTERS} letters.`);
      audio.play('repeat');
      return;
    }
    const outcome = tryDoor(typed);
    if (outcome === 'unknown' || outcome === 'repeat') {
      setNote(outcome === 'unknown' ? 'The door has never heard of it.' : 'You tried that one.');
      audio.play('bad');
      haptics.warning();
      return;
    }
    setTyped('');
    setNote('');
    if (outcome === 'wrong') audio.play('page');
    if (outcome === 'shut') audio.play('repeat');
  };
  useTyping(press);
  if (!d) return null;

  const best = new Map<string, Moon>();
  const rank = { new: 0, half: 1, full: 2 };
  for (const row of d.rows) {
    row.word.split('').forEach((ch, i) => {
      const old = best.get(ch);
      if (!old || rank[row.moons[i]!] > rank[old]) best.set(ch, row.moons[i]!);
    });
  }
  const playing = d.status === 'playing';
  const result = outing.value?.result;
  return (
    <div class="game door">
      <div class="door-rows">
        {Array.from({ length: DOOR_TRIES }, (_, r) => {
          const row = d.rows[r];
          const text = row?.word ?? (r === d.rows.length && playing ? typed : '');
          return (
            <div class={`door-row ${row ? 'is-read' : ''}`}>
              {Array.from({ length: DOOR_LETTERS }, (_, i) => {
                const moon = row?.moons[i];
                return (
                  <span
                    class={`door-cell ${moon ? `is-${moon}` : text[i] ? 'is-typed' : ''}`}
                    style={{ animationDelay: `${i * 90}ms` }}
                    aria-label={
                      text[i]
                        ? `${text[i]!.toUpperCase()}${moon ? `, ${MOON_NAMES[moon]}` : ''}`
                        : undefined
                    }
                  >
                    {text[i]?.toUpperCase()}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      {playing ? (
        <>
          <p class="door-note" aria-live="polite">
            {note || (
              <>
                <i class="moon is-full" /> right place <i class="moon is-half" /> wrong place
              </>
            )}
          </p>
          <div class="door-keys">
            {KEYS.map((row, r) => (
              <div class="door-keyrow">
                {r === 2 && (
                  <button
                    class="door-key is-wide"
                    onClick={() => press('Enter')}
                    aria-label="Try the word"
                  >
                    <Icon name="check" size={20} />
                  </button>
                )}
                {row.split('').map((k) => (
                  <button
                    class={`door-key ${best.has(k) ? `is-${best.get(k)}` : ''}`}
                    onClick={() => press(k)}
                  >
                    {k.toUpperCase()}
                  </button>
                ))}
                {r === 2 && (
                  <button
                    class="door-key is-wide"
                    onClick={() => press('Backspace')}
                    aria-label="Delete letter"
                  >
                    <Icon name="back" size={20} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div class="door-end panel">
          <h2 class="panel-title">
            {d.status === 'open' ? 'The door swings open!' : 'The door stays shut'}
          </h2>
          <p class="modal-text center">
            {d.status === 'open'
              ? `Solved in ${d.rows.length}. ${save.value.door.streak > 1 ? `That is ${save.value.door.streak} days in a row!` : 'Moonlight pours out.'}`
              : `Today’s word was ${d.answer.toUpperCase()}. No matter: a new one is carved by morning.`}
          </p>
          {result && <Haul result={result} />}
        </div>
      )}
    </div>
  );
}
