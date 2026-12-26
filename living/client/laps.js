// Tracks around the pilot, and the lap: the same rule as on the server.
import { st } from './cockpit.js';
import { flat, kind, who } from './garage.js';
import { list } from './hangar.js';
import { big } from './instruments.js';
import { left } from './lap-gates.js';
import { app, eye, pos, seat, time } from './seat.js';
import * as M from './solid.js';
import { WORDS as S } from './words.js';

let near = [],
  nearAt = 0;

// may one come here in what one sits in? A track with a road of its own is driven in its race (race.js), in the air above it drones fly their laps
const lets = (t) => kind() === 'drone' || (!t.race && (!t.also || t.also.includes(kind())));

const tracks = () => {
  const now = performance.now();
  if (now > nearAt) {
    nearAt = now + 400;
    near = seat.place.play().tracks.filter(lets);
  }
  return near;
};

// the tracks whose first gate stands around a point, not farther than one looks for it, the nearest first
const around = (x, z) =>
  tracks()
    .map((e) => [Math.hypot(e.gates[0].x - x, e.gates[0].z - z), e])
    .filter((e) => e[0] < 45)
    .sort((a, b) => a[0] - b[0])
    .map((e) => e[1]);

// what comes next, as the pilot sees it: for a car or a boat the gate stands on the ground before it
const low = {},
  next = () => {
    const g = coming();
    return g && flat() ? Object.assign(low, g, { y: pos[1] + g.size / 2 }) : g;
  };

// the track whose gate that is, and its number; the start gate when no lap is on the way
function goal() {
  if (st !== 'fly') return null;
  if (seat.lap) return seat.lap;
  const t = tracks().find((e) => e.m === seat.chosen) || around(pos[0], pos[2])[0];
  return t ? { t, i: 0 } : null;
}
function coming() {
  const l = goal();
  return l && l.t.gates[l.i % l.t.gates.length];
}

// The lap ends without a finish: it is said, and no time stays where the clock was. say: why
function off(say) {
  seat.lap = null;
  if (seat.last) seat.last.old = true;
  if (say) big(say, 4000);
}
// a track that is far away is not loaded, and the lap goes on with the gates that it began with. It ends when the pilot has left them behind, or when
// they stand no longer where he comes to them
function holds(p) {
  const { t, i } = seat.lap,
    g = t.gates[i % t.gates.length];
  if (left(t.gates, i, p)) return S.gtLeft;
  if (Math.hypot(p[0] - g.x, p[2] - g.z) > 25) return '';
  const now = tracks().find((e) => e.m === t.m);
  return now && now.sig === t.sig ? '' : S.gtGone;
}

// the way from a point to the nearest of them, in degrees: it is what a pilot is told to look for first. Nothing where none is near
function toGate(x, z) {
  const t = around(x, z)[0];
  return t ? (Math.atan2(t.gates[0].x - x, z - t.gates[0].z) * 180) / Math.PI : undefined;
}

// the first window speaks of tracks: from high up the way to the nearest one is shown, as long as no gate is near. The list comes from that window
const FAR = 900;

function away() {
  if (st !== 'fly' || !(seat.risen || flat()) || !list) return null;
  let best = null,
    d = FAR;
  for (const t of list.tracks.filter(lets)) {
    const f = Math.hypot(t.x - pos[0], t.z - pos[2]);
    if (f < d) {
      d = f;
      best = t;
    }
  }
  return best;
}

// whoever goes past the gate that comes next hears where it was; and a gate counts only from one side
const PAST = 5; // metres beside the opening: further away nobody tried it
let miss = '',
  missAt = -1e9;

// does the pilot look the way the gate counts? Then he only backs away from it for another try
function backs(g) {
  const { x, y, z, w } = eye.quaternion,
    t = (g.turn * Math.PI) / 180;
  return (1 - 2 * (x * x + y * y)) * Math.cos(t) - 2 * (x * z + w * y) * Math.sin(t) > 0;
}

function look(a, b, now) {
  const g = next(),
    c = g && M.cross(g, a, b);
  if (!c) return;
  const h = g.size / 2 + 0.15,
    du = Math.abs(c.u) - h,
    dv = flat() ? -h : Math.abs(c.v) - h;
  miss = '';
  if (du > PAST || dv > PAST) return;
  if (c.back) miss = backs(g) ? '' : S.flMissBack;
  else if (du > 0 || dv > 0)
    miss = du > dv ? (c.u > 0 ? S.flMissRight : S.flMissLeft) : c.v > 0 ? S.flMissDown : S.flMissUp;
  missAt = now;
}
const missed = (now) => (now - missAt < 4000 ? miss : '');

// is the pilot on the side of the gate from which it does not count?
const wrong = (g) => {
  const t = (g.turn * Math.PI) / 180;
  return (pos[0] - g.x) * Math.sin(t) - (pos[2] - g.z) * Math.cos(t) > 0;
};

// the same rule as on the server: the start gate begins a lap at any time, the others count only in their order
function gates(a, b, ms, dt) {
  if (seat.lap && seat.lap.who !== who()) off();
  const why = seat.lap && holds(b);
  if (why) off(why);
  look(a, b, performance.now());
  const l = tracks();
  for (let n = 0, past = -1; n < 5; n++) {
    let k = 2,
      t = null,
      i = -1;
    const see = (e, j) => {
        const h = M.through(e.gates[j], a, b, 0.15, flat());
        if (h >= 0 && h > past && h < k) {
          k = h;
          t = e;
          i = j;
        }
      },
      own = seat.lap && l.find((e) => e.m === seat.lap.t.m);
    if (own && seat.lap.i < own.gates.length) see(own, seat.lap.i);
    for (const e of l) see(e, 0);
    if (!t) return;
    past = k;
    const at = ms + dt * k,
      all = t.gates.length;
    if (own === t && seat.lap && i === seat.lap.i) {
      seat.lap.i++;
      app.tune('e5 b5', 700, 'square', 0.05);
      if (t.line && seat.lap.i === all) {
        seat.last = { ms: at - seat.lap.t0 };
        big(S.say('flDone', { time: time(seat.last.ms) }), 3000);
        seat.lap = null;
      }
      continue;
    }
    if (own === t && seat.lap && seat.lap.i === all) {
      seat.last = { ms: at - seat.lap.t0 };
      big(S.say('flDone', { time: time(seat.last.ms) }), 3000);
      app.tune('c5 e5 g5 c6:2', 600, 'square', 0.06);
    } else app.tune('g5 g5', 500, 'square', 0.05);
    seat.lap = { t, i: 1, t0: at, who: who() };
    seat.silentLap = 0;
    seat.chosen = t.m;
  }
}

export { around, away, gates, goal, lets, missed, next, off, toGate, tracks, wrong };
