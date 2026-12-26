import { useRef, useState } from 'preact/hooks';
import { exposeGame, finishGame, outingRng } from '../../app/outings';
import {
  createForage,
  FORAGE_SECONDS,
  FORAGE_WORDS,
  forageStars,
  lineBetween,
  wordAlong,
} from '../../game/minigames/forage';
import { audio } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { useClock } from './clock';
import { GameBar } from './GameBar';

export function ForageGame() {
  const [game] = useState(() => createForage(outingRng));
  const [found, setFound] = useState<Array<{ word: string; line: number[] }>>([]);
  const [line, setLine] = useState<number[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: number; cell: number } | null>(null);
  const over = useRef(false);
  exposeGame(() => ({ ...game, found: found.map((f) => f.word) }));

  const end = (count = found.length) => {
    if (over.current) return;
    over.current = true;
    finishGame(forageStars(count));
  };
  const left = useClock(FORAGE_SECONDS, null, () => end());

  const cellAt = (e: PointerEvent): number => {
    const r = grid.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * game.cols);
    const y = Math.floor(((e.clientY - r.top) / r.height) * game.rows);
    return x < 0 || y < 0 || x >= game.cols || y >= game.rows ? -1 : y * game.cols + x;
  };

  const down = (e: PointerEvent) => {
    const cell = cellAt(e);
    if (cell < 0 || over.current) return;
    e.preventDefault();
    grid.current!.setPointerCapture(e.pointerId);
    start.current = { id: e.pointerId, cell };
    setLine([cell]);
    audio.play('tile', 0);
  };
  const move = (e: PointerEvent) => {
    if (start.current?.id !== e.pointerId) return;
    const cell = cellAt(e);
    if (cell < 0) return;
    const next = lineBetween(game, start.current.cell, cell);
    if (next.length === 1 && cell !== start.current.cell) return;
    if (next.length !== line.length) {
      if (next.length > line.length) audio.play('tile', next.length - 1);
      haptics.tick();
    }
    setLine(next);
  };
  const up = (e: PointerEvent) => {
    if (start.current?.id !== e.pointerId) return;
    start.current = null;
    const word = wordAlong(game, line);
    if (word && !found.some((f) => f.word === word)) {
      const all = [...found, { word, line }];
      setFound(all);
      audio.play('word');
      haptics.success();
      if (all.length === game.words.length) setTimeout(() => end(all.length), 700);
    } else if (line.length > 2) {
      audio.play('repeat');
    }
    setLine([]);
  };

  const pickedCells = new Set(line);
  const foundCells = new Map(found.flatMap((f, i) => f.line.map((c) => [c, i] as const)));
  return (
    <div class="game forage">
      <GameBar
        left={left}
        label={`${found.length} of ${FORAGE_WORDS} found`}
        stars={forageStars(found.length)}
        onDone={() => end()}
      />
      <ul class="forage-words" aria-label="Words to find">
        {game.words.map((w) => (
          <li class={found.some((f) => f.word === w) ? 'is-found' : ''}>{w}</li>
        ))}
      </ul>
      <div
        ref={grid}
        class="forage-grid"
        style={{ '--cols': game.cols, '--rows': game.rows }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null;
          setLine([]);
        }}
      >
        {game.cells.map((ch, i) => (
          <span
            class={[
              'forage-cell',
              foundCells.has(i) && `is-found hue-${foundCells.get(i)! % 6}`,
              pickedCells.has(i) && 'is-picked',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {ch.toUpperCase()}
          </span>
        ))}
      </div>
    </div>
  );
}
