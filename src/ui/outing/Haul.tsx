import { groupHaul, type OutingResult } from '../../game/explore';
import { Icon, IngredientIcon, INGREDIENT_NAMES } from '../art/Icons';

/** What came home in the basket. */
export function Haul({ result, times = 1 }: { result: OutingResult; times?: number }) {
  return (
    <>
      <ul class="haul">
        {groupHaul(result.haul).map(([id, n], i) => (
          <li style={{ animationDelay: `${150 + i * 110}ms` }}>
            <IngredientIcon id={id} size={34} />
            <span>{INGREDIENT_NAMES[id]}</span>
            <strong>×{n * times}</strong>
          </li>
        ))}
      </ul>
      <div class="haul-extras">
        {result.coins > 0 && (
          <span>
            <Icon name="coin" size={18} /> +{result.coins}
          </span>
        )}
        <span>
          <Icon name="crown" size={18} /> +{result.xp} renown
        </span>
      </div>
    </>
  );
}
