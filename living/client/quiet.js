// The quiet page. app.js draws the world and says what is in it; quiet-*.js decide what is said about it on the screen: the few texts
// over the world (texts.js finds their places), the card of the thing one taps (cards.js knows what it says), the news, the bar and
// the first look. Nothing here changes the world: orders go through app.js, the way a click does.
import { bar, hint } from './quiet-bar.js';
import { close, open, point } from './quiet-card.js';
import { PB, asks, info, readyCards, worldCard } from './quiet-cards.js';
import { hunting, ring, spots } from './quiet-hunt.js';
import { inbox, news, readyNews } from './quiet-news.js';
import { at, frame, pool, readyOver, shown } from './quiet-over.js';
import { COVER, readyRoom, room } from './quiet-room.js';
import { dug, talk, voice } from './quiet-say.js';
import { built, home, show, start, touched } from './quiet-start.js';
import { app, lend, now, quiet } from './quiet-state.js';
import { ground, ownTill, tap } from './quiet-touch.js';
import * as TELL from './tell.js';
import { WORDS as S } from './words.js';

export function QUIET(o) {
  lend(o);
  readyOver();
  readyRoom();
  readyCards();
  readyNews();
  TELL.join({ S, app, open, room, COVER });
  return {
    help: PB.list,
    problem: PB.open,
    open,
    at,
    frame,
    talk,
    voice,
    dug,
    news,
    inbox,
    bar,
    info,
    point,
    asks,
    tap,
    ground,
    ring,
    spots,
    hunting,
    close,
    hint,
    home,
    built,
    show,
    start,
    touched,
    worldCard,
    moved: () => {
      quiet.movedAt = now();
    },
    own: () => now() < ownTill,
    get pool() {
      return pool;
    },
    get shown() {
      return shown;
    },
    get card() {
      return quiet.card;
    },
  };
}
