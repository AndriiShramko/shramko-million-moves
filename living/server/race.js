// People who race cars. The model of the car runs on the page of the driver (../client/ribbon.js); the page says about ten times a second where the car was
// and hears where the others are. Places, laps, times and coins are judged here, from the way the car really went. Virtual drivers cost nothing: where they
// are follows from the clock alone, so every page and this server get the same answer. Racing changes nothing in anybody's world.
'use strict';
const crypto = require('crypto'), M = require('../client/solid.js'), W = require('../client/ribbon.js'), KART = require('../client/karting.js'), { clamp } = require('./laws.js');
const FIELD = 6, LAPS = 2, LEAD = 6000, JOIN = 2500, GONE = 7000, MOST = 40, GRAB = 1.9, TOP = 10, AGAIN = 40000, FASTEST = 38, SLACK = .92, LEVEL = .62, REACH = 260, IDLE = 20000;
const f2 = (v) => +(+v).toFixed(2), sigOf = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 20);
// in which order people get the places on the grid: not the very first ones, so that there is somebody to overtake
const PLACES = [3, 2, 4, 5, 1, 0, 6, 7];

class Race {
  // fly: the drones over the world: one purse, one ceiling of a day and one list of who shut out whom
  constructor({ world, db, now, limit, fly }) { this.world = world; this.db = db; this.now = now || (() => Date.now()); this.limit = limit || (() => true); this.fly = fly; this.drivers = new Map(); this.byId = new Map(); this.heats = new Map(); this.laps = new Map(); this.cs = new Map(); this.seq = 0; this.hseq = 0; this.guests = 0; }
  load() { if (this.db) for (const k of this.db.keys('r:')) { const v = this.db.get(k); if (v && Array.isArray(v.top)) this.laps.set(k.slice(2), v); } }
  // a track with everything that is worked out from it once
  course(id) {
    let c = this.cs.get(id); if (c) return c; if (id !== 'karting') return null; const K = KART.road(); c = { id, K, C: W.CAR, name: 'Crater Ring', laps: LAPS, sig: sigOf('crater-ring-1'), x: KART.CX, z: KART.CZ, r: KART.EDGE };
    // how much time the branch can save at the very most
    const B = W.pace(K.cut, W.CAR, { use: 1, grip: W.CAR.slide, top: W.CAR.top * 1.19 }), t = (s) => this.ideal(c, s); c.save = Math.max(0, t(K.cut.to) - t(K.cut.from) - B.lap); this.cs.set(id, c); return c;
  }
  // the time that the best car thinkable needs from the line to a place, over all laps
  ideal(c, far) { const P = c.K.best, R = c.K.main, n = Math.floor(far / R.len), f = (far - n * R.len) / R.step, i = Math.min(R.n - 1, Math.floor(f)); return n * P.lap + P.t[i] + (P.t[i + 1] - P.t[i]) * (f - i); }

  // ---------- heats: a start every short while ----------
  heat(c, D) {
    const t = this.now(); let h = null; for (const e of this.heats.values()) if (e.c === c && e.start - t > JOIN && e.who.size < c.K.slots.length) { h = e; break; }
    if (!h) { h = { id: ++this.hseq, c, start: t + LEAD, seed: crypto.randomBytes(3).readUIntBE(0, 3), level: 0, who: new Map(), done: new Map() }; this.heats.set(h.id, h); }
    const slot = PLACES.find((s) => s < c.K.slots.length && ![...h.who.values()].includes(s)); h.who.set(D.id, slot); D.heat = h; D.slot = slot; const l = [...h.who.keys()].map((id) => this.byId.get(id)).filter(Boolean).map((d) => d.level); h.level = +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(3); this.place(D); return h;
  }
  // the car stands on the grid again
  place(D) { const s = D.heat.c.K.slots[D.slot], o = D.heat.c.K.main.at(-s.back, s.lat, {}); D.at = [f2(o.x), f2(o.y), f2(o.z)]; D.yaw = f2(o.yaw); D.v = [0, 0, 0]; D.last = { ms: null, at: D.at.slice() }; D.stay = D.at.slice(); D.moved = 0; D.g = { far: -s.back, top: -s.back }; D.hint = -1; D.lap = 0; D.t0 = null; D.o0 = null; D.void = false; D.mark = null; D.fin = 0; D.cut = false; D.has = new Map(); D.times = []; }
  robots(h) { const n = h.c.K.slots.length, taken = new Set(h.who.values()), o = []; for (let s = 0; s < n && o.length + taken.size < FIELD; s++) if (!taken.has(s)) o.push(s); return o; }
  leave(D) { const h = D.heat; if (!h) return; h.who.delete(D.id); D.heat = null; if (!h.who.size) this.heats.delete(h.id); }
  tell(h) { return [h.id, h.start, h.seed, h.level, h.c.laps, this.robots(h), h.c.id]; }

  // ---------- drivers ----------
  go(me, o = {}) {
    this.sweep(); if (this.drivers.size >= 1000) return { error: 'full' }; const c = this.course(typeof o.c === 'string' ? o.c : 'karting'); if (!c) return { error: 'nothing' }; const who = me && !me.guest ? me.id : '', t = this.now();
    const D = { key: crypto.randomBytes(12).toString('hex'), id: ++this.seq, who, pid: me ? me.id : '', name: who ? me.name : '', no: who ? 0 : ++this.guests, color: me && me.color ? me.color : '#ffd23f', seen: t, credit: 1500, offs: [], sum: [0, 0, 0], got: 0, best: 0, level: LEVEL, heat: null };
    if (who) D.sum = this.fly.purse(who); const T = this.laps.get(c.sig), own = T && who && T.top.find((e) => e[0] === who); this.know(c, D, own ? own[2] : Number.isFinite(o.b) ? clamp(o.b, FASTEST * 1000, 300000) : 0); this.drivers.set(D.key, D); this.byId.set(D.id, D); const h = this.heat(c, D);
    return { k: D.key, id: D.id, name: D.name, no: D.no, color: D.color, sum: D.sum, t, heat: this.tell(h), slot: D.slot, top: this.table(c) };
  }
  // how good somebody is, from the best lap: the virtual drivers of their heat are about as good
  know(c, D, ms) { if (ms) D.level = +clamp(c.K.pace.lap * 1000 / ms, .35, 1.02).toFixed(3); }
  bye(key) { const D = this.drivers.get(key); if (D) { this.leave(D); this.drivers.delete(key); this.byId.delete(D.id); } return { ok: true }; }
  sweep() { const t = this.now(); for (const D of this.drivers.values()) if (t - D.seen > GONE) this.bye(D.key); }
  face(D) { return [D.id, D.name, D.no, D.color]; }
  // a car that somebody has left standing is shown to nobody after a while, so the line of the start stays free
  left(D, t) { return t - Math.max(D.moved, D.heat.start) > IDLE; }
  row(D) { return [...this.face(D), ...D.at, D.yaw, ...D.v, D.heat ? D.heat.id : 0]; }
  // for everybody who looks at the place or flies over it: the heats and the cars. null: there is nothing to see here
  shown(x, z, r, me) {
    const o = { t: this.now(), h: [], d: [] }, c = this.course('karting'); if (Math.abs(x - c.x) > r + c.r || Math.abs(z - c.z) > r + c.r) return null; for (const h of this.heats.values()) if (h.c === c) o.h.push(this.tell(h));
    for (const D of this.drivers.values()) { if (!D.heat || D.heat.c !== c || o.t - D.seen > 3000 || this.left(D, o.t) || (me && this.fly.apart(D, me))) continue; o.d.push(this.row(D)); if (o.d.length >= MOST) break; } return o;
  }
  table(c) { const T = this.laps.get(c.sig); return T ? T.top.map((e) => [e[1], e[2]]) : []; }

  // one message of a page: b.p are the points [ms of the page, x, y, z, 1 when the car was put back on the road]
  tick(b) {
    const D = this.drivers.get(b.k), t = this.now(); if (!D) return { error: 'gone' }; D.credit = Math.min(4000, D.credit + (t - D.seen) * 1.1); D.seen = t; if ((this.swept || 0) < t - 2000) { this.swept = t; this.sweep(); }
    const pts = Array.isArray(b.p) ? b.p.slice(0, 60).filter((e) => Array.isArray(e) && e.length >= 4 && e.slice(0, 4).every((n) => Number.isFinite(n))) : []; if (Number.isFinite(b.y)) D.yaw = f2(b.y % 6.2832); if (Array.isArray(b.v) && b.v.length === 3 && b.v.every((n) => Number.isFinite(n))) D.v = b.v.map((n) => f2(clamp(n, -60, 60)));
    if (b.next && this.limit('racenext', D.id, 20, 120)) { this.leave(D); this.heat(this.course('karting'), D); return this.say(D, [], t); }
    // the clock of the page against ours: the smallest difference of the last seconds is the way there without waiting. It grows when the clock of the page goes slow
    if (pts.length) { D.offs.push([t, t - pts[pts.length - 1][0]]); while (D.offs.length > 1 && t - D.offs[0][0] > 4000) D.offs.shift(); } const got = [], was = D.fin; D.done = null; for (const e of pts) this.point(D, e, t, got); if (D.o0 && t < D.o0.till) D.o0.v = Math.min(D.o0.v, this.off(D)); const r = this.say(D, got, t); if (D.fin && !was) r.fin = 1; return r;
  }
  off(D) { let m = Infinity; for (const e of D.offs) m = Math.min(m, e[1]); return m; }
  say(D, got, t) {
    const h = D.heat, r = { t, heat: this.tell(h), slot: D.slot, sum: D.sum, got, far: f2(D.g.top), o: [] }; for (const E of this.drivers.values()) if (E !== D && E.heat && t - E.seen < 3000 && !this.left(E, t) && !this.fly.apart(D, E)) { r.o.push([...this.row(E), t - E.seen]); if (r.o.length >= MOST) break; }
    if (this.fly.byId.size) { const l = this.fly.shown({ x: D.at[0], z: D.at[2], r: 200 }, D); if (l.length) r.fly = l; } const hs = [...this.heats.values()].filter((e) => e !== h && e.c === h.c).map((e) => this.tell(e)); if (hs.length) r.h = hs; if (D.done) r.done = D.done; if (D.full) r.full = 1; if (D.fin) r.res = this.results(h); return r;
  }
  point(D, e, t, got) {
    const h = D.heat, c = h.c, K = c.K, L = K.main.len, a = D.last, ms = e[0], b = [clamp(e[1], c.x - c.r - 20, c.x + c.r + 20), clamp(e[2], -40, 60), clamp(e[3], c.z - c.r - 20, c.z + c.r + 20)], at = ms + this.off(D);
    // before the start everybody stands on the grid
    if (at < h.start - 120) { D.last = { ms, at: D.last.at }; return; } if (a.ms === null) { D.last = { ms, at: a.at }; return; } const dt = ms - a.ms; if (!(dt > 0)) return; const far = Math.hypot(b[0] - a.at[0], b[1] - a.at[1], b[2] - a.at[2]);
    if (dt > D.credit && far > 2) { D.void = true; D.last = { ms, at: b }; D.mark = null; return; } D.credit = Math.max(0, D.credit - dt);
    // put back on the road: only at the last gate that was passed
    if (e[4]) { const g = W.passed(K, D.g.top), o = K.main.at(g.far - Math.floor(g.far / L) * L, 0, {}); if (D.g.top < 0) { const s = K.slots[D.slot]; K.main.at(-s.back, s.lat, o); g.far = -s.back; } if (Math.hypot(b[0] - o.x, b[2] - o.z) > 7 || Math.abs(b[1] - o.y) > 4) { D.void = true; } else { D.g.far = g.far; D.g.way = 0; D.hint = -1; } D.last = { ms, at: b }; D.at = b.map(f2); return; }
    if (far > FASTEST * dt / 1000 + 1.5) { D.void = true; D.last = { ms, at: b }; D.at = b.map(f2); D.mark = null; return; }
    if (Math.hypot(b[0] - D.stay[0], b[1] - D.stay[1], b[2] - D.stay[2]) > 1) { D.stay = b; D.moved = t; } D.at = b.map(f2); D.last = { ms, at: b }; W.gone(D.g, far); const on = this.under(K, D, b); if (!on) return; const from = D.g.top; if (!W.follow(K, D.g, on.R, on.s)) return; if (on.R !== K.main) D.cut = true;
    // coins on the way of this step, only while the way itself is believed
    if (!D.void && !D.fin) for (let i = 0; i < K.coins.length; i++) { const q = K.coins[i]; if (Math.abs(q[0] - b[0]) > 6 || Math.abs(q[2] - b[2]) > 6 || (D.has.get(i) || 0) > t || M.passed(a.at, b, q) > GRAB) continue; D.has.set(i, t + AGAIN); if (this.fly.gain(D, q[3])) { D.got++; got.push([i, q[3]]); } else { D.full = true; got.push([i, -1]); } }
    // every gate: was it possible to be here so soon? The line of the start is one of them
    for (let n = W.passed(K, from).n + (from < 0 ? 0 : 1), last = W.passed(K, D.g.top).n; D.g.top >= 0 && n <= last; n++) {
      const lap = Math.floor(n / K.gates.length), place = lap * L + K.gates[n % K.gates.length], k = D.g.top > from ? clamp((place - from) / (D.g.top - from), 0, 1) : 1, tm = a.ms + dt * k; if (D.mark && D.mark.n === n - 1) { const need = (this.ideal(c, place) - this.ideal(c, D.mark.place)) * SLACK - (D.cut ? c.save : 0) - .2; if ((tm - D.mark.ms) / 1000 < need) D.void = true; } D.mark = { n, place, ms: tm }; if (n % K.gates.length !== 0) continue; if (lap > 0) this.lap(D, c, tm, lap, t); D.t0 = tm; D.o0 = { v: this.off(D), till: t + 3000 }; D.void = false; D.cut = false; }
  }
  // which road is under the car: the one of the last point first
  under(K, D, b) { const ok = (R, q) => q.i >= 0 && !q.end && Math.abs(q.lat) < q.hw + 1.2 && b[1] > q.y - 1.6 && b[1] < q.y + 7; let best = null; for (const R of K.ways) { let q = {}; if (R === D.R && D.hint >= 0) { R.find(b[0], b[1], b[2], D.hint, 30, q); if (!ok(R, q)) R.find(b[0], b[1], b[2], -1, 0, q); } else R.find(b[0], b[1], b[2], -1, 0, q); if (ok(R, q) && (!best || Math.abs(b[1] - q.y) + Math.abs(q.lat) / q.hw < best.w - (R === K.main ? 0 : .1))) best = { R, s: q.s, i: q.i, w: Math.abs(b[1] - q.y) + Math.abs(q.lat) / q.hw }; } if (best) { D.R = best.R; D.hint = best.i; } return best; }
  lap(D, c, tm, lap, t) {
    if (D.fin) return; const slow = D.o0 ? Math.max(0, this.off(D) - D.o0.v - 250) : 0, ms = Math.round(tm - D.t0 + slow), good = !D.void && D.t0 !== null && ms > (this.ideal(c, c.K.main.len) * .97 - c.save) * 1000; let rank = 0; D.times.push(good ? ms : 0);
    if (good) { if (!D.best || ms < D.best) D.best = ms; this.know(c, D, D.best); if (D.who) { let T = this.laps.get(c.sig); if (!T) this.laps.set(c.sig, T = { top: [] }); const was = T.top.find((e) => e[0] === D.who); if (!was || ms < was[2]) { T.top = T.top.filter((e) => e !== was); T.top.push([D.who, D.name, ms, t]); T.top.sort((a, b) => a[2] - b[2]); T.top.length = Math.min(T.top.length, TOP); if (this.db) this.db.put('r:' + c.sig, 0, () => JSON.stringify(T)); } rank = T.top.findIndex((e) => e[0] === D.who && e[2] === ms) + 1; } }
    D.done = [lap, good ? ms : 0, D.best, rank]; if (lap >= c.laps) { D.fin = Math.max(1, Math.round(tm + this.off(D) + slow - D.heat.start)); D.heat.done.set(D.id, [D.fin, D.name, D.no, D.times.every(Boolean) ? 1 : 0]); }
  }
  // who came when: [ms, name, number, 1 when all laps are believed] of people, [ms, slot] of virtual drivers. A time in the future belongs to somebody who is still on the way
  results(h) { const c = h.c, R = c.K.main, o = []; for (const [id, e] of h.done) o.push([e[0], id, e[1], e[2], e[3]]); for (const s of this.robots(h)) o.push([Math.round(W.arrives(R, c.K.pace, h.level, h.seed, s, c.K.slots[s].back, R.len * c.laps) * 1000), -1 - s]); return o.sort((a, b) => a[0] - b[0]); }
}
module.exports = { Race, FIELD, LAPS, LEAD, AGAIN };
