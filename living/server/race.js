// People who race cars. The page of the driver says about ten times a second what was pressed and for how many steps, and hears where the others are. This server drives the
// same car over the same road once more (../client/ribbon.js, step): places, laps, times and coins come from that, never from what a page claims. Virtual drivers cost
// nothing: where they are follows from the clock alone, so every page and this server get the same answer. Racing changes nothing in anybody's world.
'use strict';
const crypto = require('crypto'), M = require('../client/solid.js'), W = require('../client/ribbon.js'), KART = require('../client/karting.js'), { clamp } = require('./laws.js');
const FIELD = 6, LAPS = 2, LEAD = 6000, JOIN = 2500, GONE = 7000, MOST = 40, GRAB = 1.9, TOP = 10, AGAIN = 40000, LEVEL = .62, IDLE = 20000, MS = W.STEP * 1000, SEATS = 40, HOUSE = 3, ROUND = 200, ALL = 400, MOSTU = 400, MOSTN = 1200, ROLL = 30000, SLOW = 5000, SAVED = 10000, BACKS = 3, QUIET = 60000;
const f2 = (v) => +(+v).toFixed(2), sigOf = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 20);
// in which order people get the places on the grid: not the very first ones, so that there is somebody to overtake
const PLACES = [3, 2, 4, 5, 1, 0, 6, 7];

class Race {
  // fly: the drones over the world: one purse, one ceiling of a day and one list of who shut out whom
  constructor({ world, db, now, limit, fly }) { this.world = world; this.db = db; this.now = now || (() => Date.now()); this.limit = limit || (() => true); this.fly = fly; this.drivers = new Map(); this.byId = new Map(); this.heats = new Map(); this.laps = new Map(); this.cs = new Map(); this.had = new Map(); this.salt = ''; this.seq = 0; this.hseq = 0; this.guests = 0; }
  load() { if (this.db) for (const k of this.db.keys('race:')) { const v = this.db.get(k); if (v && Array.isArray(v.top)) this.laps.set(k.slice(5), v); else if (v && v.salt) this.salt = String(v.salt); } if (!this.salt) { this.salt = crypto.randomBytes(16).toString('hex'); if (this.db) this.db.put('race:~', 0, () => JSON.stringify({ salt: this.salt })); } }
  // which house somebody drives from: four signs that thousands of addresses share, so nobody can be found by them
  house(ip) { return ip ? sigOf(this.salt + ip).slice(0, 4) : ''; }
  // a track with everything that is worked out from it once
  course(id) {
    let c = this.cs.get(id); if (c) return c; if (id !== 'karting') return null; const K = KART.road(); c = { id, K, C: W.CAR, deep: KART.deep, name: 'Crater Ring', laps: LAPS, sig: sigOf('crater-ring-1'), x: KART.CX, z: KART.CZ, r: KART.EDGE }; this.cs.set(id, c); return c;
  }

  // ---------- heats: a start every short while ----------
  heat(c, D) {
    const t = this.now(); let h = null; for (const e of this.heats.values()) if (e.c === c && e.start - t > JOIN && e.who.size < c.K.slots.length && ![...e.who.keys()].some((id) => { const E = this.byId.get(id); return E && this.fly.apart(D, E); })) { h = e; break; }
    if (!h) { h = { id: ++this.hseq, c, start: t + LEAD, seed: crypto.randomBytes(3).readUIntBE(0, 3), level: 0, who: new Map(), done: new Map() }; this.heats.set(h.id, h); }
    const slot = PLACES.find((s) => s < c.K.slots.length && ![...h.who.values()].includes(s)); h.who.set(D.id, slot); D.heat = h; D.slot = slot; this.weigh(h); this.place(D); return h;
  }
  // the virtual drivers are about as good as the people of this start. What a page only claims about its driver counts while that driver is alone
  weigh(h) { const l = [...h.who.keys()].map((id) => this.byId.get(id)).filter(Boolean).map((d, i, a) => (d.claim && a.length > 1 ? LEVEL : d.level)); if (l.length) h.level = +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(3); }
  // the car stands on the grid again
  place(D) { const o = D.r = W.stand(D.heat.c.K, D.slot), c = o.c; D.at = [f2(c.x), f2(c.y), f2(c.z)]; D.yaw = f2(c.yaw); D.v = [0, 0, 0]; D.stay = D.at.slice(); D.moved = 0; D.i = 0; D.T = 0; D.t0 = 0; D.fin = 0; D.times = []; D.done = null; }
  robots(h) { const n = h.c.K.slots.length, taken = new Set(h.who.values()), o = []; for (let s = 0; s < n && o.length + taken.size < FIELD; s++) if (!taken.has(s)) o.push(s); return o; }
  leave(D) { const h = D.heat; if (!h) return; h.who.delete(D.id); D.heat = null; if (!h.who.size) this.heats.delete(h.id); else if (h.start > this.now()) this.weigh(h); }
  tell(h) { return [h.id, h.start, h.seed, h.level, h.c.laps, this.robots(h), h.c.id]; }

  // ---------- drivers ----------
  // ip: from where. A school or a family has one address together, thousands of empty cars do not
  go(me, o = {}, ip = '') {
    this.sweep(); let house = 0; if (ip) for (const E of this.drivers.values()) if (E.ip === ip) house++; if (this.drivers.size >= ALL || house >= SEATS) return { error: 'full' }; const c = this.course(typeof o.c === 'string' ? o.c : 'karting'); if (!c) return { error: 'nothing' }; const who = me && !me.guest ? me.id : '', t = this.now();
    const D = { key: crypto.randomBytes(12).toString('hex'), id: ++this.seq, who, pid: me ? me.id : '', name: who ? me.name : '', no: who ? 0 : ++this.guests, color: me && me.color ? me.color : '#ffd23f', seen: t, ip, odo: 0, mine: new Map(), moved: t, sum: [0, 0, 0], got: 0, best: 0, level: LEVEL, claim: false, heat: null };
    D.had = this.had.get(who) || new Map(); if (who) { D.sum = this.fly.purse(who); this.had.delete(who); this.had.set(who, D.had); if (this.had.size > 5000) this.had.delete(this.had.keys().next().value); } const T = this.laps.get(c.sig), own = T && who && T.top.find((e) => e[0] === who); if (own) this.know(c, D, own[2]); else if (Number.isFinite(o.b) && o.b > 0) { this.know(c, D, o.b); D.claim = true; } this.drivers.set(D.key, D); this.byId.set(D.id, D); const h = this.heat(c, D);
    return { k: D.key, id: D.id, name: D.name, no: D.no, color: D.color, sum: D.sum, t, heat: this.tell(h), slot: D.slot, top: this.table(c) };
  }
  // how good somebody is, from the best lap: the virtual drivers of their heat are about as good
  know(c, D, ms) { D.claim = false; D.level = +clamp(c.K.pace.lap * 1000 / ms, .35, 1.02).toFixed(3); }
  bye(key) { const D = this.drivers.get(key); if (D) { this.leave(D); this.drivers.delete(key); this.byId.delete(D.id); } return { ok: true }; }
  sweep() { const t = this.now(); for (const D of this.drivers.values()) if (t - D.seen > GONE || (D.heat && t - Math.max(D.moved, D.heat.start) > QUIET)) this.bye(D.key); }
  face(D) { return [D.id, D.name, D.no, D.color]; }
  // a car that somebody has left standing is shown to nobody after a while, so the line of the start stays free
  left(D, t) { return t - Math.max(D.moved, D.heat.start) > IDLE; }
  row(D) { return [...this.face(D), ...D.at, D.yaw, ...D.v, D.heat ? D.heat.id : 0]; }
  // for everybody who looks at the place or flies over it: the heats and the cars. null: there is nothing to see here
  shown(x, z, r, me) {
    const o = { t: this.now(), h: [], d: [] }, c = this.course('karting'); if (Math.abs(x - c.x) > r + c.r || Math.abs(z - c.z) > r + c.r) return null; for (const h of this.heats.values()) if (h.c === c) o.h.push(this.tell(h));
    for (const D of this.drivers.values()) { if (!D.heat || D.heat.c !== c || o.t - D.seen > 3000 || this.left(D, o.t) || (me && this.fly.apart(D, me))) continue; o.d.push(this.row(D)); if (o.d.length >= MOST) break; } return o;
  }
  // the ten best, under the names they have today
  table(c) { const T = this.laps.get(c.sig), W1 = this.world(); return T ? T.top.map((e) => { const p = W1.players.get(e[0]); return [p ? p.name : e[1], e[2]]; }) : []; }

  // One message of a page. b.h: the heat it is about, b.i: the number of the first entry of b.u, b.u: what was pressed, [steps, gas, brake, steer, slide], [0] for "put me back",
  // [0, 1] as the very first one: a good start,
  // b.t: milliseconds since the start of the race at the end of it, b.e: where the page thinks the car is then. ack: how many entries have been driven here; the page
  // sends the rest again. fix: the car as it is here, when the page has got another one. early: the page is ahead of our clock by so many ms and has to wait
  tick(b) {
    const D = this.drivers.get(b.k), t = this.now(); if (!D) return { error: 'gone' }; D.seen = t; if ((this.swept || 0) < t - 2000) { this.swept = t; this.sweep(); if (!D.heat) return { error: 'gone' }; }
    if (b.next && this.limit('racenext', D.id, 20, 120)) { this.leave(D); this.heat(this.course('karting'), D); return this.say(D, [], t); }
    const got = [], was = D.fin; D.done = null; D.early = 0; const other = this.drive(D, b, t, got), r = this.say(D, got, t); if (other) r.fix = W.pack(D.heat.c.K, D.r); if (D.early) r.early = D.early; if (D.fin && !was) r.fin = 1; return r;
  }
  say(D, got, t) {
    const h = D.heat, r = { t, heat: this.tell(h), slot: D.slot, ack: D.i, sum: D.sum, got, far: f2(D.r.g.top), o: [] }; for (const E of this.drivers.values()) if (E !== D && E.heat && t - E.seen < 3000 && !this.left(E, t) && !this.fly.apart(D, E)) { r.o.push([...this.row(E), t - E.seen]); if (r.o.length >= MOST) break; }
    if (this.fly.byId.size) { const l = this.fly.shown({ x: D.at[0], z: D.at[2], r: 200 }, D); if (l.length) r.fly = l; } const hs = [...this.heats.values()].filter((e) => e !== h && e.c === h.c).map((e) => this.tell(e)); if (hs.length) r.h = hs; if (D.done) r.done = D.done; if (D.full) r.full = 1; if (D.fin) r.res = this.results(h, D); return r;
  }
  // drives what was pressed. True: the page has got the car somewhere else
  drive(D, b, t, got) {
    const h = D.heat, c = h.c, K = c.K, L = K.main.len, whole = (n, a, z) => Number.isInteger(n) && n >= a && n <= z; if (b.h !== h.id || !Array.isArray(b.u) || b.u.length > MOSTU || !whole(b.i, 0, D.i) || b.i + b.u.length <= D.i) return false;
    const l = b.u.slice(D.i - b.i); let N = 0, backs = 0; for (const e of l) { if (!Array.isArray(e) || !(e[0] === 0 || (whole(e[0], 1, MOSTN) && whole(e[1], 0, 100) && whole(e[2], 0, 100) && whole(e[3], -100, 100) && whole(e[4], 0, 1)))) return false; if (!e[0] && ++backs > BACKS) { l.length = l.indexOf(e); break; } N += e[0]; }
    if (N > MOSTN) return false; if (D.fin && D.T > D.fin + ROLL) { D.i += l.length; return false; }
    // time goes at least as fast as the car was driven, and never ahead of ours: what comes too early is driven when it is time. Nobody saves up more than some seconds
    const T = Math.max(Number.isFinite(b.t) ? b.t : 0, D.T + N * MS, t - h.start - SAVED), late = t - h.start - T; if (late < -300) { D.early = Math.ceil(-late); return false; } let at = T - N * MS, n = 0, a = null; const here = () => { const q = D.r.c; return [q.x, q.y, q.z]; };
    a = here(); for (const e of l) {
      if (!e[0]) { if (e[1] === 1) { if (!D.i && e === l[0] && l[1] && l[1][1] > 50) D.r.c.boost = .8; } else W.back(K, D.r); a = here(); continue; } const u = W.keys(e.slice(1));
      for (let j = 0; j < e[0]; j++) { const was = D.r.g.top; at += MS; if (W.step(K, D.r, u, c.C, c.deep)) { a = here(); continue; } const top = D.r.g.top; if (top > was) { D.odo += top - was; const lap = Math.floor(top / L); if (lap > 0 && lap > Math.floor(was / L)) this.lap(D, c, at - (top - lap * L) / (top - was) * MS, lap, t, late); } if (++n % 5 === 0) { const q = here(); this.coins(D, K, a, q, t, got); a = q; } }
    }
    const q = here(); this.coins(D, K, a, q, t, got); D.i += l.length; D.T = T; D.at = q.map(f2); D.yaw = f2(D.r.c.yaw); D.v = [f2(D.r.c.vx), D.r.c.air ? f2(D.r.c.vy) : 0, f2(D.r.c.vz)]; if (Math.hypot(q[0] - D.stay[0], q[1] - D.stay[1], q[2] - D.stay[2]) > 1) { D.stay = q; D.moved = t; }
    const w = b.e; return Array.isArray(w) && !(Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]) < .1);
  }
  // the coins on a short piece of the way. A coin comes back after a while, but only for a car that has driven on since then.
  // had: when which coin is there again for this person, over all cars and starts; mine: how far this car had come when it took it
  coins(D, K, a, b, t, got) { if (D.fin || Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < .05) return; for (let i = 0; i < K.coins.length; i++) { const q = K.coins[i]; if (Math.abs(q[0] - b[0]) > 6 || Math.abs(q[2] - b[2]) > 6 || M.passed(a, b, q) > GRAB) continue; const w = D.had.get(i); if (w && (w > t || D.odo - (D.mine.get(i) || 0) < ROUND)) continue; D.had.set(i, t + AGAIN); D.mine.set(i, D.odo); if (this.fly.gain(D, q[3])) { D.got++; got.push([i, q[3]]); } else { D.full = true; got.push([i, -1]); } } }
  // a lap is over, at: ms since the green light. The first one begins with the green light, so the laps together are the time of the race. A lap whose messages come
  // seconds late was perhaps driven in slow motion: it counts for the race, not for the table
  lap(D, c, at, lap, t, late) {
    if (D.fin) return; const ms = Math.round(at) - Math.round(D.t0), good = late < SLOW; let rank = 0; D.t0 = at; D.times.push(good ? ms : 0);
    if (good) { if (!D.best || ms < D.best) D.best = ms; this.know(c, D, D.best); if (D.who) rank = this.enter(D, c, ms, t); }
    D.done = [lap, good ? ms : 0, D.best, rank]; if (lap >= c.laps) { D.fin = Math.max(1, Math.round(at)); D.heat.done.set(D.id, [D.fin, D.name, D.no, D.times.every(Boolean) ? 1 : 0, D.pid]); }
  }
  // into the table of the ten best: one line for everybody, and not more than a few from one address
  enter(D, c, ms, t) {
    let T = this.laps.get(c.sig); if (!T) this.laps.set(c.sig, T = { top: [] }); const was = T.top.find((e) => e[0] === D.who); if (!was || ms < was[2]) { const home = this.house(D.ip), house = home ? T.top.filter((e) => e !== was && e[4] === home) : [], last = house.length >= HOUSE ? house[house.length - 1] : null; if (last && last[2] <= ms) return 0; T.top = T.top.filter((e) => e !== was && e !== last); T.top.push([D.who, D.name, ms, t, home]); T.top.sort((a, b) => a[2] - b[2]); T.top.length = Math.min(T.top.length, TOP); if (this.db) this.db.put('race:' + c.sig, 0, () => JSON.stringify(T)); }
    return T.top.findIndex((e) => e[0] === D.who && e[2] === ms) + 1;
  }

  // who came when: [ms, name, number, 1 when all laps are believed] of people, [ms, slot] of virtual drivers. A time in the future belongs to somebody who is still on the way
  results(h, D) { const c = h.c, R = c.K.main, o = []; for (const [id, e] of h.done) if (!this.fly.apart(D, { pid: e[4] })) o.push([e[0], id, e[1], e[2], e[3]]); for (const s of this.robots(h)) o.push([Math.round(W.arrives(R, c.K.pace, h.level, h.seed, s, c.K.slots[s].back, R.len * c.laps) * 1000), -1 - s]); return o.sort((a, b) => a[0] - b[0]); }
}
module.exports = { Race, FIELD, LAPS, LEAD, AGAIN };
