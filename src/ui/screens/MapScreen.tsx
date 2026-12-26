import { extraOuting, visit, door } from '../../app/outings';
import { level, save, screen } from '../../app/state';
import { CONTENT } from '../../content';
import { canHaveExtraOuting, outingsLeft, type PlaceDef } from '../../game/explore';
import { pantryTotal } from '../../game/pantry';
import type { IngredientId } from '../../game/types';
import { ads } from '../../services/ads';
import { audio } from '../../services/audio';
import { Icon, IngredientIcon, INGREDIENT_NAMES } from '../art/Icons';
import { Portrait } from '../art/Portrait';
import { placeImage } from '../art/renders';
import { Button, IconButton } from '../components/Button';
import { CoinPill } from '../components/Hud';
import { StarRow } from '../outing/StarRow';
import './outing.css';
import './screens.css';

function PlaceCard({ place, left }: { place: PlaceDef; left: number }) {
  const locked = level.value < place.level;
  const isDoor = place.game === 'door';
  const status = door.value?.status;
  const streak = door.value?.state.streak ?? 0;
  let note: string;
  if (locked) note = `Opens at renown ${place.level}`;
  else if (isDoor)
    note =
      status === 'open'
        ? 'Solved! Back tomorrow'
        : status === 'shut'
          ? 'New word tomorrow'
          : 'Today’s riddle is waiting';
  else note = left > 0 ? place.gameName : 'No daylight left today';
  return (
    <button
      class={`place ${locked ? 'is-locked' : ''}`}
      disabled={locked}
      onClick={() => {
        audio.play('page');
        void visit(place);
      }}
    >
      <img class="place-view" src={placeImage(place.id, true)} alt="" />
      {!locked && (
        <span class="place-host">
          <Portrait spec={place.host.portrait} />
        </span>
      )}
      <span class="place-text">
        <strong class="place-name">{place.name}</strong>
        <span class="place-blurb">{place.blurb}</span>
        <span class="place-note">
          {(locked || isDoor) && <Icon name={locked ? 'lock' : 'sparkle'} size={14} />} {note}
          {!locked && !isDoor && <StarRow value={save.value.explore.best[place.id] ?? 0} />}
          {!locked && isDoor && streak > 1 && <span class="place-streak">{streak} in a row</span>}
        </span>
      </span>
    </button>
  );
}

export function MapScreen() {
  const s = save.value;
  const left = outingsLeft(s);
  const pantry = Object.entries(s.pantry) as Array<[IngredientId, number]>;
  return (
    <div class="screen map">
      <header class="hud">
        <IconButton icon="back" label="Back to the tavern" onClick={() => (screen.value = 'hub')} />
        <div class="hud-title">
          <div class="hud-title-main">Explore Quillhaven</div>
          <div class="hud-title-sub">
            {left > 0
              ? `Daylight for ${left} more ${left === 1 ? 'outing' : 'outings'}`
              : 'The sun is setting. Open the tavern for a new day.'}
          </div>
        </div>
        <CoinPill />
      </header>
      <div class="map-scroll">
        {canHaveExtraOuting(s) && ads.rewardedReady.value && (
          <Button variant="green" icon="ad" block onClick={() => void extraOuting()}>
            Watch an ad: one more outing
          </Button>
        )}
        <div class="places">
          {CONTENT.placeList.map((p) => (
            <PlaceCard place={p} left={left} />
          ))}
        </div>
        <section class="pantry panel">
          <h2 class="panel-title pantry-title">
            <Icon name="basket" size={22} /> Pantry
          </h2>
          {pantryTotal(s.pantry) === 0 ? (
            <p class="muted center">Bare as a goblin’s bookshelf. Go and gather something!</p>
          ) : (
            <ul class="pantry-items">
              {pantry.map(([id, n]) => (
                <li>
                  <IngredientIcon id={id} size={26} />
                  <span>{INGREDIENT_NAMES[id]}</span>
                  <strong>×{n}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div class="banner-spacer" />
    </div>
  );
}
