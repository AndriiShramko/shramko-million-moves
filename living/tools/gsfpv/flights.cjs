// The flights by which the game is held to the simulator: the same sticks at the same moments, once as the simulator flies them and once as the
// game does. build.mjs flies them with the source of the simulator and keeps where they end (living/server/test/flights.json); the checks
// (living/server/test/radio.js) fly them with everything that stands around the model in the game.
'use strict';
const SECONDS = 12,
  START = 5000, // the clock of the page when the drone is put into the air
  HIGH = 500,
  PUT = { soc: 1, platform: true, keepArmed: true };

// a sum that is the same everywhere: how far something is beside its beat, 0 to 1
const odd = (i) => ((i * 7919) % 97) / 97;

// up, a full roll, a flip, a turn with yaw, a long dash, the throttle cut, caught again
function sticks(t, mode) {
  const c = [0, 0, -1, 0, 1, { acro: -1, horizon: 0, angle: 1 }[mode], 0, 0];
  if (t < 0.2) c[4] = -1;
  if (t < 0.5) return c;
  c[2] = 0.1;
  if (t < 2) c[2] = 0.6;
  else if (t < 3) c[0] = 0.7;
  else if (t < 3.6) c[1] = -0.8;
  else if (t < 5) c[2] = 0.3;
  else if (t < 6.5) Object.assign(c, { 0: 0.25, 2: 0.2, 3: 0.4 });
  else if (t < 6.9) c[1] = 0.35;
  else if (t < 10) c[2] = 0.7;
  else if (t < 11) c[2] = -1;
  else c[2] = 0.2;
  return c;
}

// the words of a radio, one every four milliseconds or so, and the pictures of a page: sixty a second, never quite even, and now and then a slow one
function* moments(mode) {
  let next = 0,
    n = 0;
  const words = [];
  for (let i = 0; i * 4 < SECONDS * 1000; i++) words.push(i * 4 + 3 * odd(i));
  for (let t = 0; t < SECONDS * 1000; n++) {
    const gap = n % 90 === 60 ? 190 : 13 + 7 * odd(n);
    t += gap;
    const said = [];
    while (next < words.length && words[next] <= t) {
      said.push({ t: START + words[next], ch: Float32Array.from(sticks(words[next] / 1000, mode)) });
      next++;
    }
    yield { now: START + t, dt: gap / 1000, said };
  }
}

// one flight as the simulator flies it. C: its parts; preset: the sheet of a drone; world: what one can hit. see(sim, picture) after every picture
function fly(C, preset, mode, world, see) {
  const sim = new C.Sim(C.compileParams(preset, { vCrashGround: 7 }), world),
    run = new C.Runner(sim, null),
    clock = new C.SimClock();
  sim.respawn(0, HIGH, 0, 0, PUT);
  clock.restart(START - sim.tick);
  let top = 0;
  for (const m of moments(mode)) {
    for (const w of m.said) clock.push(w.ch, w.t);
    clock.advance(run, m.now);
    top = Math.max(top, Math.hypot(sim.s[3], sim.s[4], sim.s[5]));
    if (see) see(sim, m);
  }
  return { top, end: [...sim.s.slice(0, 13), sim.s[C.S.soc]] };
}

// nothing to hit anywhere
const air = { sweep: () => -1, pushOut: () => false };

module.exports = { fly, moments, sticks, air, START, HIGH, MODES: ['acro', 'horizon', 'angle'] };
