// The virtual drivers of a race. Where each of them is follows from the clock and the numbers of its start alone: every page and the judge get the same answer without a
// word between them. They begin calmly, get better with every lap, and end at the limit of a very good human, which none of them ever passes.
import { hash } from './ribbon.js';

// how good somebody is, counted against the pace of the road (1 = as fast as pace() of ribbon.js says).
// LIMIT: the best lap that this model gives to human hands, 0.2 s between seeing and doing. Measured, test/robots.js drives it again
// LEARN: how much of the way to the limit is still ahead after one more lap. BELOW: so much under what a person can do the first lap of the next race begins
// SPAN: a race against the clock or a climb has no laps, there so many seconds count as one
const LIMIT = 0.95,
  LEARN = 0.8,
  BELOW = 0.1,
  LEAST = 0.4,
  SPAN = 20;
const TAU = Math.PI * 2,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mix = (a, b, k) => a + (b - a) * k;

// the first lap of the best of them, for a person who is so good
const begin = (level) => +clamp(level - BELOW, LEAST, LIMIT - 0.03).toFixed(3);

// the bends of a road, at which second of the pace each of them is and to which side it goes: there a driver can make a mistake
const BENDS = new WeakMap();
function bends(K) {
  let l = BENDS.get(K);
  if (l) return l;
  BENDS.set(K, (l = []));
  const R = K.main,
    n = R.n,
    far = Math.ceil(14 / R.step);
  for (let i = 0; i < n; i++) {
    const k = Math.abs(R.k[i]);
    if (k < 1 / 45) continue;
    let top = true;
    for (let d = -far; d <= far && top; d++) {
      const j = R.closed ? (i + d + n) % n : i + d;
      if (d && j >= 0 && j < n) top = Math.abs(R.k[j]) < k || (Math.abs(R.k[j]) === k && d > 0);
    }
    if (top) l.push([K.pace.t[i], Math.sign(R.k[i])]);
  }
  return l;
}

// where the coins of a course lie along its road, in metres since the line
const COINS = new WeakMap();
function heaps(K) {
  let l = COINS.get(K);
  if (l) return l;
  const o = {};
  l = K.coins.map((q) => {
    K.main.find(q[0], q[1], q[2], -1, 0, o);
    return o.s - (K.s0 || 0);
  });
  COINS.set(K, l);
  return l;
}

// ERR: the seconds of the pace in which a mistake happens, before and after the middle of the bend. PART: which share of the time it costs is lost when
const ERR = [0.6, 1],
  PART = [0.12, 0.38, 0.38, 0.12];

class Driver {
  // level: the first lap of the best one. seed, no: who it is
  constructor(K, level, seed, no) {
    this.K = K;
    this.h = (q) => hash(seed + no * 101, q);
    this.back = K.slots[no].back;
    // everybody has a talent of their own: there is always somebody to catch and somebody to run from
    const last = ((no * 5 + seed) % 8) / 7;
    this.level = level * (1 - 0.14 * last);
    this.limit = LIMIT * (1 - 0.06 * last);
    this.span = K.line || K.timed ? SPAN : K.pace.lap;
    // from its place on the grid to the line
    this.run = Math.sqrt((2 * this.back) / 9);
    // its own clock: after T seconds it is as far as the pace is after P. Between two of these points it is even; more of them are made when somebody asks for a later time
    this.T = [0];
    this.P = [0];
    this.errs = [];
    this.lap = 0;
    this.got = [];
  }
  // how good it is in its lap number k, counted from zero
  skill(k) {
    let g = this.limit - this.level;
    for (let i = 0; i < k; i++) g *= LEARN;
    return Math.min(this.limit, this.limit - g);
  }
  put(dT, dP) {
    const n = this.T.length - 1;
    if (dP <= 0) return;
    this.T.push(this.T[n] + dT);
    this.P.push(this.P[n] + dP);
  }
  // one more lap: how fast, and where it goes wrong. Who is new at it goes wide in every third bend, who is at the limit hardly ever
  learn() {
    const K = this.K,
      k = this.lap++,
      now = this.skill(k) * (1 - 0.02 * this.h(500 + k)),
      raw = clamp((1 - now / this.limit) * 2, 0, 1),
      from = k ? this.run + k * this.span : 0,
      to = this.run + (k + 1) * this.span,
      t0 = (K.pace.t0 || 0) - this.run,
      round = K.main.closed ? K.pace.lap : 1e12;
    for (let q = Math.max(0, Math.floor((from + t0) / round)); q * round < to + t0; q++) {
      bends(K).forEach(([t, side], i) => {
        const mid = q * round + t - t0,
          id = 1000 + q * 97 + i;
        if (mid - ERR[0] < from || mid + ERR[1] > to || mid < 3 || this.h(id) > 0.02 + 0.3 * raw) return;
        const here = this.P[this.P.length - 1],
          a = mid - ERR[0];
        if (a < here) return;
        const lost = (0.25 + 0.6 * this.h(id + 5e5)) * (0.3 + 0.7 * raw),
          w = (ERR[0] + ERR[1]) / PART.length;
        this.put((a - here) / now, a - here);
        for (const p of PART) this.put(w / now + lost * p, w);
        this.errs.push([a, a + ERR[0] + ERR[1], side]);
      });
      if (round > 1e11) break;
    }
    const here = this.P[this.P.length - 1];
    this.put((to - here) / now, to - here);
  }
  // so many seconds of the pace it has behind it after T seconds of driving
  gone(T) {
    while (this.T[this.T.length - 1] < T) this.learn();
    let a = 0,
      b = this.T.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.T[m] <= T) a = m;
      else b = m;
    }
    return mix(this.P[a], this.P[b], b === a ? 0 : (T - this.T[a]) / (this.T[b] - this.T[a]));
  }
  // t seconds after the start: o.s metres since the line, o.lat how far to the right, o.v how fast, o.err how deep in a mistake (0 to 1, with the side of the bend)
  at(t, o) {
    const { K, h, back, run } = this,
      R = K.main,
      P = K.pace,
      T0 = Math.max(0, t - 0.1 - h(2) * 0.25),
      T = this.gone(T0 ? T0 - (0.35 + h(1) * 0.35) * (1 - Math.exp(-T0 / 1.1)) : 0),
      // it starts behind the line and with no speed: the first metres are its own, then it follows the pace
      s0 = P.s0 || 0,
      first = Math.min(back, 4.5 * T * T),
      t2 = Math.max(0, T - run) + (P.t0 || 0),
      laps = R.closed ? Math.floor(t2 / P.lap) : 0,
      rest = Math.min(P.t[R.n], t2 - laps * P.lap);
    let a = 0,
      b = R.n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (P.t[m] <= rest) a = m;
      else b = m;
    }
    const dt = Math.max(1e-6, P.t[a + 1] - P.t[a]),
      s = first < back ? first - back : laps * R.len + (a + (rest - P.t[a]) / dt) * R.step - s0,
      i = Math.floor(((((s + s0) / R.step) % R.n) + R.n) % R.n),
      e = this.errs.find((q) => q[0] <= T && T <= q[1]),
      deep = e ? Math.sin(((T - e[0]) / (e[1] - e[0])) * Math.PI) : 0,
      own = (h(5) * 2 - 1) * 0.525,
      sway = Math.sin(s * 0.021 + h(6) * TAU) * 0.3,
      lean = clamp(R.k[i] * 14, -0.8, 0.8) * 0.6;
    o.s = s;
    // a mistake carries it to the outer side of the bend
    o.lat = mix(clamp(own + sway + lean, -1, 1), e ? -e[2] : 0, deep) * (R.hw[i] - 1.3);
    o.v =
      !R.closed && rest >= P.t[R.n]
        ? 0
        : (R.step / dt) * this.skill(Math.max(0, Math.floor((T - run) / this.span))) * (1 - deep * 0.3);
    o.err = e ? deep * e[2] : 0;
    return o;
  }
  // when it has come this far (metres since the line), in seconds since the start
  arrives(far) {
    const o = {};
    let a = 0,
      b = 60;
    while (b < 2e4 && this.at(b, o).s < far) b *= 2;
    for (let q = 0; q < 44; q++) {
      const m = (a + b) / 2;
      if (this.at(m, o).s < far) a = m;
      else b = m;
    }
    return b;
  }
  // how many coins it has collected on its way so far. again: after how many rounds the same coin is there once more for the same driver
  coins(t) {
    const L = this.K.goal || this.K.main.len,
      l = heaps(this.K),
      again = this.K.line ? 1e9 : Math.ceil((40 * LIMIT) / this.K.pace.lap),
      far = this.at(t, {}).s,
      lap = Math.max(0, Math.floor(far / L)),
      took = (q, s) => {
        if (q % again) return 0;
        const sure = 0.2 + 0.6 * (this.skill(q) / LIMIT) ** 2;
        return l.reduce((n, m, i) => n + (m >= 0 && m <= s && this.h(7e6 + q * 211 + i) < sure ? 1 : 0), 0);
      };
    let n = 0;
    for (let q = 0; q < lap; q++) n += this.got[q] ?? (this.got[q] = took(q, L));
    return n + took(lap, far - lap * L);
  }
}

// the driver that stands on place no of a start h, { seed, level }: made once
const CREWS = new WeakMap();
function driver(K, h, no) {
  let l = CREWS.get(K);
  if (!l) CREWS.set(K, (l = new Map()));
  const k = `${h.seed}:${h.level}:${no}`;
  let d = l.get(k);
  if (!d) {
    l.set(k, (d = new Driver(K, h.level, h.seed, no)));
    if (l.size > 64) l.delete(l.keys().next().value);
  }
  return d;
}

export { begin, driver, Driver, LIMIT, LEARN, BELOW, SPAN };
