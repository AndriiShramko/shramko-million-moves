// The same track with another vehicle than that of its maker: what one drives there is chosen here, and stays chosen for the next track. For the page such a track is a place
// of its own (as): it has the road, the coins and the ground of the place it belongs to (base), and the vehicle, the pace and the best lap of the guest.
import * as Course from './course.js';
import { pl } from './race-places.js';
import { el, kept, race } from './race-state.js';
import { RIDES, riders } from './rides.js';
import { dress, lay } from './stage-guest.js';
import { WORDS as S } from './words.js';

const ALL = [...Object.keys(RIDES), 'drone'];
// what a link asks for goes before what was chosen here the last time
let mine = '';
function readyGuest() {
  const l = new URLSearchParams(location.search).get('ride');
  mine = ALL.includes(l) ? l : kept('mmRide') || '';
}
const choose = (kind) => {
    mine = kind;
    kept('mmRide', kind);
  },
  // d: the race as its maker has made it
  kinds = (d) => ALL.filter((k) => riders(d).includes(k)),
  pick = (d) => (kinds(d).includes(mine) ? mine : d.ride),
  name = (kind) => (kind === 'drone' ? S.flDrone : S['fl_' + kind]),
  // what the button says that leads into it
  into = (kind) => (kind === 'drone' ? S.raToDrone : S['raSit_' + kind]);

function as(z, kind) {
  const b = z.base;
  if (!kind || kind === b.d.ride || !b.K || !RIDES[kind]) return b;
  if (!b.guests) b.guests = new Map();
  let g = b.guests.get(kind);
  if (g) return g;
  const K = Course.guest(b.K, RIDES[kind]);
  g = Object.assign(Object.create(b), {
    K,
    V: K.V,
    sig: (b.sig || b.id) + ':' + kind,
    d: { ...b.d, ride: kind, look: undefined, color: '' },
    tide: null,
    lift: 0,
  });
  dress(g);
  b.guests.set(kind, g);
  return g;
}

// buttons for all that can move there. now: what is chosen, go: gets the other one
function chips(box, l, now, go) {
  box.replaceChildren(
    ...(l.length > 1 ? l : []).map((k) => {
      const b = el('button', k === now ? 'on' : '', name(k));
      b.type = 'button';
      b.setAttribute('aria-pressed', k === now);
      b.onclick = () => k !== now && go(k);
      return b;
    }),
  );
  return box;
}

// water for the boats and planks for the wheels lie there as long as somebody drives with them: whoever drives here sees their own, who only looks that of the last start
function under(z, now) {
  if (!z.guests) return;
  const h = race.heats.filter((e) => e.c === z.id && e.ver === z.ver).sort((a, b) => b.start - a.start)[0];
  lay(z, race.on ? pl : h && z.guests.get(h.ride), race.on && race.c ? race.c.t : (now / 1000) % 3600);
}

export { as, chips, choose, into, kinds, name, pick, readyGuest, under };
