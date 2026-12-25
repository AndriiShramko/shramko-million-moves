// The own car on its way: the model step by step, the finish line, falling off and coming back, the coins.
import { u } from './race-hands.js';
import { big, counts, how, tip } from './race-hud.js';
import { clock } from './race-net.js';
import { best, K, keepBest, L, pl, R, world } from './race-places.js';
import { app, clamp, kept, race, time, toast, turnOf } from './race-state.js';
import { end } from './race-windows.js';
import * as W from './ribbon.js';
import * as M from './solid.js';
import { WORDS as S } from './words.js';

const STEP = W.STEP;
let mends = 0;
const note = (p, now) => {
  let e = race.log[race.log.length - 1];
  if (p[0] && e && !e.shut && e.u[0] && e.u[0] < 100 && p.every((v, i) => !i || v === e.u[i])) e.u[0] += p[0];
  else race.log.push((e = { u: p, shut: !p[0] }));
  e.t = now + (race.off || 0) - race.heat.start - Math.max(0, race.acc) * 1000;
  e.at = W.spot(race.c);
};

// the server has got the car somewhere else (another browser counts a little differently): its car it is, and what was pressed since then once more
function mend(a, now) {
  mends++;
  race.sim = W.unpack(K, race.slot, a);
  for (const e of race.log) {
    if (!e.u[0]) {
      if (e.u[1]) race.sim.c.boost = 0.8;
      else W.back(K, race.sim);
    } else for (let i = 0, k = W.keys(e.u.slice(1)); i < e.u[0]; i++) W.step(K, race.sim, k, pl.V, pl.deep);
    e.at = W.spot(race.sim.c);
  }
  race.c = race.sim.c;
  race.g = race.sim.g;
  race.prev = W.spot(race.c);
  const n = Math.floor(race.g.top / L);
  if (race.st === 'race' && n > race.lapNo) line(now, n);
}

function reset() {
  if (!race.on || race.st !== 'race' || !race.c) return;
  W.back(K, race.sim);
  settle();
  note([0], performance.now());
}

// the car stands somewhere else all at once
function settle() {
  race.c = race.sim.c;
  race.prev = W.spot(race.c);
  race.camYaw = race.c.yaw;
  race.camY = null;
  race.held = 0;
  race.wrongT = 0;
  app.tune('g4 c5', 700, 'triangle', 0.06);
}
// after the finish the car rolls out by itself, each to a place of its own
const roll = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0 };

function coast() {
  const o = {};
  (race.c.on || R).at(race.c.s + 7, race.slot % 2 ? 2.2 : -2.2, o);
  const stop = K.line ? L + 1 : pl.limit ? 0 : L * race.laps + Math.min(52, L * 0.4) - race.slot * 5;
  roll.steer = clamp(turnOf(Math.atan2(o.x - race.c.x, -(o.z - race.c.z)), race.c.yaw) * 2.2, -1, 1);
  const v = W.speed(race.c);
  roll.gas = v < 7 && race.g.top < stop - 6 ? 0.5 : 0;
  roll.brake = v > 9 || race.g.top > stop ? (v > 0.8 ? 0.35 : 0) : 0;
  return roll;
}

function drive(now, dt) {
  if (race.st === 'grid') {
    u.steer = 0;
    if (clock() < race.heat.start) return;
    race.st = 'race';
    race.lapAt = now;
    race.run = { t0: now, at: 0, p: [] };
    big(S.raGo, 900);
    app.tune('c6:3', 260, 'square', 0.07);
    if (race.gasAt && now - race.gasAt < 420) {
      race.c.boost = 0.8;
      note([0, 1], now);
      tip(S.raGood, 1600);
    }
  }
  if (pl.limit && race.st === 'race' && clock() >= race.heat.start + pl.limit) {
    race.st = 'end';
    race.finAt = now;
    app.tune('c5 e5 g5 c6:3', 600, 'square', 0.07);
    big(S.raTime, 1800);
    end();
  }
  race.prev = W.spot(race.c);
  if (race.st !== 'race' && now - race.finAt > 20000) return;
  const was = race.g.top,
    w = W.press(race.st === 'race' ? u : coast(), pl.V),
    k = W.keys(w);
  race.acc += Math.min(dt, 0.1);
  let n1 = 0,
    fell = false;
  for (; race.acc >= STEP; race.acc -= STEP) {
    n1++;
    if (W.step(K, race.sim, k, pl.V, pl.deep)) {
      fell = true;
      race.c = race.sim.c;
      continue;
    }
    if (race.c.hit > 5 && now > race.said) {
      race.said = now + 220;
      app.tune('c2', 900, 'square', Math.min(0.12, race.c.hit * 0.012));
      race.shake = Math.min(1, race.c.hit * 0.06);
    }
    if (race.c.land > 5) {
      race.shake = Math.min(1, race.c.land * 0.07);
      app.tune('e2', 900, 'triangle', 0.1);
    }
  }
  if (n1) note([n1, ...w], now);
  const n = Math.floor(race.g.top / L),
    q = W.passed(K, race.g.top).n;
  if (race.g.top >= 0 && q !== race.gate) race.gate = q;
  if (race.g.top >= 0 && (was < 0 || n > Math.floor(was / L))) line(now, n);
  if (race.run && race.st === 'race' && now - race.run.at >= 100) {
    race.run.at = now;
    race.run.p.push([
      Math.round(now - race.run.t0),
      Math.round(race.c.x * 20),
      Math.round((race.c.y + race.c.up) * 20),
      Math.round(race.c.z * 20),
      Math.round(race.c.yaw * 100),
    ]);
    if (race.run.p.length > 2400) race.run = null;
  }
  if (fell) {
    if (race.st === 'race') tip(S.raFell, 1800);
    settle();
  }
  coins1(now);
  const way = race.c.vx * race.c.tx + race.c.vz * race.c.tz;
  race.wrongT = race.st === 'race' && way < -3 && !race.c.air ? race.wrongT + dt : 0;
  if (race.wrongT > 1.2) tip(race.by === 'touch' ? S.raWrongT : S.raWrong, 1200);
  race.stuck = race.st === 'race' && u.gas > 0.4 && !race.c.air && W.speed(race.c) < 2 ? race.stuck + dt : 0;
  if (race.stuck > 1.4) tip(race.by === 'touch' ? S.raStuckT : S.raStuck, 1200);
  race.idle = race.st === 'race' && W.speed(race.c) < 1 && u.gas < 0.1 ? race.idle + dt : 0;
  if (race.idle > 5) {
    race.idle = 0;
    tip(how(), 6000);
  }
}

// the line: one lap is over, the next begins
function line(now, n) {
  if (race.st !== 'race') return;
  if (n > 0) {
    race.times.push(now - race.lapAt);
    const ms = race.times[race.times.length - 1];
    big(time(ms), 1800);
    app.tune(n >= race.laps ? 'c5 e5 g5 c6:3' : 'g5 c6', 600, 'square', 0.07);
    if (race.run) race.run.ms = ms;
    done = race.run;
    race.lapAt = now;
    race.run = n < race.laps ? { t0: now, at: 0, p: [] } : null;
  }
  race.lapNo = n;
  if (n >= race.laps) {
    race.st = 'end';
    race.finAt = now;
    end();
  }
}
let done = null;

/* the place in the table of all, for the window at the end */
function judged(d) {
  const [n, ms, , rank] = d;
  if (ms) race.times[n - 1] = ms;
  else if (n) toast(S.raVoid, 2600);
  if (rank) race.ranked = rank;
  if (ms && done && (!best.ms || ms < best.ms)) {
    const first = !best.ms;
    best.ms = ms;
    best.p = done.p;
    keepBest();
    if (!first) tip(S.say('raBest', { time: time(ms) }), 4000);
  }
  if (race.st === 'end') end();
  else if (rank) tip(S.say('raRank', { n: rank }), 3000);
}

function coins1(now) {
  if (race.st !== 'race') return;
  const a = race.prev,
    b = W.spot(race.c);
  if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.01) return;
  for (let i = 0; i < K.coins.length; i++) {
    const q = K.coins[i];
    if (
      Math.abs(q[0] - b[0]) > 5 ||
      Math.abs(q[2] - b[2]) > 5 ||
      (pl.gone.get(i) || 0) > now ||
      M.passed(a, b, q) > 1.65
    )
      continue;
    pl.gone.set(i, now + 40000);
    race.grabbed++;
    if (!race.full) {
      race.sum[q[3]]++;
      counts();
      if (!kept('mmRaceCoin')) {
        kept('mmRaceCoin', '1');
        tip(S.raCoin, 6000);
      }
    }
    app.burst(...world(q), q[3] ? ['#ffffff', '#e3e9f0'] : ['#ffd23f', '#e39a4f'], 7, 2, 2, 12, 0);
    app.tune(q[3] ? 'e6 b6' : 'b5 e6', 900, 'square', 0.045);
  }
}

export { drive, judged, mend, mends, reset };
