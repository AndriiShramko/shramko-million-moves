// People who race cars. The page of the driver says about ten times a second what was pressed and for how many steps, and hears where the others are. This server drives the
// same car over the same road once more (../client/ribbon.js, step): places, laps, times and coins come from that, never from what a page claims. Virtual drivers cost
// nothing: where they are follows from the clock alone, so every page and this server get the same answer. Racing changes nothing in anybody's world.
'use strict';
const crypto = require('crypto'),
  M = require('../client/solid.js'),
  W = require('../client/ribbon.js'),
  KART = require('../client/karting.js'),
  Course = require('../client/course.js'),
  Rides = require('../client/rides.js'),
  Robots = require('../client/robots.js'),
  Event = require('./event.js'),
  { clamp } = require('./laws.js');
const FIELD = 6,
  LAPS = 3,
  LEAD = 6000,
  JOIN = 2500,
  GONE = 7000,
  MOST = 40,
  GRAB = 1.9,
  TOP = 10,
  AGAIN = 40000,
  LEVEL = 0.62,
  EASY = 0.78,
  IDLE = 20000,
  MS = W.STEP * 1000,
  SEATS = 40,
  HOUSE = 3,
  ROUND = 200,
  ALL = 400,
  MOSTU = 400,
  MOSTN = 1200,
  ROLL = 30000,
  SLOW = 5000,
  SAVED = 10000,
  BACKS = 3,
  QUIET = 60000,
  SOON = 60000;
const f2 = (v) => +(+v).toFixed(2),
  sigOf = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 20);
// in which order people get the places on the grid: not the very first ones, so that there is somebody to overtake
const PLACES = [3, 2, 4, 5, 1, 0, 6, 7];

class Race {
  // fly: the drones over the world: one purse, one ceiling of a day and one list of who shut out whom
  constructor({ world, db, now, limit, fly }) {
    this.world = world;
    this.db = db;
    this.now = now || (() => Date.now());
    this.limit = limit || (() => true);
    this.fly = fly;
    this.drivers = new Map();
    this.byId = new Map();
    this.heats = new Map();
    this.laps = new Map();
    this.cs = new Map();
    this.had = new Map();
    this.salt = '';
    this.seq = 0;
    this.hseq = 0;
    this.guests = 0;
  }
  load() {
    if (this.db)
      for (const k of this.db.keys('race:')) {
        const v = this.db.get(k);
        if (v && Array.isArray(v.top)) this.laps.set(k.slice(5), v);
        else if (v && v.salt) this.salt = String(v.salt);
      }
    if (!this.salt) {
      this.salt = crypto.randomBytes(16).toString('hex');
      if (this.db) this.db.put('race:~', 0, () => JSON.stringify({ salt: this.salt }));
    }
  }
  // which house somebody drives from: four signs that thousands of addresses share, so nobody can be found by them
  house(ip) {
    return ip ? sigOf(this.salt + ip).slice(0, 4) : '';
  }
  // a track with everything that is worked out from it once, for the vehicle that somebody wants to drive there. Without a word it is that of its maker.
  // null: there is no such track, or this vehicle may not come
  course(id, ride) {
    const c = this.track(id);
    if (!c || !ride || ride === c.ride) return c;
    let g = c.guests.get(ride);
    if (g) return g;
    if (!c.riders.includes(ride) || !Object.hasOwn(Rides.RIDES, ride)) return null;
    g = { ...c, ride, K: Course.guest(c.K, Rides.RIDES[ride]), sig: this.sign(c, ride) };
    c.guests.set(ride, g);
    return g;
  }
  // under which name its best times are kept: each vehicle has a table of its own on every track
  sign(c, ride) {
    return ride === c.ride ? c.sig : sigOf(c.sig + JSON.stringify(Rides.RIDES[ride]));
  }
  // the track itself, as its maker has made it
  track(id) {
    let c = this.cs.get(id);
    if (id === 'karting') {
      if (!c)
        this.cs.set(
          id,
          (c = {
            id,
            ver: '',
            ride: 'car',
            riders: ['car', ...Rides.guests('car')],
            guests: new Map(),
            K: Object.assign(KART.road(), { id, frame: { x: 0, y: 0, z: 0, s: 1 } }),
            deep: KART.deep,
            name: 'Crater Ring',
            laps: LAPS,
            sig: sigOf('crater-ring-2'),
            x: KART.CX,
            z: KART.CZ,
            r: KART.EDGE,
            field: FIELD,
          }),
        );
      return c;
    }
    // the race of a player is a part of a move: when it was changed, its course is another one from that moment on, under the same address; what was removed is gone
    const m = this.world().races.get(id),
      d = m && m.race;
    if (!d || d.draft) {
      this.cs.delete(id);
      return null;
    }
    if (c && c.of === d) return c;
    const K = Course.build(d),
      s = K.frame.s,
      R = K.main;
    K.id = id;
    c = {
      id,
      of: d,
      m,
      K,
      deep: K.deep,
      name: d.name,
      laps: d.laps,
      sig: d.sig,
      ver: Event.ver(d),
      ride: d.ride,
      riders: Rides.riders(d),
      guests: new Map(),
      x: K.frame.x + ((R.x0 + R.x1) / 2) * s,
      z: K.frame.z + ((R.z0 + R.z1) / 2) * s,
      r: (Math.max(R.x1 - R.x0, R.z1 - R.z0) / 2) * s,
      field: d.robots + 1,
      limit: d.time * 1000,
      coins: d.win === 'coins',
    };
    this.cs.delete(id);
    this.cs.set(id, c);
    if (this.cs.size > 200)
      for (const [k, e] of this.cs)
        if (k !== 'karting' && e !== c && ![...this.heats.values()].some((h) => h.c.guests === e.guests)) {
          this.cs.delete(k);
          break;
        }
    return c;
  }
  // may this person drive there: the maker of the race says who comes, and nobody meets somebody who was shut out. A visitor without a name comes where everybody may
  may(c, who) {
    const d = c.of;
    if (!d) return true;
    const W1 = this.world(),
      own = c.m.p;
    if (who === own) return true;
    if ((c.m.in && W1.closed(c.m.in, who)) || this.fly.apart({ pid: who }, { pid: own })) return false;
    if (d.who === 'all') return true;
    if (!who || d.who === 'nobody') return false;
    if (d.who === 'friends') return W1.folk.friendly(who, own);
    const p = W1.players.get(who);
    return !!p && d.who.includes(p.name.toLowerCase());
  }
  // the races of players that somebody may join: their own first, then where somebody drives now, then where a common start is near, then the newest: a new race is seen by whoever opens the list
  list(me) {
    const t = this.now(),
      W1 = this.world(),
      run = new Map();
    for (const D of this.drivers.values())
      if (D.heat && !this.left(D, t)) run.set(D.heat.c.id, (run.get(D.heat.c.id) || 0) + 1);
    const l = [];
    for (const m of W1.races.values()) {
      const d = m.race;
      if (d.draft || !this.may({ of: d, m }, me)) continue;
      const p = W1.players.get(m.p),
        n = Event.next(d, t),
        a = d.road[0];
      l.push({
        id: d.id,
        name: d.name,
        by: p ? p.name : '',
        ride: d.ride,
        also: Rides.riders(d).slice(1),
        own: d.look.length ? 1 : undefined,
        mine: me && m.p === me ? 1 : undefined,
        at: a.slice(0, 3).map(Math.round),
        now: run.get(d.id) || 0,
        in: n ? Math.round((n - t) / 1000) : 0,
        w: [me && m.p === me ? 1 : 0, run.get(d.id) || 0, n && n - t < 36e5 ? 1 : 0, m.ord],
      });
    }
    return l
      .sort((a, b) => {
        for (let i = 0; i < 4; i++) if (a.w[i] !== b.w[i]) return b.w[i] - a.w[i];
        return 0;
      })
      .slice(0, 12)
      .map((e) => {
        delete e.w;
        return e;
      });
  }
  // the best times of one course, for the chat of its maker: the vehicle of the race first, then those of its guests that have any. [[vehicle, times], ...]
  best(id) {
    const c = this.track(id);
    return c
      ? c.riders
          .filter((r) => Object.hasOwn(Rides.RIDES, r))
          .map((r) => [r, (this.laps.get(this.sign(c, r)) || { top: [] }).top])
          .filter(([r, l]) => r === c.ride || l.length)
      : [];
  }
  // for a link that leads to a race: where its start is, what it is called and who made it
  about(c, who = '') {
    if (!this.may(c, who)) return { closed: 1 };
    const o = c.K.main.at(c.K.s0 || 0, 0, {}),
      f = c.K.frame,
      p = c.m && this.world().players.get(c.m.p);
    return {
      top: this.table(c),
      drivers: this.drivers.size,
      at: [f2(f.x + o.x * f.s), f2(o.y * f.s), f2(f.z + o.z * f.s)],
      name: c.name,
      by: p ? p.name : '',
      rides: c.riders,
    };
  }
  // the size of one round, and where somebody is in the world
  round(c) {
    return W.round(c.K);
  }
  spot(D) {
    const f = D.heat ? D.heat.c.K.frame : { x: 0, z: 0, s: 1 };
    return [f.x + D.at[0] * f.s, D.at[1] * f.s, f.z + D.at[2] * f.s];
  }

  // ---------- heats: a start every short while ----------
  heat(c, D) {
    const t = this.now(),
      big = c.of ? Event.next(c.of, t + JOIN) : 0,
      soon = big && big - t < SOON;
    let h = null;
    for (const e of this.heats.values())
      if (
        e.c === c &&
        e.start - t > JOIN &&
        (!soon || e.big === big) &&
        e.who.size < c.K.slots.length &&
        ![...e.who.keys()].some((id) => {
          const E = this.byId.get(id);
          return E && this.fly.apart(D, E);
        })
      ) {
        h = e;
        break;
      }
    if (!h) {
      h = {
        id: ++this.hseq,
        c,
        big: soon ? big : 0,
        start: soon ? big : t + LEAD,
        seed: crypto.randomBytes(3).readUIntBE(0, 3),
        level: 0,
        who: new Map(),
        done: new Map(),
      };
      this.heats.set(h.id, h);
    }
    const slot = PLACES.find((s) => s < c.K.slots.length && ![...h.who.values()].includes(s));
    h.who.set(D.id, slot);
    D.heat = h;
    D.slot = slot;
    this.weigh(h);
    this.place(D);
    return h;
  }
  // the virtual drivers begin a step below the people of this start and get better with every lap (robots.js). What a page only claims about its driver counts while
  // that driver is alone
  weigh(h) {
    const l = [...h.who.keys()]
      .map((id) => this.byId.get(id))
      .filter(Boolean)
      .map((d, i, a) => (d.claim && a.length > 1 ? (h.c.of ? EASY : LEVEL) : d.level));
    if (l.length) h.level = Robots.begin(l.reduce((a, b) => a + b, 0) / l.length);
  }
  // the car stands on the grid again
  place(D) {
    const o = (D.r = W.stand(D.heat.c.K, D.slot)),
      c = o.c;
    D.at = [f2(c.x), f2(c.y), f2(c.z)];
    D.yaw = f2(c.yaw);
    D.v = [0, 0, 0];
    D.stay = D.at.slice();
    D.moved = 0;
    D.i = 0;
    D.T = 0;
    D.t0 = 0;
    D.fin = 0;
    D.times = [];
    D.done = null;
    D.took = 0;
  }
  robots(h) {
    const n = h.c.K.slots.length,
      taken = new Set(h.who.values()),
      o = [];
    for (let s = 0; s < n && o.length + taken.size < h.c.field; s++) if (!taken.has(s)) o.push(s);
    return o;
  }
  leave(D) {
    const h = D.heat;
    if (!h) return;
    h.who.delete(D.id);
    D.heat = null;
    if (!h.who.size) this.heats.delete(h.id);
    else if (h.start > this.now()) this.weigh(h);
  }
  tell(h) {
    return [h.id, h.start, h.seed, h.level, h.c.laps, this.robots(h), h.c.id, h.c.ver, h.big ? 1 : 0, h.c.ride];
  }

  // ---------- drivers ----------
  // ip: from where. A school or a family has one address together, thousands of empty cars do not
  go(me, o = {}, ip = '') {
    this.sweep();
    let house = 0;
    if (ip) for (const E of this.drivers.values()) if (E.ip === ip) house++;
    if (this.drivers.size >= ALL || house >= SEATS) return { error: 'full' };
    const c = this.course(typeof o.c === 'string' ? o.c : 'karting', o.r);
    if (!c) return { error: 'nothing' };
    if (!this.fly.stays(me ? me.id : '', '')) return { error: 'place' }; // the races of cars are on the common land
    if (!this.may(c, me ? me.id : '')) return { error: 'closed' };
    const who = me && !me.guest ? me.id : '',
      t = this.now();
    const D = {
      key: crypto.randomBytes(12).toString('hex'),
      id: ++this.seq,
      who,
      pid: me ? me.id : '',
      name: who ? me.name : '',
      no: who ? 0 : ++this.guests,
      color: me && me.color ? me.color : '#ffd23f',
      seen: t,
      ip,
      odo: 0,
      mine: new Map(),
      moved: t,
      sum: [0, 0, 0],
      got: 0,
      best: 0,
      level: c.of ? EASY : LEVEL,
      claim: false,
      heat: null,
    };
    D.had = this.had.get(who) || new Map();
    if (who) {
      D.sum = this.fly.purse(who);
      this.had.delete(who);
      this.had.set(who, D.had);
      if (this.had.size > 5000) this.had.delete(this.had.keys().next().value);
    }
    const T = this.laps.get(c.sig),
      own = T && who && T.top.find((e) => e[0] === who);
    if (own) this.know(c, D, own[2]);
    else if (Number.isFinite(o.b) && o.b > 0) {
      this.know(c, D, o.b);
      D.claim = true;
    }
    this.drivers.set(D.key, D);
    this.byId.set(D.id, D);
    const h = this.heat(c, D);
    return {
      k: D.key,
      id: D.id,
      name: D.name,
      no: D.no,
      color: D.color,
      sum: D.sum,
      t,
      heat: this.tell(h),
      slot: D.slot,
      top: this.table(c),
    };
  }
  // how good somebody is, from the best lap: a little below that the virtual drivers of their next heat begin
  know(c, D, ms) {
    D.claim = false;
    D.level = +clamp(((c.K.lap || c.K.pace.lap) * 1000) / ms, 0.35, 1.02).toFixed(3);
  }
  bye(key) {
    const D = this.drivers.get(key);
    if (D) {
      this.leave(D);
      this.drivers.delete(key);
      this.byId.delete(D.id);
    }
    return { ok: true };
  }
  sweep() {
    const t = this.now();
    for (const D of this.drivers.values())
      if (t - D.seen > GONE || (D.heat && t - Math.max(D.moved, D.heat.start) > QUIET)) this.bye(D.key);
  }
  face(D) {
    return [D.id, D.name, D.no, D.color];
  }
  // a car that somebody has left standing is shown to nobody after a while, so the line of the start stays free
  left(D, t) {
    return t - Math.max(D.moved, D.heat.start) > IDLE;
  }
  row(D) {
    return [...this.face(D), ...D.at, D.yaw, ...D.v, D.heat ? D.heat.id : 0];
  }
  // for the board of those who drive with it: metres since the line, laps, the last of them in ms (0: it does not count), the time of its race when it is over, coins
  score(D) {
    return [f2(D.r.g.top), D.times.length, D.times[D.times.length - 1] || 0, D.fin, D.took];
  }
  // for everybody who looks at the place or flies over it: the heats and the cars. null: there is nothing to see here
  shown(x, z, r, me) {
    const o = { t: this.now(), h: [], d: [] },
      near = (c) => Math.abs(x - c.x) <= r + c.r && Math.abs(z - c.z) <= r + c.r,
      kart = near(this.course('karting'));
    for (const h of this.heats.values()) if (near(h.c)) o.h.push(this.tell(h));
    if (!kart && !o.h.length) return null;
    for (const D of this.drivers.values()) {
      if (!D.heat || !near(D.heat.c) || o.t - D.seen > 3000 || this.left(D, o.t) || (me && this.fly.apart(D, me)))
        continue;
      o.d.push(this.row(D));
      if (o.d.length >= MOST) break;
    }
    return o;
  }
  // the ten best, under the names they have today
  table(c) {
    const T = this.laps.get(c.sig),
      W1 = this.world();
    return T
      ? T.top.map((e) => {
          const p = W1.players.get(e[0]);
          return [p ? p.name : e[1], e[2]];
        })
      : [];
  }

  // One message of a page. b.h: the heat it is about, b.i: the number of the first entry of b.u, b.u: what was pressed, [steps, gas, brake, steer, slide], [0] for "put me back",
  // [0, 1] as the very first one: a good start,
  // b.t: milliseconds since the start of the race at the end of it, b.e: where the page thinks the car is then. ack: how many entries have been driven here; the page
  // sends the rest again. fix: the car as it is here, when the page has got another one. early: the page is ahead of our clock by so many ms and has to wait
  tick(b) {
    const D = this.drivers.get(b.k),
      t = this.now();
    if (!D) return { error: 'gone' };
    if (!this.fly.stays(D.pid, '')) {
      this.bye(D.key);
      return { error: 'gone' };
    }
    D.seen = t;
    if ((this.swept || 0) < t - 2000) {
      this.swept = t;
      this.sweep();
      if (!D.heat) return { error: 'gone' };
    }
    // the maker has changed the race, or taken it away: who drives there stands at the new start, or gets out
    const c = this.course(D.heat.c.id, D.heat.c.ride);
    if (!c || (c !== D.heat.c && !this.may(c, D.pid))) {
      this.bye(D.key);
      return { error: 'gone' };
    }
    if (c !== D.heat.c || (b.next && this.limit('racenext', D.id, 20, 120))) {
      this.leave(D);
      this.heat(c, D);
      return this.say(D, [], t);
    }
    const got = [],
      was = D.fin;
    D.done = null;
    D.early = 0;
    const other = this.drive(D, b, t, got),
      r = this.say(D, got, t);
    if (other) r.fix = W.pack(D.heat.c.K, D.r);
    if (D.early) r.early = D.early;
    if (D.fin && !was) r.fin = 1;
    return r;
  }
  say(D, got, t) {
    const h = D.heat,
      r = { t, heat: this.tell(h), slot: D.slot, ack: D.i, sum: D.sum, got, far: f2(D.r.g.top), o: [] };
    // those of the own start first: they all belong on the board of this driver
    const near = [...this.drivers.values()].sort((a, b) => (b.heat === h) - (a.heat === h));
    for (const E of near)
      if (
        E !== D &&
        E.heat &&
        E.heat.c.id === h.c.id &&
        t - E.seen < 3000 &&
        !this.left(E, t) &&
        !this.fly.apart(D, E)
      ) {
        r.o.push([...this.row(E), t - E.seen, ...this.score(E)]);
        if (r.o.length >= MOST) break;
      }
    if (this.fly.byId.size) {
      const l = this.fly.shown({ x: this.spot(D)[0], z: this.spot(D)[2], r: 200 }, D);
      if (l.length) r.fly = l;
    }
    const hs = [...this.heats.values()].filter((e) => e !== h && e.c.id === h.c.id).map((e) => this.tell(e));
    if (hs.length) r.h = hs;
    if (D.done) r.done = D.done;
    if (D.full) r.full = 1;
    if (D.fin) r.res = this.results(h, D);
    return r;
  }
  // drives what was pressed. True: the page has got the car somewhere else
  drive(D, b, t, got) {
    const h = D.heat,
      c = h.c,
      K = c.K,
      L = this.round(c),
      whole = (n, a, z) => Number.isInteger(n) && n >= a && n <= z;
    if (b.h !== h.id || !Array.isArray(b.u) || b.u.length > MOSTU || !whole(b.i, 0, D.i) || b.i + b.u.length <= D.i)
      return false;
    const l = b.u.slice(D.i - b.i);
    let N = 0,
      backs = 0;
    for (const e of l) {
      if (
        !Array.isArray(e) ||
        !(
          e[0] === 0 ||
          (whole(e[0], 1, MOSTN) &&
            whole(e[1], 0, 100) &&
            whole(e[2], 0, 100) &&
            whole(e[3], -100, 100) &&
            whole(e[4], 0, 1))
        )
      )
        return false;
      if (!e[0] && ++backs > BACKS) {
        l.length = l.indexOf(e);
        break;
      }
      N += e[0];
    }
    if (N > MOSTN) return false;
    if (D.fin && D.T > D.fin + ROLL) {
      D.i += l.length;
      return false;
    }
    // time goes at least as fast as the car was driven, and never ahead of ours: what comes too early is driven when it is time. Nobody saves up more than some seconds
    const T = Math.max(Number.isFinite(b.t) ? b.t : 0, D.T + N * MS, t - h.start - SAVED),
      late = t - h.start - T;
    if (late < -300) {
      D.early = Math.ceil(-late);
      return false;
    }
    let at = T - N * MS,
      n = 0,
      a = null;
    const here = () => W.spot(D.r.c);
    a = here();
    for (const e of l) {
      if (!e[0]) {
        if (e[1] === 1) {
          if (!D.i && e === l[0] && l[1] && l[1][1] > 50) D.r.c.boost = W.KICK;
        } else W.back(K, D.r);
        a = here();
        continue;
      }
      const u = W.keys(e.slice(1));
      for (let j = 0; j < e[0]; j++) {
        const was = D.r.g.top;
        at += MS;
        if (W.step(K, D.r, u, c.deep)) {
          a = here();
          continue;
        }
        const top = D.r.g.top;
        if (top > was) {
          D.odo += top - was;
          const lap = Math.floor(top / L);
          if (lap > 0 && lap > Math.floor(was / L))
            this.lap(D, c, at - ((top - lap * L) / (top - was)) * MS, lap, t, late);
        }
        const end = c.limit && !D.fin && at >= c.limit;
        if (++n % 5 === 0 || end) {
          const q = here();
          this.coins(D, K, a, q, t, got);
          a = q;
          if (end) this.over(D, c);
        }
      }
    }
    const q = here();
    this.coins(D, K, a, q, t, got);
    D.i += l.length;
    D.T = T;
    D.at = q.map(f2);
    D.yaw = f2(D.r.c.yaw);
    D.v = [f2(D.r.c.vx), D.r.c.air ? f2(D.r.c.vy) : 0, f2(D.r.c.vz)];
    if (Math.hypot(q[0] - D.stay[0], q[1] - D.stay[1], q[2] - D.stay[2]) > 1) {
      D.stay = q;
      D.moved = t;
    }
    const w = b.e;
    return Array.isArray(w) && !(Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]) < 0.1);
  }
  // the coins on a short piece of the way. A coin comes back after a while, but only for a car that has driven on since then.
  // had: when which coin is there again for this person, over all cars and starts; mine: how far this car had come when it took it
  coins(D, K, a, b, t, got) {
    if (D.fin || Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.05) return;
    for (let i = 0; i < K.coins.length; i++) {
      const q = K.coins[i];
      if (Math.abs(q[0] - b[0]) > 6 || Math.abs(q[2] - b[2]) > 6 || M.passed(a, b, q) > GRAB) continue;
      const k = K.id + ':' + i,
        w = D.had.get(k);
      if (w && (w > t || D.odo - (D.mine.get(k) || 0) < ROUND)) continue;
      D.had.set(k, t + AGAIN);
      D.mine.set(k, D.odo);
      D.took++;
      if (this.fly.gain(D, q[3])) {
        D.got++;
        got.push([i, q[3]]);
      } else {
        D.full = true;
        got.push([i, -1]);
      }
    }
  }
  // a lap is over, at: ms since the green light. The first one begins with the green light, so the laps together are the time of the race. A lap whose messages come
  // seconds late was perhaps driven in slow motion: it counts for the race, not for the table
  lap(D, c, at, lap, t, late) {
    if (D.fin) return;
    const ms = Math.round(at) - Math.round(D.t0),
      good = late < SLOW;
    let rank = 0;
    D.t0 = at;
    D.times.push(good ? ms : 0);
    if (good) {
      if (!D.best || ms < D.best) D.best = ms;
      this.know(c, D, D.best);
      if (D.who) rank = this.enter(D, c, ms, t);
    }
    D.done = [lap, good ? ms : 0, D.best, rank];
    if (lap >= c.laps) {
      D.fin = Math.max(1, Math.round(at));
      D.heat.done.set(D.id, [D.fin, D.name, D.no, D.times.every(Boolean) ? 1 : 0, D.pid, D.took, f2(D.r.g.top)]);
    }
  }
  // a race against the clock ends for everybody at the same moment
  over(D, c) {
    D.fin = c.limit;
    D.heat.done.set(D.id, [D.fin, D.name, D.no, 1, D.pid, D.took, f2(D.r.g.top)]);
  }
  // into the table of the ten best: one line for everybody, and not more than a few from one address
  enter(D, c, ms, t) {
    let T = this.laps.get(c.sig);
    if (!T) this.laps.set(c.sig, (T = { top: [] }));
    const was = T.top.find((e) => e[0] === D.who);
    if (!was || ms < was[2]) {
      const home = this.house(D.ip),
        house = home ? T.top.filter((e) => e !== was && e[4] === home) : [],
        last = house.length >= HOUSE ? house[house.length - 1] : null;
      if (last && last[2] <= ms) return 0;
      T.top = T.top.filter((e) => e !== was && e !== last);
      T.top.push([D.who, D.name, ms, t, home]);
      T.top.sort((a, b) => a[2] - b[2]);
      T.top.length = Math.min(T.top.length, TOP);
      if (this.db) this.db.put('race:' + c.sig, 0, () => JSON.stringify(T));
    }
    return T.top.findIndex((e) => e[0] === D.who && e[2] === ms) + 1;
  }

  // who came when: [ms, name, number, 1 when all laps are believed] of people, [ms, slot] of virtual drivers. A time in the future belongs to somebody who is still on the way
  results(h, D) {
    const c = h.c,
      o = [];
    for (const [id, e] of h.done)
      if (!this.fly.apart(D, { pid: e[4] })) o.push([e[0], id, e[1], e[2], e[3], ...(c.of ? [e[5], e[6]] : [])]);
    for (const s of this.robots(h)) {
      const d = Robots.driver(c.K, h, s),
        way = this.round(c) * c.laps,
        ms = Math.round(d.arrives(way) * 1000);
      if (!c.of) o.push([ms, -1 - s]);
      else {
        const end = c.limit ? Math.min(ms, c.limit) : ms;
        o.push([
          end,
          -1 - s,
          0,
          0,
          0,
          c.coins ? d.coins(end / 1000) : 0,
          c.limit ? f2(Math.min(way, d.at(c.limit / 1000, {}).s)) : way,
        ]);
      }
    }
    // first is who was fastest; in a race against the clock who came farthest; in one for coins who has the most of them
    return o.sort(
      (a, b) => (c.coins ? (b[5] || 0) - (a[5] || 0) : 0) || (c.limit ? (b[6] || 0) - (a[6] || 0) : 0) || a[0] - b[0],
    );
  }
}
module.exports = { Race, FIELD, LAPS, LEAD, AGAIN };
