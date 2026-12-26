import { useState } from 'preact/hooks';
import {
  doubleHaul,
  extraOuting,
  leaveOuting,
  outing,
  startGame,
  type Outing,
} from '../../app/outings';
import { save } from '../../app/state';
import { canHaveExtraOuting, outingsLeft } from '../../game/explore';
import { ads } from '../../services/ads';
import { Icon } from '../art/Icons';
import { Portrait } from '../art/Portrait';
import { placeImage } from '../art/renders';
import { Button, IconButton } from '../components/Button';
import { CoinPill } from '../components/Hud';
import { DoorGame } from '../outing/DoorGame';
import { FishingGame } from '../outing/FishingGame';
import { ForageGame } from '../outing/ForageGame';
import { Haul } from '../outing/Haul';
import { PairsGame } from '../outing/PairsGame';
import { RockfallGame } from '../outing/RockfallGame';
import { StarRow } from '../outing/StarRow';
import './outing.css';

const GAMES = {
  forage: ForageGame,
  fishing: FishingGame,
  pairs: PairsGame,
  rockfall: RockfallGame,
  door: DoorGame,
};

/** Start button, or the way to one more outing when the day is spent. */
function StartButton({ label }: { label: string }) {
  const left = outingsLeft(save.value);
  if (left > 0)
    return (
      <Button variant="gold" size="lg" block silent onClick={startGame}>
        {label}
      </Button>
    );
  return (
    <>
      {canHaveExtraOuting(save.value) && ads.rewardedReady.value && (
        <Button variant="green" icon="ad" block onClick={() => void extraOuting()}>
          Watch an ad: one more outing
        </Button>
      )}
      <p class="muted center small">No daylight left. Open the tavern tonight for a new day.</p>
    </>
  );
}

function Ready({ o }: { o: Outing }) {
  const { place } = o;
  const left = outingsLeft(save.value);
  return (
    <div class="outing-card">
      <div class="outing-host">
        <Portrait spec={place.host.portrait} />
      </div>
      <div class="panel outing-panel">
        <h2 class="panel-title">{place.gameName}</h2>
        <p class="outing-hostname muted center">with {place.host.name}</p>
        <p class="modal-text center">{place.howTo}</p>
        <div class="outing-facts">
          <span>
            Best <StarRow value={save.value.explore.best[place.id] ?? 0} size={18} />
          </span>
          <span>
            <Icon name="star" size={16} /> {left} {left === 1 ? 'outing' : 'outings'} left today
          </span>
        </div>
        <StartButton label="Let’s go!" />
      </div>
    </div>
  );
}

function Result({ o }: { o: Outing }) {
  const r = o.result!;
  const [cheer] = useState(
    () => o.place.cheers[Math.floor(Math.random() * o.place.cheers.length)]!,
  );
  const [busy, setBusy] = useState(false);
  const title = ['Slim pickings', 'Not bad!', 'Splendid!', 'Magnificent!'][r.stars];
  return (
    <div class="outing-card">
      <div class="outing-host">
        <Portrait spec={o.place.host.portrait} mood="happy" />
      </div>
      <div class="panel outing-panel">
        <h2 class="panel-title">{title}</h2>
        <div class="outing-stars">
          <StarRow value={r.stars} size={40} />
        </div>
        <p class="modal-text center muted">
          “{r.stars > 0 ? cheer : 'We all have days like that. Take this for the road.'}”
        </p>
        <Haul result={r} times={o.doubled ? 2 : 1} />
        <div class="modal-actions">
          {!o.doubled && ads.rewardedReady.value && (
            <Button
              variant="green"
              icon="ad"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await doubleHaul();
                setBusy(false);
              }}
            >
              Watch an ad: double the basket
            </Button>
          )}
          {outingsLeft(save.value) > 0 && (
            <Button variant="wood" onClick={startGame}>
              Go again
            </Button>
          )}
          <Button variant="gold" onClick={leaveOuting}>
            Head back
          </Button>
        </div>
      </div>
    </div>
  );
}

export function OutingScreen() {
  const o = outing.value;
  if (!o) return null;
  const Game = GAMES[o.place.game];
  return (
    <div class={`screen outing is-${o.place.id} is-${o.phase}`}>
      <img class="outing-view" src={placeImage(o.place.id)} alt="" />
      <header class="hud">
        <IconButton icon="back" label="Back to the map" onClick={leaveOuting} />
        <div class="hud-title">
          <div class="hud-title-main">{o.place.name}</div>
          <div class="hud-title-sub">{o.place.gameName}</div>
        </div>
        <CoinPill />
      </header>
      {o.phase === 'ready' && <Ready o={o} />}
      {o.phase === 'play' && <Game key={o.id} />}
      {o.phase === 'result' && <Result o={o} />}
    </div>
  );
}
