// All laws by which vehicles move. A new one is a file of its own with the same few words and a line here (docs/vehicles.md, "Another law"):
//   PART   the names of the numbers that travel between the page and the judge
//   stand(V, { x, y, z, yaw, v })   it stands or rolls there: gives its state c
//   step(c, u, dt, V, A)   one step. u: gas, brake 0..1, steer, lift, side -1..1, slide, hold. A: what is around it (track.js, land.js): floor, sea, walls, lead, pull, air
// Afterwards c has x, y, z, yaw, q0..q3, vx, vy, vz, hit and land (how hard it hit or came down), slide and revs 0..1, air (seconds without ground), boost (seconds of more power)
import * as afloat from './afloat.js';
import * as glide from './glide.js';
import { GROUNDS } from './grounds.js';
import * as wheels from './wheels.js';

const LAWS = { wheels, hull: afloat, glide },
  law = (V) => LAWS[V.law],
  DT = 1 / 120;

// A place without end and without walls, to try a vehicle out
const open = (ground, pull, air) => ({
  ground,
  pull,
  air,
  floor(x, y, z, o) {
    o.y = o.nx = o.nz = 0;
    o.ny = 1;
    o.g = ground;
    return true;
  },
  sea(x, z, t, o) {
    o.y = o.v = 0;
    return true;
  },
  walls() {},
  lead: () => 0,
});
const quick = (c) => Math.sqrt(c.vx * c.vx + c.vz * c.vz);

// How fast such a vehicle can be is written down nowhere: it is tried out, by the same steps that a driver gets. So whatever an AI changes in its numbers, robots, coins and
// the time of a round know it. Gives { top, acc: by whole metres a second, brake, grip: sideways in a long bend, tight: the smallest circle it can turn in }
const TRIED = new WeakMap();
function trial(V, { ground = GROUNDS.asphalt, pull = 9.81, air = 1 } = {}) {
  const key = `${ground.name} ${pull} ${air}`,
    known = TRIED.get(V) || {};
  if (known[key]) return known[key];
  const L = law(V),
    A = open(ground, pull, air),
    u = { gas: 1, brake: 0, steer: 0, slide: 0, lift: 0, side: 0 },
    acc = [];
  if (V.law === 'hull') A.floor = () => false;
  // full gas from a stand
  let c = L.stand(V, { x: 0, y: 0, z: 0 }),
    t = 0,
    last = 0,
    v = 0;
  for (; t < 24; t += DT) {
    L.step(c, u, DT, V, A);
    v = quick(c);
    while (acc.length < v) {
      acc.push(1 / Math.max(DT, t - last));
      last = t;
    }
    if (t - last > 3) break;
  }
  const top = Math.max(2, v);
  // full brakes
  const start = top * 0.75;
  c = L.stand(V, { x: 0, y: 0, z: 0, v: start });
  Object.assign(u, { gas: 0, brake: 1 });
  for (t = 0; t < 12 && quick(c) > start * 0.4; t += DT) L.step(c, u, DT, V, A);
  const brake = (start - quick(c)) / Math.max(t, DT);
  // as far round as it goes, at a middle and at a high speed
  let grip = 1e9,
    tight = 1e9;
  for (const [k, T] of [
    [0.15, 3],
    [0.45, 2.4],
    [0.7, 2.4],
  ]) {
    const w = Math.max(2, top * k);
    c = L.stand(V, { x: 0, y: 0, z: 0, v: w });
    let turned = 0,
      gone = 0,
      n = 0;
    for (t = 0; t < T; t += DT) {
      const a = Math.atan2(c.vx, -c.vz);
      Object.assign(u, {
        gas: Math.min(1, Math.max(0, (w - quick(c)) * 0.8 + 0.15)),
        brake: 0,
        steer: Math.min(1, t * 3),
      });
      L.step(c, u, DT, V, A);
      if (t < T * 0.5) continue;
      const d = Math.atan2(c.vx, -c.vz) - a;
      turned += Math.atan2(Math.sin(d), Math.cos(d));
      gone += quick(c) * DT;
      n++;
    }
    const s = gone / (n * DT),
      rate = Math.max(1e-3, turned / (n * DT));
    if (k < 0.2) tight = s / rate;
    else grip = Math.min(grip, s * rate);
  }
  known[key] = { top, acc, brake, grip, tight };
  TRIED.set(V, known);
  return known[key];
}

export { law, LAWS, trial };
