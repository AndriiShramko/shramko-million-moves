// One living world. The server is the only judge: it keeps the secrets (where things are hidden) and moves everything by the same laws.
// What people wrote runs only in cages (cage.js). This file never evaluates anybody's text.
'use strict';
const { join } = require('./join.js');
const { L, clamp, d2, f1, looks } = require('./laws.js'),
  { Folk, COLORS } = require('./folk.js'),
  { Lands } = require('./lands.js'),
  { Cells, Field, base, lvOf, ci, xOf, zOf, plotXY, SIDE, W, H } = require('./cells.js'),
  { Near, NOTHING } = require('./near.js'),
  { View } = require('./view.js'),
  { Fields } = require('./fields.js'),
  { Orders } = require('./world/orders.js'),
  { Minds } = require('./world/minds.js'),
  { Treasures } = require('./world/treasures.js'),
  { Build } = require('./world/build.js'),
  { Make, wrap } = require('./world/make.js'),
  { Paths } = require('./world/paths.js'),
  { door } = require('./splat.js');
const DT = L.DT,
  AT = Symbol.for('mm.at');
let births = 0; // how many places were made since the server began
const HERO_LOOK = (c) => [
  [-0.16, 0, 0, 0.2, 0.5, 0.24, '#3b3f4a', 'step'],
  [0.16, 0, 0, 0.2, 0.5, 0.24, '#3b3f4a', 'step'],
  [0, 0.5, 0, 0.62, 0.6, 0.4, c],
  [0, 1.1, 0, 0.46, 0.44, 0.44, '#f0c39a'],
  [0, 1.5, 0, 0.5, 0.16, 0.48, c],
  [0, 1.24, 0.23, 0.3, 0.08, 0.04, '#22252c'],
  [0.46, 0.45, 0.1, 0.08, 0.9, 0.08, '#8a5a2b'],
  [0.46, 0.2, 0.1, 0.22, 0.34, 0.06, '#c9ccd4'],
];
const CHEST = [
  [0, 0, 0, 0.7, 0.42, 0.5, '#c98a2b'],
  [0, 0.42, 0, 0.74, 0.2, 0.54, '#e0a63a'],
  [0, 0.3, 0.27, 0.16, 0.18, 0.06, '#fff2b0', 'glow'],
];

class World {
  // folk: the people of the whole game (folk.js). id: which place this is, '' is the common land. spaces: all places of the game (spaces.js)
  constructor(opt = {}) {
    this.folk = opt.folk || new Folk(opt);
    this.id = opt.id || '';
    this.spaces = opt.spaces || null;
    // plots, looks and numbers of things begin anew with every birth of a place: a page that knows another run draws everything anew
    this.run = this.folk.runId + (this.id ? `-${this.id}-${++births}` : '');
    this.players = this.folk.players;
    this.rand = this.folk.rand;
    this.now = this.folk.now;
    this.t = 0;
    this.tick = 0;
    this.mv = 1;
    this.vt = 0;
    this.start = [L.WELL[0], L.WELL[1] + 3]; // where somebody without a yard stands at first
    this.budget = 12;
    this.asks = [];
    this.laws = new Map();
    this.calls = new Map();
    this.gave = new Map();
    this.came = new Map();
    this.moves = new Map();
    /* the races of players by the address that stays when the maker changes them */ this.races = new Map();
    this.heirs = new Map(); // the old number of a move that was made anew -> the one it has today (heirs.js)
    this.units = new Map();
    this.cages = new Map();
    this.books = new Map();
    this.acres = new Map(); // the fields of all players by their name (fields.js)
    // the plots with something on them, the net of cells, and the short lists of what needs a look by the clock, asleep or not (near.js)
    this.regs = new Map();
    this.net = new Map();
    this.awake = new Set();
    this.here = new Map();
    this.loose = new Set();
    this.downs = new Set();
    this.riding = new Set();
    this.felt = new Set();
    this.unfit = new Set();
    this.pics = new Set();
    this.picB = 0;
    this.low = 0;
    this.far = 5;
    this.defs = [];
    this.events = [];
    this.shots = [];
    this.said = [];
    // floors and walls of the whole land, kept by plots (cells.js); the walls that lie in ruins and when they stand again
    this.blocks = new Map();
    this.bk = -1;
    this.bb = undefined;
    this.floor = new Field(this, 'floor');
    this.cellOf = new Field(this, 'made');
    this.broken = new Map();
    this.q = new Map();
    this.cost = { think: 0, step: 0 };
    this.homes = 0; // so many yards have an owner (near.js:seat)
    this.marks = []; // the last number of an event before each of the last steps (view.js:since)
  }
  get day() {
    return (this.t % L.DAY) / L.DAY;
  }
  get night() {
    return this.day > L.NIGHT_FROM;
  }
  // every event knows its place, so that a page hears only of what is near it
  ev(type, o, at) {
    const e = Object.assign({ n: ++this.folk.seq, t: f1(this.t), type }, o),
      u = at || (e.id !== undefined && this.units.get(e.id));
    if (this.id) e.place = this.id;
    e[AT] = e.x !== undefined ? [e.x, e.z] : u ? [u.x, u.z] : null;
    this.events.push(e);
    if (this.events.length > 3000) this.events.splice(0, 1000);
    return e;
  }
  // news are events that also stay in the list of what happened
  news(type, o) {
    const h = o.p && this.players.get(o.p),
      e = Object.assign({ at: this.now() }, this.ev(type, Object.assign({ news: 1 }, o), this.body(h)));
    this.folk.tell(e);
    return e;
  }

  // ---------- people ----------
  // somebody new comes to live on the common land, or a guest who only looks around
  join(o) {
    const p = this.folk.person(o);
    if (!p.guest) {
      // a saved player comes back to the same plot
      const n = this.whose(o.plot) === '' ? o.plot : this.freePlot(!!o.village);
      if (n < 0) return null;
      const q = this.seat(p, n);
      p.plot = n;
      p.treasure = {
        name: 'treasure chest',
        look: CHEST,
        state: 'safe',
        x: q.x,
        z: q.z,
        value: 0,
        since: 0,
        in: 0,
        hand: 0,
        off: [0, 0],
      };
    }
    this.folk.enter(p);
    if (!p.npc) this.hero(p);
    if (!p.npc && !o.quiet) {
      this.touch(p);
      this.news(p.guest ? 'visit' : 'join', { p: p.id, who: p.name });
    }
    return p;
  }
  // a saved player comes back as they were, to the same plot
  restore(q) {
    const p = Object.assign({}, q);
    delete p.inside;
    this.folk.enter(p);
    // whoever is in an inner world stands there and not here (spaces.js)
    const n = this.whose(p.plot) === '' ? p.plot : this.freePlot(false);
    if (n < 0) return null;
    const r = this.seat(p, n),
      T = p.treasure;
    p.plot = n;
    if (T && T.state === 'safe') {
      T.x = r.x;
      T.z = r.z;
    }
    if (!p.place) this.hero(p);
    if (T) this.post(p);
    return p;
  }
  // the owner of a plot by its number, '' when it is free
  whose(n) {
    if (!Number.isInteger(n) || n < 0 || n >= SIDE * SIDE) return null;
    const [i, j] = plotXY(n),
      r = this.regs.get(j * SIDE + i);
    return r ? r.owner : '';
  }
  home(p) {
    const r = this.homeOf(p);
    return r ? [r.x, r.z] : this.start.slice();
  }

  // ---------- the door of an inner world, for things ----------
  // may this player be here now? The door itself is in spaces.js
  welcome(pid) {
    return !this.id || !this.spaces || this.spaces.may(this.players.get(pid), this.id);
  }
  // Who acts in this step. A thing whose maker may not be here now stands still until they may come in again: it does not think, walk, work, speak or
  // write, and its field is off. People and what they carry are not things that act
  awakes(us) {
    if (!this.id) return us;
    const may = new Map();
    return us.filter((u) => {
      if (u.hero || u.T.item) return true;
      if (!may.has(u.p)) may.set(u.p, this.welcome(u.p));
      if (may.get(u.p)) return true;
      u.act = {};
      u.heard = NOTHING;
      u.path = null;
      u.sp = u.rise = 0;
      return false;
    });
  }
  // What happens here is written only to people who may be here now, so nobody hears from an inner world through the things in it. A letter that a
  // person writes with their own hand is no such thing (tell, orders.js)
  write(p, type, o) {
    if (p && this.welcome(p.id)) this.folk.inbox(p, type, o);
  }
  // the own person of a player may look like anything, as big as a dragon: only the picture changes, the strength stays
  wear(p, a) {
    const u = this.body(p);
    if (!u) return { error: 'There is no person to dress.' };
    if (this.t - (p.woreAt || -9) < 3) return { error: 'wear: wait 3 seconds between two looks' };
    const l = a
      ? looks(a, 200).map((b) =>
          [
            clamp(b[0], -8, 8),
            clamp(b[1], -2, 40),
            clamp(b[2], -8, 8),
            Math.min(b[3], 16),
            Math.min(b[4], 40),
            Math.min(b[5], 16),
          ].concat(b.slice(6)),
        )
      : [];
    if (a && !l.length)
      return {
        error:
          'wear needs a look: a list of boxes [x, y, z, width, height, depth, "#rrggbb", motion], or null for the usual look',
      };
    p.woreAt = this.t;
    this.dress(p, l);
    this.touch(p);
    return { ok: true, boxes: l.length };
  }
  // l: a look as wear made it, or nothing for the usual one
  dress(p, l) {
    if (l && l.length) p.look = l;
    else delete p.look;
    this.folk.marked.add(p.id);
    const u = this.body(p);
    if (!u) return;
    const T = Object.assign({}, u.T, { look: p.look || HERO_LOOK(p.color) });
    this.undef(u.T);
    this.def(T);
    u.T = T;
    this.stir(u.reg);
  }
  hero(p) {
    const h = door(this) || this.home(p),
      T = {
        kind: 'person',
        name: p.name,
        look: p.look && p.look.length ? p.look : HERO_LOOK(p.color),
        poses: {},
        hp: L.HERO.hp,
        speed: L.HERO.speed,
        sight: L.HERO.sight,
        hit: null,
        shot: null,
        field: null,
        flies: false,
        solid: false,
        gate: false,
        hide: 0,
        digs: true,
        nose: 0,
        work: 0,
        carries: true,
        keeps: false,
        item: false,
        tags: ['person'],
        ext: 0.5,
        each: 0,
        from: '',
        makes: null,
        soft: false,
        blocks: false,
        dyn: true,
        thinks: false,
        lv: 0,
        up: 0,
      };
    this.def(T);
    const u = this.put(
      T,
      p,
      h[0] + 1.5 + (p.guest ? this.rand() * 6 - 3 : 0),
      h[1] + 2 + (p.guest ? this.rand() * 3 : 0),
      null,
    );
    u.hero = true;
    u.queue = [];
    this.book(p.id).body = u.id;
    this.ashore(u);
    return u;
  }
  // in an inner world a wall or a sea may lie where somebody stands now: then they stand in its middle, which nothing covers (landing, cells.js)
  ashore(u) {
    if (!this.id || !u || this.free(u.x, u.z, u.lv)) return;
    Object.assign(u, { x: this.start[0] + 0.5, z: this.start[1] - 2.5, lv: 0, path: null, rise: 0 });
    this.settle(u);
  }
  // somebody comes in: from now on their own little person stands here
  come(p) {
    const old = this.body(p),
      u = old || this.hero(p);
    this.touch(p);
    if (!old && this.id) this.event(this.id, 'enter', u);
    return u;
  }
  // and goes out again. What they have built here stays
  go(p) {
    const u = this.body(p);
    if (!u) return;
    if (this.id) this.event(this.id, 'leave', u);
    this.undef(u.T);
    this.drop(u);
    this.book(p.id).body = 0;
    this.here.delete(p.id);
  }
  // all that somebody has in this place goes. Who leaves the game leaves every place (spaces.js)
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    const b = this.book(id);
    for (const m of [...b.moves].concat(this.lands(p).flatMap((r) => r.moves))) this.remove(m.id, true);
    this.calls.delete(id);
    for (const u of [...b.units]) {
      if (u.hero) this.undef(u.T);
      this.drop(u);
    }
    if (p.treasure) this.unpost(p);
    this.vacate(p);
    this.here.delete(id);
    this.books.delete(id);
    this.folk.unbooked(id, this.id);
    this.laws.delete(id);
    const c = this.cages.get(id);
    if (c) {
      c.kill();
      this.cages.delete(id);
    }
  }
  used(p) {
    let c = 0;
    for (const m of this.book(p.id).moves) c += m.cost;
    return c;
  }
  labour1(u) {
    // true while there is something to build
    const s = this.site(u);
    if (!s) return false;
    const d = u.lv === s.b.lv ? d2(u.x, u.z, s.x, s.z) : 99,
      m = this.moves.get(u.m);
    if (d > 1.9) this.route(u, s.x, s.z, s.b.lv, u.T.speed * (1 - u.slow));
    else {
      u.sp = 0;
      this.turn(u, s.x, s.z);
    }
    if (
      d > 2.6 &&
      this.t - s.t < (u.shut && u.path && !u.path.length && u.goal && d2(u.goal[0], u.goal[1], s.x, s.z) < 1.5 ? 2 : 9)
    )
      return true;
    u.work += u.T.work * DT;
    if (u.work < 1) return true;
    u.work = 0;
    s.b.done.add(s.i);
    m.todo--;
    this.lay(m, s.b, s.b.cells[s.i]);
    this.stir(m.reg, true);
    this.ev('lay', { id: u.id, x: s.x, z: s.z, k: s.b.kind });
    u.last = 'built';
    if (!m.todo) this.write(this.players.get(u.p), 'built', { what: m.name });
    return true;
  }
  // a building with strength stands on this cell; what is free takes no ground from anybody
  hard1(s) {
    const q = s && this.units.get(s);
    return !!q && !q.T.soft;
  }

  // ---------- strength ----------
  hurt(u, n, by) {
    if (u.out || n <= 0 || u.aboard || u.T.item || u.T.soft || (by && !this.fight(by, u))) return;
    if (by && this.t - (by.hitAt || -9) > 2) {
      by.hitAt = this.t;
      this.event(u.land, 'hit', by, { what: u.T.name });
    }
    u.hp -= n;
    u.hurtAt = this.t;
    if (u.hp > 0) return;
    u.hp = 0;
    u.out = this.t + (u.hero ? 12 : u.T.speed ? L.MEND : L.MEND * 2);
    if (u.carry) this.letGo(u);
    this.downs.add(u);
    if (u.ride) {
      u.ride = 0;
      u.hi = 0;
    }
    if (!u.live) this.stir(u.reg, true);
    this.ev('out', { id: u.id, by: by ? by.id : 0, x: f1(u.x), z: f1(u.z) });
    if (u.hides) for (const id of [...u.hides]) this.surface(this.players.get(id), u.T.name + ' was knocked out');
    const me = this.players.get(u.p),
      he = by && this.players.get(by.p);
    if (me && he && me !== he) {
      this.write(me, 'out', { what: u.hero ? 'your person' : u.T.name, who: he.name, by: by.T.name });
      if (this.folk.kind) this.folk.kind.rough(he, me, u.land, 'out');
    }
    if (u.hero) u.queue = [];
  }
  harm(c, n, by) {
    const q = this.cellOf.get(c),
      h = this.wallAt(c);
    if (!(h > 0) || !q || n <= 0) return;
    if (by && this.closed((this.moves.get(q.m) || {}).p, by.p)) return;
    this.setWall(c, Math.max(0, h - n));
    if (h - n > 0) return;
    const x = xOf(c),
      z = zOf(c);
    this.broken.delete(c);
    this.broken.set(c, [this.t + L.HEAL_WALL, q.hp]);
    this.stir(this.regAt(x, z), true);
    this.ev('crash', { x: x + 0.5, z: z + 0.5, l: lvOf(c) });
    const m = this.moves.get(q.m),
      me = m && this.players.get(m.p);
    if (me && by && by.p !== me.id) {
      this.write(me, 'wall', { who: (this.players.get(by.p) || {}).name || '', by: by.T.name });
      if (this.folk.kind) this.folk.kind.rough(this.players.get(by.p), me, this.ownerAt(x, z), 'wall');
    }
  }
  peace(x, z) {
    return !this.id && d2(x, z, L.WELL[0], L.WELL[1]) < L.PEACE;
  }
  find(q) {
    const id = typeof q === 'number' ? q : q && typeof q === 'object' ? Number(q.id) : NaN,
      u = this.units.get(id);
    return u && !u.out ? u : null;
  }

  // ---------- one tick ----------
  step() {
    // only what moves or thinks in the plots that are awake is touched; the land that sleeps costs nothing
    const T0 = performance.now();
    this.t += DT;
    this.tick++;
    this.sought = 0;
    this.budget = clamp(12 + (this.awake.size >> 2), 12, 40);
    this.share = Math.max(2, Math.ceil(24 / (this.awake.size || 1)));
    this.served();
    for (const u of this.downs) if (this.t > u.out) this.mend(u);
    if (this.tick % 5 === 1) this.drowse();
    if (this.beings && this.tick % 5 === 3) this.beings.step();
    const all = [];
    for (const r of this.awake) for (const u of r.act) all.push(u);
    const us = this.awakes(all);
    if (this.tick % 3 === 0) this.fields(us);
    if (this.tick % 5 === 0) {
      this.upkeep(us);
      this.fits(us);
    }
    this.cross(us);
    if (this.tick % 2 === 0) {
      const t1 = performance.now();
      this.think(us);
      this.cost.think += performance.now() - t1;
    }
    for (const u of us) {
      if (u.out || !this.units.has(u.id)) continue;
      if (u.T.item) {
        if (u.by) {
          const q = this.units.get(u.by);
          if (q && q.carry === u.id) {
            u.x = q.x;
            u.z = q.z;
            u.lv = q.lv;
            this.settle(u);
          } else u.by = 0;
        }
        continue;
      }
      if (u.T.speed) {
        this.act(u);
        if (u.reg) this.settle(u);
      }
    }
    if (this.shots.length) {
      const l = this.shots.filter((s) => this.t >= s.at);
      if (l.length) {
        this.shots = this.shots.filter((s) => this.t < s.at);
        for (const s of l) this.land(s);
      }
    }
    const ms = performance.now() - T0;
    this.cost.step += ms;
    this.cost.max = Math.max(this.cost.max || 0, ms);
    this.cost.late = Math.max(this.cost.late || 0, ms);
  }
  land(s) {
    const by = s.by;
    if (s.cell >= 0) this.harm(s.cell, s.S.power, by);
    if (s.S.splash) {
      for (const e of this.near(s.x, s.z, s.S.splash + 7, s.lv))
        if (!e.out && !this.folk.friendly(e.p, by.p) && !e.calm && !this.peace(e.x, e.z)) {
          const d = Math.max(0, d2(e.x, e.z, s.x, s.z) - e.T.ext * 0.5);
          if (d < s.S.splash) this.hurt(e, s.S.power * (1 - (d / s.S.splash) * 0.6), by);
        }
      const q = Math.ceil(s.S.splash);
      for (let z = -q; z <= q; z++)
        for (let x = -q; x <= q; x++)
          if (Math.hypot(x, z) < s.S.splash) {
            const c = ci(s.x + x, s.z + z, s.lv),
              o = this.cellOf.get(c),
              m = o && this.moves.get(o.m);
            if (!m || m.p !== by.p) this.harm(c, s.S.power * 0.5, by);
          }
      this.ev('boom', { x: f1(s.x), z: f1(s.z), r: s.S.splash, l: s.lv });
    } else if (s.to && s.cell < 0) {
      const e = this.units.get(s.to);
      if (e && !e.out && e.lv === s.lv && d2(e.x, e.z, s.x, s.z) < 1.6 + e.T.ext && !this.peace(e.x, e.z) && !e.calm)
        this.hurt(e, s.S.power, by);
    }
  }
  mend(u) {
    const m = u.T.from && this.moves.get(u.m),
      src = m && [...m.us].find((q) => q.T.kind === u.T.from);
    if (src && src.out) {
      u.out = this.t + 5;
      return;
    }
    this.downs.delete(u);
    u.out = 0;
    u.hp = u.T.hp;
    u.path = null;
    if (!u.live) this.stir(u.reg, true);
    if (u.hero) {
      const h = this.home(this.players.get(u.p));
      u.x = h[0] + 1.5;
      u.z = h[1] + 2;
      u.lv = 0;
      u.ride = 0;
      u.hi = 0;
      u.rise = 0;
    } else if (u.T.speed) {
      [u.x, u.z] = src ? [src.x, src.z + src.T.ext + 1.2] : u.base;
      u.lv = src ? src.lv : u.blv;
    }
    this.settle(u);
    this.ev('back', { id: u.id });
  }
  fields(us) {
    const dt = DT * 3,
      src = [],
      felt = this.felt;
    for (const e of felt) {
      e.slow = 0;
      e.fear = null;
      e.calm = 0;
      e.veil = 0;
      e.fog = 0;
      e.shown = 0;
      e.lift = 0;
    }
    felt.clear();
    for (const u of us) if (u.hero) u.lift = this.wings(u) ? 1 : 0;
    for (const r of this.awake) for (const u of r.src) if (!u.out && this.welcome(u.p)) src.push(u);
    for (const u of src)
      if (u.T.field.calm)
        for (const e of this.near(u.x, u.z, u.T.field.r, u.lv))
          if (e.reg.on && d2(u.x, u.z, e.x, e.z) < u.T.field.r) {
            e.calm = 1;
            felt.add(e);
          }
    for (const u of src) {
      const f = u.T.field;
      for (const e of this.near(u.x, u.z, f.r + 6, u.lv)) {
        if (e === u || e.out || e.T.item || !e.reg || !e.reg.on) continue;
        const d = d2(u.x, u.z, e.x, e.z);
        if (d > f.r + (e.T.speed ? 0 : e.T.ext * 0.4)) continue;
        felt.add(e);
        if (f.lift && e.T.speed) e.lift = 1;
        if (this.folk.friendly(e.p, u.p)) {
          if (f.heal) e.hp = Math.min(e.T.hp, e.hp + f.heal * dt);
          if (f.hide) e.veil = Math.max(e.veil, f.hide);
          if (!f.friends) continue;
        }
        if (f.muddle) e.fog = Math.max(e.fog, f.muddle);
        if (f.show) e.shown = 1;
        if (this.peace(e.x, e.z)) continue;
        if (f.hurt && !e.calm) this.hurt(e, f.hurt * dt, u);
        if (!e.T.speed) continue;
        e.slow = Math.max(e.slow, f.slow);
        if ((f.fear || f.push) && !this.fight(u, e)) continue;
        if (f.fear)
          e.fear = [
            clamp(e.x + ((e.x - u.x) / (d || 1)) * 9, 2, W - 2),
            clamp(e.z + ((e.z - u.z) / (d || 1)) * 9, 2, H - 2),
          ];
        if (f.push && d > 0.6) {
          const nx = clamp(e.x + ((e.x - u.x) / d) * f.push * dt, 1.5, W - 1.5),
            nz = clamp(e.z + ((e.z - u.z) / d) * f.push * dt, 1.5, H - 1.5);
          if ((e.T.flies && e.lv >= 0) || this.pass(ci(nx, nz, e.lv), e)) {
            e.x = nx;
            e.z = nz;
            this.settle(e);
          }
        }
      }
    }
  }
  upkeep(us) {
    for (const [c, q] of this.broken) {
      if (this.t <= q[0]) break;
      this.broken.delete(c);
      if (this.cellOf.has(c)) {
        this.setWall(c, q[1]);
        this.stir(this.regAt(xOf(c), zOf(c)), true);
      }
    }
    for (const id of [...this.loose]) {
      const p = this.players.get(id),
        T = p && p.treasure;
      if (!T) continue;
      if (T.state === 'ground' && this.t > T.loose) {
        this.safe(p);
        if (this.luck) this.luck(p, null);
        T.value = Math.floor(this.grown(T) / 2);
        this.news('home', { p: p.id, who: p.name, what: T.name });
      }
      if (T.state === 'hand') {
        const u = this.units.get(T.hand);
        if (!u || u.out || u.carry !== -1 || u.loot !== p.id) this.open(p, T.x, T.z, T.lv);
        else {
          T.x = u.x;
          T.z = u.z;
          T.lv = u.lv;
        }
      }
    }
    // who has no floor under the feet comes down a level, and up a level from inside the rock
    if (this.q.size > 20000) this.q.clear();
    for (const u of us) {
      if (!this.units.has(u.id)) continue;
      if (
        u.lv &&
        (u.T.speed || u.T.item) &&
        !u.by &&
        !u.out &&
        !(u.lv > 0 && (u.T.flies || u.lift)) &&
        !this.realAt(ci(u.x, u.z, u.lv)) &&
        !this.athome(u) &&
        !u.ride
      ) {
        u.lv += u.lv > 0 ? -1 : 1;
        u.path = null;
        u.rise = 0;
        u.last = 'fell: there is no floor here';
        this.settle(u);
      }
    }
    for (const u of us) {
      if (u.heard.length) u.heard = u.heard.filter((h) => this.t - h.t < 12);
      const m = u.T.makes;
      if (!m || u.out || this.t < u.mk || !this.units.has(u.id)) continue;
      u.mk = this.t + m.every;
      const K = this.moves.get(u.m),
        T = K && K.types[m.kind];
      if (!T || u.kids >= m.max || !this.room(u.p)) continue;
      for (let k = 0; k < 20; k++) {
        const a = this.rand() * 6.28,
          r = u.T.ext + 0.8 + k * 0.1,
          x = u.x + Math.cos(a) * r,
          z = u.z + Math.sin(a) * r,
          o = this.players.get(u.p),
          h = T.solid && this.ground(K),
          Y = h && this.reach(T);
        if (
          h
            ? Math.abs(x - h[0]) <= Y[0] && Math.abs(z - h[1]) <= Y[1] && this.roomy(x, z, T, h, u.lv)
            : this.free(x, z, u.lv)
        ) {
          this.born(T, o, x, z, K, u.lv, u);
          break;
        }
      }
    }
  }
  // the things of all places together
  crowd() {
    return this.spaces ? this.spaces.crowd() : this.units.size;
  }
  room(pid) {
    return this.crowd() < L.MAX_THINGS && this.book(pid).alive < this.bounds(this.players.get(pid)).alive;
  }
  born(T, o, x, z, m, lv, by) {
    return this.put(T, o, x, z, m, lv, by);
  }
  // so that a thousand free things of one player can not fill the air with words and sparks
  quota(pid, k, max, sec) {
    const key = pid + k,
      q = this.q.get(key);
    if (!q || this.t - q[0] > sec) {
      this.q.set(key, [this.t, 1]);
      return true;
    }
    return ++q[1] <= max;
  }

  // ---------- what the browser gets ----------
  // one thing in one line; the last three (size, colour, words over it) only when a program changed them
  row(q) {
    const sz = q.fit ? q.size * q.fit : q.size,
      r = [
        q.id,
        Math.round(q.x * 20),
        Math.round(q.z * 20),
        Math.round((q.face === undefined ? q.a : q.face) * 20),
        Math.round((q.hp / q.T.hp) * 100),
        q.T.def,
        q.out ? 1 : q.lift ? 4 : q.busy ? 2 : q.sp > 0 ? 3 : 0,
        q.carry === -1 ? -1 : q.carry && this.units.has(q.carry) ? this.units.get(q.carry).T.def : 0,
        q.pose || 0,
        q.p,
        q.rise && q.riseDir
          ? +(q.lv + q.riseDir * clamp((this.t - q.rise0) / Math.max(0.2, q.rise - q.rise0), 0, 1)).toFixed(2)
          : q.lv,
      ];
    const tilt = q.hi || q.roll || q.lean;
    if (sz !== 1 || q.tint || q.label || q.ride || tilt)
      r.push(Math.max(1, Math.round(sz * 10)), q.tint || 0, q.label || 0);
    if (q.ride || tilt) r.push(q.ride || 0);
    if (tilt) r.push(Math.round((q.hi || 0) * 10), q.roll || 0, q.lean || 0);
    return r;
  }
  // the rest, plot by plot for a page that looks at a part of the land, is in view.js
  // a move that must be written to the disk again: a part of it was taken away or painted
  dirty(m) {
    if (this.keep) this.keep(m);
  }
}
join(World, Cells, Near, Lands, View, Fields, Paths, Make, Build, Treasures, Minds, Orders);
module.exports = { World, wrap, COLORS, base, lvOf, ci, AT };
