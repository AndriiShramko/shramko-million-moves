// People who fly drones over the world. The model of the drone runs on the page of the pilot; the page says about ten times a second
// where the drone was, and hears where the others are, which coins hang around and how the lap goes. Coins and laps are judged here,
// from the way the drone really went. Flying changes nothing in anybody's world. Who drives a car, a boat or a ship through the world (client/roam.js)
// is seen by the others in the same list; free driving wins no coins and no laps. Whoever sits in a thing of a player (ride.js) moves that thing.
//
// Every place of the game (spaces.js) has its own sky: who flies in one is neither seen nor asked nor counted in another one. Coins that hang around, the
// race track and the races of cars belong to the common land.
'use strict';
const crypto = require('crypto'),
  M = require('../client/solid.js'),
  KART = require('../client/karting.js'),
  { RIDES } = require('../client/rides.js'),
  { left } = require('../client/lap-gates.js'),
  Laps = require('./lapboard.js'),
  { L, clamp } = require('./laws.js'),
  { SIDE } = require('./cells.js');
const VALUE = [1, 3, 10],
  KINDS = [0, 0, 0, 0, 0, 1, 1, 2],
  SLOTS = KINDS.length,
  BACK = 90000, // a coin comes back at another place after a minute and a half
  GRAB = 2.4; // metres: whoever passes a coin that near has it. More than REACH of the page (client/coins.js)
const FAST = 75,
  SEE = 260,
  AREA = 100,
  NEW = 8,
  GONE = 7000,
  MOST = 60,
  GROUP = 30,
  TOP = 10,
  CEIL = 170,
  LONG = 600000,
  HOP = 40; // metres: a thing of a player that was put back on its wheels stands no farther away than this
// what coins that hang around can bring one person in a day, in the air and on the race track together: a robot that goes round all night wins nothing
const CEILING = 1500,
  dayOf = (t) => Math.floor(t / 86400000);
const f2 = (v) => +(+v).toFixed(2),
  id6 = () => crypto.randomBytes(5).toString('hex').slice(0, 8),
  CODE = /^[a-z0-9]{6,12}$/;
// the times belong to the gates themselves: a move that is made again with the same track keeps its table. w: the place where the gates
// stand; it is the end of the name, so that the tables of one place can be found on the disk (save.js)
const way = (sig, w) => crypto.createHash('sha256').update(sig).digest('hex').slice(0, 20) + (w ? ':' + w : '');
// the name of a place as a page says it, '' for the common land
const place = (w) => (typeof w === 'string' ? w.slice(0, 20) : '');
const DRONES = [
  'whoop',
  'cine',
  'five',
  'race',
  'air65',
  'air65champ',
  'air65iichamp',
  'pavopico',
  'pavo20pro2',
  'pavo20pro24s',
  'taurusx8',
];
const drives = (d) => Object.keys(RIDES).includes(d),
  known = (d, or) => (DRONES.includes(d) || drives(d) ? d : or);

// a point of the way that a page says, [ms, x, y, z], brought to where anybody can be; null when it is none. Only the common land has the crater of the race track
const said = (e, w) =>
  Array.isArray(e) && e.length > 3 && e.slice(0, 4).every((n) => Number.isFinite(n))
    ? [
        clamp(e[1], 1, L.W - 1),
        clamp(e[2], !w && KART.inside(e[1], e[3]) ? -32 : -2, CEIL + 30),
        clamp(e[3], 1, L.H - 1),
      ]
    : null;

const FROM = ['goggles']; // the programs with a button that opens the flight
const ROUND = { id: 'karting', track: KART.track() };
// what drives or swims goes under a gate, and never faster than its engine: metres in a second
const flat = (like) => drives(like) && (RIDES[like].way === 'ground' || RIDES[like].way === 'water'),
  PACE = (like) => RIDES[like].top * 1.25;

class Fly {
  // world: the World of a place by its name, '' is the common land. stays: is this player (their number, '' for a guest without one) in that place now, and may they be there
  constructor({ world, stays, db, now, limit, rides }) {
    this.world = world;
    this.stays = stays || ((pid, w) => !w);
    this.db = db;
    this.now = now || (() => Date.now());
    this.limit = limit || (() => true);
    this.rides = rides || null;
    this.pilots = new Map();
    this.byId = new Map();
    this.turns = new Map();
    this.lands = new Map();
    this.sums = new Map();
    this.days = new Map();
    this.laps = new Map();
    this.seq = 0;
    this.guests = 0;
    this.listed = new Map();
    this.froms = {};
  }
  // what was kept on the disk: the coins of the players and the best laps
  load() {
    if (!this.db) return;
    for (const f of FROM) {
      const n = this.db.get('w:' + f);
      if (n > 0) this.froms[f] = Math.round(n);
    }
    for (const k of this.db.keys('f:')) {
      const v = this.db.get(k);
      if (Array.isArray(v)) {
        this.sums.set(
          k.slice(2),
          v.slice(0, 3).map((n) => Math.max(0, Math.round(+n || 0))),
        );
        if (v[3] === dayOf(this.now())) this.days.set(k.slice(2), [v[3], Math.max(0, +v[4] || 0)]);
      }
    }
    for (const k of this.db.keys('t:')) {
      const v = this.db.get(k);
      if (v && Array.isArray(v.top)) this.laps.set(k.slice(2), v);
    }
  }
  keep(kind, id, v) {
    if (this.db) this.db.put(kind + id, 0, () => JSON.stringify(v()));
  }

  // ---------- the purse: one for the air and the race track ----------
  flew(who) {
    return (this.sums.get(who) || []).some((n) => n > 0);
  }
  purse(who) {
    let s = this.sums.get(who);
    if (!s) this.sums.set(who, (s = [0, 0, 0]));
    return s;
  }
  // a coin for a pilot or a driver. False: the day is full, the coin does not count
  gain(P, kind) {
    const d = dayOf(this.now()),
      a = P.who ? this.days : null;
    let e = a ? a.get(P.who) : P.day;
    if (!e || e[0] !== d) {
      e = [d, 0];
      if (a) a.set(P.who, e);
      else P.day = e;
    }
    if (e[1] + VALUE[kind] > CEILING) return false;
    e[1] += VALUE[kind];
    P.sum[kind]++;
    if (P.who) this.keep('f:', P.who, () => [...P.sum, ...e]);
    return true;
  }

  // ---------- where the coins hang ----------
  // the ground of one plot: its boxes, made anew only when something was built there
  land(k) {
    const W = this.world(''),
      r = W.regs.get(k),
      cv = r ? r.cv : -1,
      old = this.lands.get(k);
    if (old && old.cv === cv) {
      this.lands.delete(k);
      this.lands.set(k, old);
      return old;
    }
    const i = k % SIDE,
      j = (k / SIDE) | 0,
      ox = i * L.PLOT,
      oz = j * L.PLOT,
      free = !r || (!r.owner && !r.moves.length);
    let d = null;
    if (r)
      try {
        d = JSON.parse('{' + W.heavy(r) + '}');
      } catch (e) {
        d = null;
      }
    const boxes = M.plot(ox, oz, d, (n) => W.defs[n], free ? M.woods(i, j, false) : []),
      sp = new M.Space();
    sp.put(k, boxes);
    let top = 0;
    for (const b of boxes) top = Math.max(top, b.y + b.h);
    const g = { k, cv, ox, oz, sp, top, race: KART.kept(i, j), bare: free, coins: new Array(SLOTS).fill(undefined) };
    this.lands.set(k, g);
    if (this.lands.size > 400) this.lands.delete(this.lands.keys().next().value);
    return g;
  }
  spot(g, s, n) {
    // over the race track they hang where the coins of the cars are, a little higher
    if (g.race) {
      const l =
          g.on ||
          (g.on = KART.road().coins.filter(
            (c) => c[0] >= g.ox && c[0] < g.ox + 32 && c[2] >= g.oz && c[2] < g.oz + 32,
          )),
        c = s < 7 ? l[Math.floor((s * l.length) / 7)] : null;
      return c && (l.length >= 7 || s < l.length) ? [c[0], f2(c[1] + 0.9), c[2]] : null;
    }
    const kind = KINDS[s],
      h = (q) => M.hash(g.k * SLOTS + s, n * 131 + q),
      at = (q, y) => [f2(g.ox + 1.5 + h(q) * 29), f2(y), f2(g.oz + 1.5 + h(q + 1) * 29)];
    // over empty land there are fewer: two low ones, one in the middle, and here and there a golden one high up
    if (g.bare && (s === 2 || s === 3 || s === 4 || s === 6 || (s === 7 && h(99) > 0.16))) return null;
    if (kind === 2) {
      let best = null,
        tight = 9;
      for (let q = 0; q < 36; q += 3) {
        const p = at(q, g.bare ? 22 + h(q + 2) * 40 : 1 + h(q + 2) * Math.min(90, g.top + 1)),
          d = g.sp.dist(p[0], p[1], p[2]);
        if (d < 0.75 || d >= tight || !g.sp.open(...p)) continue;
        tight = d;
        best = p;
        if (d < 1.4) break;
      }
      return best;
    }
    for (let q = 0; q < 24; q += 3) {
      const p = at(q, kind ? 5 + h(q + 2) * 16 : 1.3 + h(q + 2) * 2.8);
      if (g.sp.dist(p[0], p[1], p[2]) >= 1.1 && g.sp.open(...p)) return p;
    }
    return null;
  }
  turn(k, s) {
    const t = this.turns.get(k * SLOTS + s);
    return t && t.back > this.now() ? -1 : t ? t.n : 0;
  }
  // the coins of a plot that can be taken now: [slot, kind, x, y, z]
  coins(k) {
    const g = this.land(k),
      o = [];
    for (let s = 0; s < SLOTS; s++) {
      const n = this.turn(k, s);
      if (n < 0) continue;
      let c = g.coins[s];
      if (!c || c.n !== n) c = g.coins[s] = { n, at: this.spot(g, s, n) };
      if (c.at) o.push([s, KINDS[s], ...c.at]);
    }
    return o;
  }
  sign(k) {
    const r = this.world('').regs.get(k);
    let s = String(r ? r.cv : -1);
    for (let i = 0; i < SLOTS; i++) s += ',' + this.turn(k, i);
    return s;
  }
  take(P, k, s) {
    const id = k * SLOTS + s,
      t = this.turns.get(id),
      n = (t ? t.n : 0) + 1;
    this.turns.delete(id);
    this.turns.set(id, { n, back: this.now() + BACK });
    if (this.turns.size > 200000) this.turns.delete(this.turns.keys().next().value);
    const kind = KINDS[s];
    if (this.gain(P, kind)) P.trip[kind]++;
    else P.full = 1;
  }

  // ---------- pilots ----------
  // me: the player of the world this page belongs to, or null: then the pilot has only a number
  go(me, o = {}) {
    this.sweep();
    if (this.pilots.size >= 2000) return { error: 'full' };
    const w = place(o.w);
    if (!this.stays(me ? me.id : '', w) || !this.world(w)) return { error: 'place' };
    this.came(o.from);
    const who = me && !me.guest ? me.id : '',
      key = crypto.randomBytes(12).toString('hex'),
      P = {
        key,
        id: ++this.seq,
        w,
        who,
        pid: me ? me.id : '',
        name: who ? me.name : '',
        no: who ? 0 : ++this.guests,
        color: me && me.color ? me.color : '#ffd23f',
        group: CODE.test(o.g || '') && this.mates(o.g).length < GROUP ? o.g : id6(),
        drone: known(o.d, 'five'), // or the car, the boat … that one drives
        thing: 0, // the number of the thing of a player in which one sits
        own: o.u ? 1 : 0,
        armed: 0,
        at: null,
        q: [1, 0, 0, 0],
        v: [0, 0, 0],
        last: null,
        seen: this.now(),
        credit: 1500,
        mute: 0,
        has: new Map(),
        sum: [0, 0, 0],
        trip: [0, 0, 0],
        lap: null,
        asks: [],
        done: null,
        best: new Map(),
      };
    if (who) P.sum = this.purse(who);
    const why = this.sit(P, o.n);
    if (why) return { error: 'seat', why };
    this.pilots.set(key, P);
    this.byId.set(P.id, P);
    const at = P.thing ? this.rides.at(P.thing) : undefined;
    const { id, group, name, no, sum } = P;
    return { k: key, id, g: group, name, no, sum, air: this.air(P), at, every: this.every() };
  }
  // how long a page waits between two messages, in milliseconds: the more pilots there are in all places together, the longer
  every() {
    const n = this.byId.size;
    return n < 40 ? 100 : n < 80 ? 200 : 400;
  }
  // into a thing of a player and out of it; n: its number, nothing for what belongs to the pilot. Gives '' or the word why not (ride.js, why)
  sit(P, n) {
    const id = Number.isInteger(n) && n > 0 ? n : 0;
    if (id === P.thing) return '';
    if (P.thing) this.rides.left(P.thing, P.id);
    P.thing = 0;
    P.lap = null; // it was driven in something else
    if (!id) return '';
    const r = this.rides ? this.rides.seat(P, id) : { why: 'gone' };
    if (r.why) return r.why;
    P.thing = id;
    P.most = r.most || FAST;
    P.reach = 2;
    P.last = P.lap = null;
    return '';
  }
  // where pilots come from, by the word in the address of the page: a number, nothing about the person
  came(from) {
    if (!FROM.includes(from)) return;
    this.froms[from] = (this.froms[from] || 0) + 1;
    this.keep('w:', from, () => this.froms[from]);
  }
  bye(key) {
    const P = this.pilots.get(key);
    if (P) {
      this.sit(P, 0);
      this.pilots.delete(key);
      this.byId.delete(P.id);
    }
    return { ok: true };
  }
  sweep() {
    const t = this.now();
    for (const P of this.pilots.values()) if (t - P.seen > GONE) this.bye(P.key);
  }
  mates(g) {
    return [...this.pilots.values()].filter((P) => P.group === g);
  }
  // the owner of a world who shut somebody out does not meet that person in the air either
  apart(A, B) {
    const W = this.world('');
    return !!A.pid && !!B.pid && (W.closed(A.pid, B.pid) || W.closed(B.pid, A.pid));
  }
  face(P) {
    return [P.id, P.name, P.no, P.color, P.drone];
  }
  // who is in the air of the same place: for the list from which one flies to somebody
  air(me) {
    const o = [],
      w = me ? me.w : '';
    for (const P of this.pilots.values())
      if (P.at && P !== me && P.w === w && !(me && this.apart(P, me))) {
        o.push({
          id: P.id,
          name: P.name,
          no: P.no,
          color: P.color,
          x: Math.round(P.at[0]),
          z: Math.round(P.at[2]),
          y: Math.round(P.at[1]),
          mate: me && P.group === me.group ? 1 : undefined,
        });
        if (o.length >= 40) break;
      }
    return o;
  }
  // for those who only look at a place: the drones over the land they see
  shown(v, me, w = '') {
    const o = [],
      t = this.now();
    for (const P of this.pilots.values()) {
      if (
        !P.at ||
        P.w !== w ||
        (me && this.apart(P, me)) ||
        t - P.seen > 3000 ||
        Math.abs(P.at[0] - v.x) > v.r ||
        Math.abs(P.at[2] - v.z) > v.r
      )
        continue;
      o.push([...this.face(P), ...P.at, ...P.q, ...P.v, P.thing]);
      if (o.length >= MOST) break;
    }
    return o;
  }

  // one message of a page: b.p are the points [ms of the page, x, y, z, 1 when the drone was put there anew], b.w the place it flies in. Whoever went
  // to another place, or is not let in here any more, is out of this sky with the next message
  tick(b) {
    const P = this.pilots.get(b.k),
      t = this.now();
    if (P && (place(b.w) !== P.w || !this.stays(P.pid, P.w) || !this.world(P.w))) this.bye(P.key);
    else if (P) return this.message(P, b, t);
    return { error: 'gone' };
  }
  message(P, b, t) {
    P.credit = Math.min(4000, P.credit + (t - P.seen) * 1.1);
    P.seen = t;
    if (this.byId.size > 1 && (this.swept || 0) < t - 2000) {
      this.swept = t;
      this.sweep();
    }
    const d = known(b.d, P.drone),
      u = b.u === undefined ? P.own : b.u ? 1 : 0;
    // a lap on which the drone became another one is no lap of either, and nobody changes from a car into a boat on the way
    if (P.lap && !P.thing && (d !== P.drone || u !== P.own))
      P.lap = drives(d) || drives(P.drone) ? null : { ...P.lap, side: 'own' };
    P.drone = d;
    P.own = u;
    P.armed = b.a ? 1 : 0;
    const three = (a, m) => (Array.isArray(a) && a.length === m && a.every((n) => Number.isFinite(n)) ? a : null),
      q = three(b.q, 4),
      v = three(b.v, 3);
    if (q) P.q = q.map((n) => +clamp(n, -1, 1).toFixed(3));
    if (v) P.v = v.map((n) => f2(clamp(n, -90, 90)));
    if (typeof b.g === 'string' && CODE.test(b.g) && b.g !== P.group && this.mates(b.g).length < GROUP) P.group = b.g;
    if (Number.isInteger(b.ask)) {
      const T = this.byId.get(b.ask);
      if (T && T !== P && T.w === P.w && !this.apart(P, T) && this.limit('flyask', P.id, 12, 60) && T.asks.length < 4)
        T.asks.push([P.id, P.name, P.no, P.group]);
    }
    // the thing was made anew while one sat in it: it has another number now, and the page hears it until it says so itself
    const heir = this.rides && b.n ? this.rides.heir(P, b.n) : 0,
      anew = heir && this.rides.face(heir);
    if (heir) {
      P.thing = b.n = heir;
      P.most = anew.most || FAST;
    }
    P.done = null;
    const got = [],
      why = this.sit(P, b.n) || this.drive(P, b, q && P.q);
    if (!P.thing) for (const e of Array.isArray(b.p) ? b.p.slice(0, 40) : []) this.point(P, e, t, got);
    const r = { t, every: this.every(), o: this.others(P), sum: P.sum, got, c: this.around(P) };
    if (why) r.why = why;
    else if (heir) r.anew = anew.page;
    if (P.thing && this.rides.holds(P.thing)) r.hold = 1;
    if (P.asks.length) {
      r.ask = P.asks;
      P.asks = [];
    }
    if (P.lap) r.lap = [P.lap.m, P.lap.i];
    if (P.done) r.done = P.done;
    const l = Laps.board(this, P, t);
    if (l) r.board = l;
    if (P.full) r.full = 1;
    if (this.race && P.at && !P.w) {
      const s = this.race.shown(P.at[0], P.at[2], 150, P);
      if (s) r.race = s;
    }
    return r;
  }
  // the way of a thing of a player goes on from where the thing stands, never faster than it can: what its page says beyond that it reaches later.
  // Put back on its wheels (e[4]) it stands a little way off or in its own place, nowhere else. q: how the page has turned it, nothing while it still
  // waits for the place: then the thing stays as it stands. Gives '' or the word why nobody sits in it any more
  drive(P, b, q) {
    if (!P.thing) return '';
    let at = this.rides.drives(P, P.thing) ? this.rides.at(P.thing) : null;
    for (const e of at && Array.isArray(b.p) ? b.p.slice(0, 40) : []) {
      const to = said(e, P.w);
      if (!to) continue;
      const far = Math.hypot(to[0] - at.x, to[1] - at.y, to[2] - at.z),
        dt = P.last ? clamp(e[0] - P.last.ms, 0, P.credit) : 0,
        home = Math.hypot(to[0] - at.home[0], to[1] - at.home[1], to[2] - at.home[2]) < 4,
        hop = e[4] && (home || far < HOP) && this.limit('flyjump', P.id, 40, 60),
        reach = Math.min(P.most / 2, P.reach + (P.most * dt) / 1000), // so far it can have come by now, however many points there are
        can = hop || !far ? 1 : Math.min(1, reach / far);
      P.reach = hop ? reach : reach - far * can;
      P.credit -= dt;
      const was = P.last;
      if (was && e[0] < was.ms) P.lap = null; // the clock of a page never goes back
      P.last = { ms: e[0], at: to };
      P.at = [at.x + (to[0] - at.x) * can, at.y + (to[1] - at.y) * can, at.z + (to[2] - at.z) * can].map(f2);
      if (hop || !was || (dt > 1500 && far > 1.5)) this.hopped(P, P.at);
      else if (e[0] > was.ms) this.gates(P, { ms: was.ms, at: [at.x, at.y, at.z] }, { ms: e[0], at: P.at });
      at = { ...at, x: P.at[0], y: P.at[1], z: P.at[2] };
    }
    if (!at || !this.rides.moved(P.thing, { ...at, q })) {
      this.sit(P, 0);
      return this.rides.reason(P);
    }
    const [forward, strafe, turn, lift, slide, x, y] = Array.isArray(b.h) ? b.h : [];
    this.rides.hands(P.thing, { forward, strafe, turn, lift, slide, a: x, b: y, eye: b.e });
    return '';
  }
  // put back somewhere else on a lap: it goes on only near the last gate, and no nearer to the next one than the pilot has come by flying or driving
  hopped(P, b) {
    const g = P.lap && P.lap.gates[P.lap.i - 1];
    if (!g || this.off(P, g, b) > 25 || this.off(P, this.next(P.lap), b) < P.lap.near - 0.5) P.lap = null;
  }
  next(lap) {
    return lap.gates[lap.i % lap.gates.length];
  }
  off(P, g, b) {
    return Math.hypot(b[0] - g.x, flat(this.like(P)) ? 0 : b[1] - g.y, b[2] - g.z);
  }
  // what one sits in, by its kind; a drone is anything that flies like one
  like(P) {
    return P.thing ? this.rides.like(P.thing) : P.drone;
  }
  // the table a lap belongs to: one for drones, one for drones that somebody changed, and one for each kind that drives or swims. A thing of a player is a
  // build of its own, it stands beside the usual ones of its kind
  side(P) {
    const like = this.like(P);
    return drives(like) ? (P.thing ? 'own ' : '') + like : P.thing || P.own ? 'own' : 'top';
  }
  // does somebody say that they came further than their engine can: two metres are lent for the hiccups of a clock, and paid back by the time that passes
  hurried(P, a, b, dt) {
    const v = ((drives(P.drone) ? PACE(P.drone) : FAST) * dt) / 1000;
    P.ahead = Math.min(2, P.ahead === undefined ? 2 : P.ahead) + v;
    P.ahead -= Math.hypot(b[0] - a[0], flat(P.drone) ? 0 : b[1] - a[1], b[2] - a[2]);
    if (P.ahead >= 0) return false;
    P.ahead = 2;
    return true;
  }
  point(P, e, t, got) {
    const a = P.last,
      b = said(e, P.w);
    if (!b) return;
    const ms = e[0];
    if (a && ms < a.ms) P.lap = null; // the clock of a page never goes back
    P.at = b.map(f2);
    P.last = { ms, at: b };
    if (e[4] || !a) {
      P.mute = t + 500;
      if (!this.limit('flyjump', P.id, 40, 60)) P.mute = t + 5000;
      if (e[4]) this.hopped(P, b);
      return;
    }
    const dt = ms - a.ms;
    if (!(dt > 0)) return;
    const far = Math.hypot(b[0] - a.at[0], b[1] - a.at[1], b[2] - a.at[2]);
    // nobody flies faster than a drone can, and the clock of the page does not run ahead of ours
    if (dt > P.credit || this.hurried(P, a.at, b, dt)) {
      P.lap = null;
      P.mute = t + 1500;
      return;
    }
    P.credit -= dt;
    /* a hole in the way ends the lap; who stood still over it, in a pause on a slow computer, left nothing out */ if (
      dt > 1500 &&
      far > 1.5
    ) {
      P.lap = null;
      return;
    }
    if (t < P.mute && !P.lap) return;
    if (t >= P.mute && !P.w && !drives(P.drone)) this.catch(P, a.at, b, got);
    this.gates(P, a, { ms, at: b });
  }
  catch(P, a, b, got) {
    const x0 = Math.min(a[0], b[0]) - GRAB,
      x1 = Math.max(a[0], b[0]) + GRAB,
      z0 = Math.min(a[2], b[2]) - GRAB,
      z1 = Math.max(a[2], b[2]) + GRAB;
    if (x1 - x0 > 200 || z1 - z0 > 200) return;
    for (let j = Math.max(0, Math.floor(z0) >> 5); j <= Math.min(SIDE - 1, Math.floor(z1) >> 5); j++)
      for (let i = Math.max(0, Math.floor(x0) >> 5); i <= Math.min(SIDE - 1, Math.floor(x1) >> 5); i++) {
        const k = j * SIDE + i;
        for (const c of this.coins(k))
          if (M.passed(a, b, [c[2], c[3], c[4]]) <= GRAB) {
            this.take(P, k, c[0]);
            got.push([k, c[0], c[1]]);
          }
      }
  }

  // ---------- laps ----------
  // the race track of everybody is a track for drones as well
  track(id, w) {
    return id === ROUND.id && !w ? ROUND : this.world(w).moves.get(id);
  }
  tracks(x, z, w) {
    const W = this.world(w),
      o = !w && KART.inside(x, z, 20) ? [ROUND] : [],
      i0 = Math.floor(x) >> 5,
      j0 = Math.floor(z) >> 5;
    for (let j = Math.max(0, j0 - 1); j <= Math.min(SIDE - 1, j0 + 1); j++)
      for (let i = Math.max(0, i0 - 1); i <= Math.min(SIDE - 1, i0 + 1); i++) {
        const r = W.regs.get(j * SIDE + i);
        if (r) for (const m of r.moves) if (m.track) o.push(m);
      }
    return o;
  }
  gates(P, a, b) {
    const like = this.like(P),
      low = flat(like),
      // a track with a road of its own is driven in its race (race.js); on the others comes who may
      near = this.tracks(b.at[0], b.at[2], P.w).filter(
        (m) => !drives(like) || (!m.track.race && (!m.track.also || m.track.also.includes(like))),
      );
    if (P.lap) {
      const m = this.track(P.lap.m, P.w);
      if (!m || !m.track || m.track.sig !== P.lap.sig || b.ms - P.lap.t0 > LONG || left(P.lap.gates, P.lap.i, b.at))
        P.lap = null;
    }
    for (let g = 0, from = -1; g < 6; g++) {
      // the first gate that this piece of the way goes through after the one before
      let k = 2,
        m = null,
        i = -1;
      const look = (mv, n) => {
        const h = M.through(mv.track.gates[n], a.at, b.at, 0.15, low);
        if (h >= 0 && h > from && h < k) {
          k = h;
          m = mv;
          i = n;
        }
      };
      const lap = P.lap,
        own = lap && near.find((e) => e.id === lap.m);
      if (own && lap.i < lap.gates.length) look(own, lap.i);
      for (const e of near) if (!(e === own && lap.i === 0)) look(e, 0);
      if (!m) {
        if (lap) lap.near = Math.min(lap.near, this.off(P, this.next(lap), b.at));
        return;
      }
      from = k;
      const at = a.ms + (b.ms - a.ms) * k,
        n = m.track.gates.length;
      if (lap && m.id === lap.m && i === lap.i && i > 0) {
        lap.i++;
        lap.near = this.off(P, this.next(lap), [lap.gates[i].x, lap.gates[i].y, lap.gates[i].z]);
        if (m.track.line && lap.i === n) {
          this.finish(P, m, at - lap.t0, lap);
          P.lap = null;
        }
        continue;
      }
      if (lap && m.id === lap.m && lap.i === n) this.finish(P, m, at - lap.t0, lap);
      P.lap = { m: m.id, sig: m.track.sig, gates: m.track.gates, i: 1, t0: at, since: this.now(), side: this.side(P) };
      const g0 = m.track.gates[0];
      P.lap.near = this.off(P, this.next(P.lap), [g0.x, g0.y, g0.z]);
    }
  }
  finish(P, m, ms, lap) {
    ms = Math.round(Math.max(ms, (this.now() - lap.since) * 0.8 - 1500));
    if (!(ms > 500)) return;
    const id = way(m.track.sig, P.w),
      side = lap.side,
      like = this.like(P),
      mine = id + side,
      before = P.best.get(mine) || 0;
    if (!before || ms < before) P.best.set(mine, ms);
    let rank = 0,
      T = this.laps.get(id);
    // the table keeps the best lap of every player and says which drone it was; who has no name yet flies for the clock only. Drones that
    // were changed (stronger, lighter air, another gravity: the page of the pilot says so) race among themselves, in a table of their own
    if (P.who) {
      if (!T) this.laps.set(id, (T = { top: [] }));
      let l = T[side] || [];
      const was = l.find((e) => e[0] === P.who);
      if (!was || ms < was[2]) {
        l = l.filter((e) => e !== was);
        l.push([P.who, P.name, ms, this.now(), drives(like) ? like : P.drone]);
        l.sort((a, b) => a[2] - b[2]);
        l.length = Math.min(l.length, TOP);
        T[side] = l;
        this.listed.delete(P.w);
        this.keep('t:', id, () => T);
      }
      rank = l.findIndex((e) => e[0] === P.who && e[2] === ms) + 1;
    }
    P.done = [m.id, ms, before && before < ms ? before : ms, rank, side.startsWith('own') ? 1 : 0];
    Laps.flown(P, m, ms, side, this.now());
  }
  best(sig, side = 'top', w = '') {
    const T = this.laps.get(way(sig, w));
    return (T && T[side]) || [];
  }
  // for the list of tracks: the best ones in a drone, the best build of a player, and the best one of each kind that drives or swims
  records(track, w = '') {
    const row = (e) => [e[1], e[2], e[4] || ''],
      rode = {};
    for (const k of Object.keys(RIDES)) {
      const l = this.best(track.sig, k, w);
      if (l.length) rode[k] = row(l[0]);
    }
    return {
      best: this.best(track.sig, 'top', w).slice(0, 3).map(row),
      own: this.best(track.sig, 'own', w).slice(0, 1).map(row),
      rode,
      race: track.race,
      also: track.also,
    };
  }

  // ---------- what a pilot sees ----------
  others(P) {
    const o = [],
      t = this.now();
    if (!P.at) return o;
    for (const Q of this.pilots.values()) {
      if (Q === P || !Q.at || Q.w !== P.w || this.apart(P, Q)) continue;
      const far = Math.hypot(Q.at[0] - P.at[0], Q.at[2] - P.at[2]),
        mate = Q.group === P.group;
      if (far > SEE && !mate) continue;
      o.push([
        far - (mate ? 1e6 : 0),
        [
          ...this.face(Q),
          ...Q.at,
          ...Q.q,
          ...Q.v,
          mate ? 1 : 0,
          t - Q.seen,
          Q.armed,
          Q.trip[0] * VALUE[0] + Q.trip[1] * VALUE[1] + Q.trip[2] * VALUE[2],
          Q.thing,
        ],
      ]);
    }
    return o
      .sort((a, b) => a[0] - b[0])
      .slice(0, MOST)
      .map((e) => e[1]);
  }
  // the plots around whose coins the page does not know yet, the nearest first and a few at a time
  around(P) {
    if (!P.at || P.w || P.thing || drives(P.drone)) return [];
    const [x, , z] = P.at,
      l = [];
    for (let j = Math.max(0, Math.floor(z - AREA) >> 5); j <= Math.min(SIDE - 1, Math.floor(z + AREA) >> 5); j++)
      for (let i = Math.max(0, Math.floor(x - AREA) >> 5); i <= Math.min(SIDE - 1, Math.floor(x + AREA) >> 5); i++)
        l.push([Math.hypot(i * 32 + 16 - x, j * 32 + 16 - z), j * SIDE + i]);
    const here = new Set(l.map((e) => e[1])),
      o = [];
    for (const k of P.has.keys())
      if (!here.has(k)) {
        const i = k % SIDE,
          j = (k / SIDE) | 0;
        if (Math.hypot(i * 32 + 16 - x, j * 32 + 16 - z) > AREA + 70) P.has.delete(k);
      }
    for (const [, k] of l.sort((a, b) => a[0] - b[0])) {
      const s = this.sign(k);
      if (P.has.get(k) === s) continue;
      P.has.set(k, s);
      o.push([k, this.coins(k)]);
      if (o.length >= NEW) break;
    }
    return o;
  }

  // ---------- lists for the window before the flight ----------
  // one track in the list. n: the number of the world it stands in
  card(m, w, by = '', n = 0) {
    const { name, gates, way } = m.track,
      { x, y, z, turn } = gates[0];
    return {
      m: m.id,
      was: m.was, // a link may hold a number that it had before
      name,
      by,
      n,
      x,
      y,
      z,
      turn,
      gates: gates.length,
      way,
      ...this.records(m.track, w),
    };
  }
  // g: the code of the link that this page was opened with, so that it can say whether that friend is in the air. w: the place where the page is
  list(x, z, me, g, w = '') {
    const W = this.world(w),
      t = this.now();
    this.sweep();
    let l = this.listed.get(w);
    if (!l || t - l.at > 4000) {
      const tr = [];
      for (const m of W.moves.values()) {
        const p = m.track && W.players.get(m.p),
          h = p && W.players.get(m.in || m.p);
        if (h) tr.push(this.card(m, w, p.name, h.plot + 1));
      }
      const top = [...this.sums]
        .map(([p, s]) => [p, s[0] * VALUE[0] + s[1] * VALUE[1] + s[2] * VALUE[2]])
        .filter((e) => e[1] > 0 && W.players.has(e[0]))
        .sort((a, b) => b[1] - a[1])
        .slice(0, TOP)
        .map(([p, n]) => [W.players.get(p).name, n]);
      for (const [k, e] of this.listed) if (t - e.at > 4000) this.listed.delete(k);
      this.listed.set(w, (l = { at: t, tr, top }));
    }
    const far = (e) => Math.hypot(e.x - x, e.z - z),
      all = w ? [...l.tr] : [this.card(ROUND, w), ...l.tr];
    return {
      air: this.air({ pid: me ? me.id : '', group: CODE.test(g || '') ? g : null, w }),
      top: l.top,
      tracks: all.sort((a, b) => far(a) - far(b)).slice(0, 30),
      sum: me && !me.guest ? this.sums.get(me.id) || [0, 0, 0] : undefined,
    };
  }
}
module.exports = { Fly, VALUE, BACK, CEILING };
