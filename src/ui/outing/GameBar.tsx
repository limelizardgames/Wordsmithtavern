import { Icon } from '../art/Icons';
import { StarRow } from './StarRow';

/** Time, stars so far, and a way to pack up early and keep them. */
export function GameBar({
  left,
  stars,
  label,
  onDone,
}: {
  left?: number | null;
  stars?: number;
  label: string;
  onDone?: () => void;
}) {
  return (
    <div class="game-bar">
      {left !== undefined && (
        <span class={`game-chip ${left !== null && left <= 10 ? 'is-low' : ''}`}>
          <Icon name={left === null ? 'leaf' : 'hourglass'} size={16} />
          {left === null
            ? 'Relaxed'
            : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
        </span>
      )}
      <span class="game-chip game-label">{label}</span>
      {stars !== undefined && (
        <span class="game-chip">
          <StarRow value={stars} size={16} />
        </span>
      )}
      {onDone && (
        <button class="game-chip game-done" onClick={onDone}>
          Pack up
        </button>
      )}
    </div>
  );
}
