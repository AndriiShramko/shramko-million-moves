// How much the drone helps: acro, horizon or level (angle in the words of the simulator). One rule and nothing beside it: the last one who spoke.
// The mark on the screen, the key M, the window and the settings say it, and so does the switch of the radio when somebody flips it. Everybody
// else asks mode() here. What the drone really flies stands in the channels of its model (ride.mode in drone.js), and the mark shows that.
import { G, P } from './engine.js';
import { set } from './seat.js';

const ROUND = ['acro', 'angle', 'horizon'], // the way round of the key M, as in the simulator
  STAYS = 70; // ms: a switch that goes from one end to the other passes the middle, and only where it stays is a word

const mode = () => P.get('flight.mode'),
  choose = (m) => P.put('flight.mode', m),
  next = () => choose(ROUND[(ROUND.indexOf(mode()) + 1) % ROUND.length]);

let of = null,
  ranges = [],
  what = '',
  seen = '',
  since = 0;

// where the mode switch of this radio stands, nothing when it has none. The place and not the mode: two places may mean the same mode. What
// they mean belongs to it, so that a switch that was set up anew is a new one
function place(p, f) {
  if (of !== p) {
    of = p;
    ranges = (p.switches || G.switchesFromProfile(p)).ranges.filter((r) => r.fn === 'angle' || r.fn === 'horizon');
    what = JSON.stringify(ranges.map((r) => [r.fn, r.input, r.lo, r.hi]));
  }
  if (!ranges.length) return '';
  const at = ranges.map(({ input }) => {
    const us = G.channelUs(input, f);
    return us === null ? '' : G.bandOf(input, us)[0];
  });
  return at.join('/') + ' ' + what;
}

// The switch speaks when it stands somewhere else than where it was seen last: that is a flip, also one that was made while the page was closed,
// and a radio that is new here was never seen. key: which radio; p: its setup; f: its frame; m: what the switch means now. Has it spoken?
function switched(key, p, f, m, now) {
  const at = place(p, f);
  if (at !== seen) {
    seen = at;
    since = now;
  }
  if (!at || (set.stood || {})[key] === at || now - since < STAYS) return false;
  set.stood = { ...set.stood, [key]: at };
  return choose(m);
}

export { choose, mode, next, switched };
