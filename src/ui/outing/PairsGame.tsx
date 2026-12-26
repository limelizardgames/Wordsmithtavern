import { useEffect, useRef, useState } from 'preact/hooks';
import { exposeGame, finishGame, outingRng } from '../../app/outings';
import { cover, createPairs, flip, PAIRS, pairsDone, pairsStars } from '../../game/minigames/pairs';
import { audio } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { IngredientIcon, INGREDIENT_NAMES } from '../art/Icons';
import type { IngredientId } from '../../game/types';
import { GameBar } from './GameBar';

const GOODS = Object.keys(INGREDIENT_NAMES) as IngredientId[];

export function PairsGame() {
  const [game, setGame] = useState(() => createPairs(GOODS, outingRng));
  const over = useRef(false);
  exposeGame(() => game);

  // Two that don't match are covered up again after a good look.
  useEffect(() => {
    if (game.open.length < 2) return;
    const timer = setTimeout(() => setGame(cover), 950);
    return () => clearTimeout(timer);
  }, [game]);

  const turn = (i: number) => {
    if (over.current) return;
    const out = flip(game, i);
    if (out.outcome === 'none') return;
    setGame(out.game);
    haptics.tick();
    if (out.outcome === 'match') audio.play('word');
    else audio.play('tile', out.outcome === 'miss' ? 0 : 3);
    if (pairsDone(out.game)) {
      over.current = true;
      setTimeout(() => finishGame(pairsStars(out.game.misses)), 800);
    }
  };

  const matched = game.cards.filter((c) => c.matched).length / 2;
  return (
    <div class="game pairs">
      <GameBar
        label={`${matched} of ${PAIRS} pairs · ${game.misses} ${game.misses === 1 ? 'miss' : 'misses'}`}
        stars={pairsStars(game.misses)}
      />
      <div class="crates">
        {game.cards.map((c, i) => {
          const up = c.matched || game.open.includes(i);
          return (
            <button
              class={`crate ${up ? 'is-up' : ''} ${c.matched ? 'is-matched' : ''}`}
              onClick={() => turn(i)}
              aria-label={up ? INGREDIENT_NAMES[c.item] : `Covered crate ${i + 1}`}
            >
              <span class="crate-lid" />
              <span class="crate-goods">{up && <IngredientIcon id={c.item} size="66%" />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
