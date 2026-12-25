// Tracks around the pilot, and the lap: the same rule as on the server.
import { st } from './cockpit.js';
import { big } from './instruments.js';
import * as KART from './karting.js';
import { app, pos, seat, time } from './seat.js';
import * as M from './solid.js';
import { CH, target } from './state.js';
import { WORDS as S } from './words.js';

let near = [],
  nearAt = 0;

const tracks = () => {
  const now = performance.now();
  if (now > nearAt) {
    nearAt = now + 400;
    near = [...CH.values()]
      .flatMap((c) => (c.d ? c.d.moves : []))
      .filter((m) => m.track)
      .map((m) => ({ m: m.id, name: m.track.name, line: m.track.line, gates: m.track.gates, sig: m.track.sig }));
    if (Math.abs(target.x - KART.CX) < 90 && Math.abs(target.z - KART.CZ) < 90)
      near.push({ m: 'karting', ...KART.track() });
    if (seat.lap) {
      const t = near.find((e) => e.m === seat.lap.t.m);
      if (!t || t.sig !== seat.lap.t.sig) seat.lap = null;
    }
  }
  return near;
};

function next() {
  if (st !== 'fly') return null;
  if (seat.lap) return seat.lap.t.gates[seat.lap.i % seat.lap.t.gates.length];
  const l = tracks(),
    t =
      l.find((e) => e.m === seat.chosen) ||
      l
        .map((e) => [Math.hypot(e.gates[0].x - pos[0], e.gates[0].z - pos[2]), e])
        .filter((e) => e[0] < 45)
        .sort((a, b) => a[0] - b[0])
        .map((e) => e[1])[0];
  return t ? t.gates[0] : null;
}

// the same rule as on the server: the start gate begins a lap at any time, the others count only in their order
function gates(a, b, ms, dt) {
  const l = tracks();
  for (let n = 0, past = -1; n < 5; n++) {
    let k = 2,
      t = null,
      i = -1;
    const see = (e, j) => {
        const h = M.through(e.gates[j], a, b, 0.15);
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
    seat.lap = { t, i: 1, t0: at };
    seat.silentLap = 0;
    seat.chosen = t.m;
  }
}

export { gates, next, tracks };
