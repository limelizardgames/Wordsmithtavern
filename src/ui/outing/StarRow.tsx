import { Icon } from '../art/Icons';

/** Up to three stars for a minigame. */
export function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span class="star-row" aria-label={`${value} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <Icon name={i <= value ? 'star' : 'starEmpty'} size={size} />
      ))}
    </span>
  );
}
