// One living world. The server is the only judge: it keeps the secrets (where things are hidden) and moves everything by the same laws.
// What people wrote runs only in cages (cage.js). This file never evaluates anybody's text.
'use strict';
const { L, bare, clamp, d2, f1, num, color, lev, text, tune, looks, pt } = require('./laws.js');
const FACE = bare({
  south: 0,
  east: +(Math.PI / 2).toFixed(3),
  north: +Math.PI.toFixed(3),
  west: +(Math.PI * 1.5).toFixed(3),
});
const { Names } = require('./bin.js'),
  { Lands } = require('./lands.js'),
  { Cells, Field, base, lvOf, ci, xOf, zOf, plotXY, SIDE, W, H, LV } = require('./cells.js'),
  { Near, NOTHING } = require('./near.js'),
  { View } = require('./view.js'),
  { Fields } = require('./fields.js'),
  { Treasures } = require('./world/treasures.js'),
  { Build } = require('./world/build.js'),
  { Make, wrap } = require('./world/make.js'),
  { Paths } = require('./world/paths.js');
const DT = L.DT,
  BUDGET = 36,
  AT = Symbol.for('mm.at');
const clock = (ms) => {
  const d = new Date(ms);
  return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
};
const COLORS = ['#e4572e', '#3f88c5', '#f3a712', '#7a5cc9', '#2a9d6f', '#d7408a', '#1fa8a8', '#b5651d'];
const FX = ['spark', 'smoke', 'rain', 'hearts', 'light', 'snow', 'confetti', 'ring'];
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
  constructor(opt = {}) {
    this.rand = opt.rand || Math.random;
    this.now = opt.now || Date.now;
    this.t = 0;
    this.tick = 0;
    this.seq = 0;
    this.nid = 1;
    this.mv = 1;
    this.ord = 0;
    this.vt = 0;
    this.budget = 12;
    this.asks = [];
    this.laws = new Map();
    this.calls = new Map();
    this.gave = new Map();
    this.came = new Map();
    this.players = new Map();
    this.moves = new Map();
    /* the races of players by the address that stays when the maker changes them */ this.races = new Map();
    this.units = new Map();
    this.cages = new Map();
    this.books = new Map();
    this.names = new Names();
    this.twins = new Map();
    this.tones = new Map();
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
    this.marked = new Set();
    this.runId = Math.random().toString(36).slice(2, 8);
    this.defs = [];
    this.events = [];
    this.log = [];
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
  }
  get day() {
    return (this.t % L.DAY) / L.DAY;
  }
  get night() {
    return this.day > L.NIGHT_FROM;
  }
  // every event knows its place, so that a page hears only of what is near it
  ev(type, o, at) {
    const e = Object.assign({ n: ++this.seq, t: f1(this.t), type }, o),
      u = at || (e.id !== undefined && this.units.get(e.id));
    e[AT] = e.x !== undefined ? [e.x, e.z] : u ? [u.x, u.z] : null;
    this.events.push(e);
    if (this.events.length > 3000) this.events.splice(0, 1000);
    return e;
  }
  // A thing that finds a treasure every minute would push all that people build out of the news. The same player and the same thing are one line an hour, which is changed:
  // how many it has found, and the last one. l: the lines so far; the line that took e in, or null. Whoever is looking hears every single one as before (ev)
  static fold(l, e) {
    const hunt = (x) => x.type === 'found' || x.type === 'won';
    if (!hunt(e)) return null;
    let r = null;
    for (let i = l.length - 1; i >= 0 && !r; i--) {
      if (e.at - l[i].at >= 2 * 36e5) break;
      if (hunt(l[i]) && l[i].p === e.p && l[i].by === e.by && !l[i].hero === !e.hero) r = l[i];
    }
    if (!r || e.at - (r.from || r.at) >= 36e5) return null;
    const same = r.owner === e.owner && r.what === e.what,
      n = r.times || 1;
    r.from = r.from || r.at;
    r.at = e.at;
    if (e.type === 'won' && (n > 1 || (same && r.type === 'found'))) {
      /* it brings home what it has found: that is no other treasure */ if (n === 1) {
        r.type = 'won';
        r.coins = e.coins;
        delete r.x;
        delete r.z;
      }
      return r;
    }
    Object.assign(r, { type: 'found', times: n + 1, owner: e.owner, what: e.what, coins: e.coins, x: e.x, z: e.z });
    return r;
  }
  news(type, o) {
    const h = o.p && this.players.get(o.p),
      e = Object.assign({ at: this.now() }, this.ev(type, Object.assign({ news: 1 }, o), h && this.units.get(h.hero))),
      r = World.fold(this.log, e);
    if (r) {
      if (this.reline) this.reline(r);
      return e;
    }
    this.log.push(e);
    if (this.log.length > 3000) this.log.splice(0, 1000);
    return e;
  }
  // slip: these are words of an access (acts.js), and what lands in the box carries their number, so that they can be taken out of it again
  // A nick was changed: the news of before show the name of today. The number of the player stands in them for who did it; the others are only there by name. Returns the lines that are different now
  renamed(id, was, now) {
    const l = [];
    if (was !== now)
      for (const e of this.log) {
        const o = { who: e.who, by: e.by, owner: e.owner, to: e.to };
        if (e.p === id) {
          if (e.hero && e.by === e.who) e.by = now;
          if (e.who !== undefined) e.who = now;
        }
        if (e.owner === was) e.owner = now;
        if (e.to === was) e.to = now;
        for (const k in o)
          if (o[k] !== e[k]) {
            l.push(e);
            break;
          }
      }
    return l;
  }
  inbox(p, type, o) {
    if (!p || p.guest || p.npc) return;
    this.marked.add(p.id);
    const s = this.slip;
    if (s) {
      s.to = p.id;
      s.type = type;
    }
    p.inbox.push(Object.assign({ at: this.now(), type }, o, s ? { act: s.n } : null));
    if (p.inbox.length > 80) p.inbox.splice(0, 30);
  }

  // ---------- people ----------
  join(o) {
    const name = text(o.name, 24) || 'Guest',
      tw = name.slice(0, 20).toLowerCase(),
      k0 = this.twins.get(tw) || 2;
    let nm = name,
      k = k0;
    while (this.names.taken(nm)) nm = name.slice(0, 20) + ' ' + k++;
    if (k !== k0) this.twins.set(tw, k);
    const guest = !!o.guest,
      p = {
        id: o.id || 'p' + this.nid++,
        name: nm,
        color: color(o.color, this.fresh()),
        guest,
        npc: !!o.npc,
        coins: guest ? 0 : 10,
        force: o.force || L.FORCE,
        plot: -1,
        friends: [],
        inbox: [],
        found: 0,
        kept: 0,
        github: '',
        since: this.now(),
        seen: this.now(),
        treasure: null,
      };
    if (!guest) {
      // a saved player comes back to the same plot
      const n = this.whose(o.plot) === '' ? o.plot : this.freePlot(!!o.village);
      if (n < 0) return null;
      const q = this.seat(p, n);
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
      this.tones.set(p.color, (this.tones.get(p.color) || 0) + 1);
    }
    this.players.set(p.id, p);
    this.names.set(p.name.toLowerCase(), p.id);
    if (!p.npc) this.hero(p);
    if (!p.npc && !o.quiet) {
      this.touch(p);
      this.news(guest ? 'visit' : 'join', { p: p.id, who: p.name });
    }
    return p;
  }
  // a saved player comes back as they were, to the same plot
  restore(q) {
    const p = Object.assign({}, q);
    delete p.inside;
    this.players.set(p.id, p);
    this.names.set(p.name.toLowerCase(), p.id);
    const n = this.whose(p.plot) === '' ? p.plot : this.freePlot(false);
    if (n < 0) return null;
    const r = this.seat(p, n),
      T = p.treasure;
    this.tones.set(p.color, (this.tones.get(p.color) || 0) + 1);
    if (T && T.state === 'safe') {
      T.x = r.x;
      T.z = r.z;
    }
    this.hero(p);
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
  fresh() {
    const n = COLORS.map((c) => this.tones.get(c) || 0),
      m = Math.min(...n),
      l = COLORS.filter((c, i) => n[i] === m);
    return l[Math.floor(this.rand() * l.length)];
  }
  home(p) {
    return p && p.plot >= 0 ? [p.mid[0], p.mid[1]] : [L.WELL[0], L.WELL[1] + 3];
  }
  // the own person of a player may look like anything, as big as a dragon: only the picture changes, the strength stays
  wear(p, a) {
    const u = this.units.get(p.hero);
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
    this.marked.add(p.id);
    const u = this.units.get(p.hero);
    if (!u) return;
    const T = Object.assign({}, u.T, { look: p.look || HERO_LOOK(p.color) });
    this.undef(u.T);
    this.def(T);
    u.T = T;
    this.stir(u.reg);
  }
  hero(p) {
    const h = this.home(p),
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
    p.hero = u.id;
    return u;
  }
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
    if (p.treasure) {
      this.unpost(p);
      this.tones.set(p.color, (this.tones.get(p.color) || 1) - 1);
    }
    this.vacate(p);
    this.players.delete(id);
    this.names.delete(p.name.toLowerCase());
    this.twins.delete(p.name.toLowerCase().replace(/ \d+$/, ''));
    this.here.delete(id);
    this.books.delete(id);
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
  friendly(a, b) {
    if (a === b) return true;
    const p = this.players.get(b);
    return !!(p && p.friends.includes(a));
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
    if (!m.todo) this.inbox(this.players.get(u.p), 'built', { what: m.name });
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
      this.inbox(me, 'out', { what: u.hero ? 'your person' : u.T.name, who: he.name, by: by.T.name });
      if (this.kind) this.kind.rough(he, me, u.land, 'out');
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
      this.inbox(me, 'wall', { who: (this.players.get(by.p) || {}).name || '', by: by.T.name });
      if (this.kind) this.kind.rough(this.players.get(by.p), me, this.ownerAt(x, z), 'wall');
    }
  }
  peace(x, z) {
    return d2(x, z, L.WELL[0], L.WELL[1]) < L.PEACE;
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
    const us = [];
    for (const r of this.awake) for (const u of r.act) us.push(u);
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
        if (!e.out && !this.friendly(e.p, by.p) && !e.calm && !this.peace(e.x, e.z)) {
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
    for (const r of this.awake) for (const u of r.src) if (!u.out) src.push(u);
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
        if (this.friendly(e.p, u.p)) {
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
  room(pid) {
    return this.units.size < L.MAX_THINGS && this.book(pid).alive < L.MAX_ALIVE;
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
  sees(u, e) {
    if (e.lv !== u.lv) return false;
    if (e.shown) return true;
    const d = d2(u.x, u.z, e.x, e.z);
    if (
      d >
      u.T.sight * (this.dark(u) ? 0.7 : 1) * (1 - Math.max(e.T.hide, e.veil)) * (e.carry === -1 ? 1.6 : 1) + e.T.ext
    )
      return false;
    if (u.T.flies || e.T.flies || e.T.ext > 2) return true;
    const n = Math.ceil(d);
    for (let i = 1; i < n; i++)
      if (this.wallAt(ci(u.x + ((e.x - u.x) * i) / n, u.z + ((e.z - u.z) * i) / n, u.lv)) > 0) return false;
    return true;
  }
  // what the manners see: one shared list of things, and for each thinker which of them it sees
  ask(pid, us, quick) {
    const c = this.cage(pid),
      P = this.players,
      me0 = P.get(pid),
      things = [],
      idx = new Map(),
      calls = [];
    const add = (e) => {
      let i = idx.get(e.id);
      if (i === undefined) {
        i = things.length;
        idx.set(e.id, i);
        const o = P.get(e.p),
          l = e.carry === -1 && P.get(e.loot);
        things.push({
          id: e.id,
          name: e.T.name,
          kind: e.T.kind,
          by: o ? o.name : '',
          mine: e.p === pid,
          friend: this.friendly(pid, e.p),
          person: !!e.hero,
          in: (P.get(this.ownerAt(e.x, e.z)) || {}).name || '',
          x: +e.x.toFixed(2),
          z: +e.z.toFixed(2),
          level: e.lv,
          hp: Math.ceil(e.hp),
          size: e.T.ext,
          speed: e.T.speed,
          flies: e.T.flies,
          item: e.T.item,
          held: !!e.by,
          treasure: l ? l.treasure.name : '',
          carries: e.carry ? e.carry : 0,
          tags: e.T.tags,
          keeps: e.T.keeps,
          gate: e.T.gate,
        });
      }
      return i;
    };
    const rid = this.riders(),
      loot = [];
    for (const q of this.loose) {
      const p = P.get(q);
      if (
        p &&
        p.treasure.state === 'ground' &&
        loot.length < 40 &&
        d2(p.treasure.x, p.treasure.z, us[0].x, us[0].z) < 192
      )
        loot.push({
          what: p.treasure.name,
          owner: p.name,
          mine: p.id === pid,
          x: f1(p.treasure.x),
          z: f1(p.treasure.z),
          level: p.treasure.lv || 0,
        });
    }
    for (const u of us) {
      const near = [];
      for (const e of this.near(u.x, u.z, u.T.sight + 6, u.lv))
        if (e !== u && !e.out && e.by !== u.id && (e.p === pid || this.sees(u, e)))
          near.push([d2(u.x, u.z, e.x, e.z), e]);
      near.sort((a, b) => a[0] - b[0]);
      if (near.length > 32) {
        const live = [],
          rest = [];
        for (const q of near) (q[1].hero || q[1].T.speed > 0 || q[1].T.item ? live : rest).push(q);
        const n = Math.min(live.length, Math.max(16, 32 - rest.length));
        near.length = 0;
        near.push(...live.slice(0, n), ...rest.slice(0, 32 - n));
        near.sort((a, b) => a[0] - b[0]);
      }
      const w = { heard: u.heard.map((h) => ({ from: h.from, by: h.by, text: h.text, id: h.id })) };
      if (u.T.nose) w.scent = this.smell(u);
      u.heard = NOTHING;
      {
        const dk = this.dark(u);
        if (dk !== !!this.night) w.night = dk;
      }
      calls.push({
        m: u.m,
        k: u.T.kind,
        i: u.id,
        r: Math.floor(this.rand() * 4e9),
        w,
        s: near.slice(0, 32).map((q) => add(q[1])),
        me: {
          id: u.id,
          kind: u.T.kind,
          name: u.T.name,
          owner: me0.name,
          x: +u.x.toFixed(2),
          z: +u.z.toFixed(2),
          level: u.lv,
          hp: Math.ceil(u.hp),
          maxHp: u.T.hp,
          speed: u.T.speed,
          base: u.base,
          home: this.ground(this.moves.get(u.m)),
          mine: this.home(me0),
          carries: u.carry,
          treasure: u.carry === -1,
          blocked: u.blocked || null,
          last: u.last,
          order: u.order,
          n: u.kn === undefined ? 0 : u.kn,
          left: (this.moves.get(u.m) || {}).todo || 0,
          hurt: this.t - (u.hurtAt || -99) < 1.5,
          riders: rid.get(u.id) || [],
        },
      });
    }
    const hero = this.units.get(me0.hero),
      world = {
        t: f1(this.t),
        night: this.night,
        size: [this.span(), this.span()],
        levels: LV,
        well: L.WELL,
        now: Math.floor(this.now() / 1000),
        utc: clock(this.now()),
        you: hero
          ? { id: hero.id, x: +hero.x.toFixed(2), z: +hero.z.toFixed(2), level: hero.lv, out: !!hero.out }
          : null,
        circles: this.hints(us[0].reg).filter((q) => q.p !== pid),
        loot,
        life: this.beings && us.some((u) => this.curious(u)) ? this.beings.list(us[0].x, us[0].z) : undefined,
      },
      t0 = performance.now();
    try {
      const r = JSON.parse(
        c.call('__think', JSON.stringify({ world, things, calls }), quick ? 120 : 40 + us.length * 3),
      );
      c.ms = (c.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
      return Array.isArray(r) ? r : null;
    } catch (e) {
      if (quick && !e.froze) c.hits++;
      else this.stumble(c, me0, e);
      return quick ? [{ error: e.message }] : null;
    }
  }
  stumble(c, p, e) {
    if (e.froze) {
      p.froze = (p.froze || 0) + 1;
      this.cage(p.id).rest = p.froze > 1 ? Infinity : this.t + 60;
      this.inbox(p, 'slow', {
        text:
          'Your things froze the world and were put to sleep' +
          (p.froze > 1 ? ' until you change the move' : ' for a minute') +
          '. Keep think and rules short: no big lists, no long loops.',
      });
      return;
    }
    c.hits++;
    if (c.hits % 5 === 1)
      this.inbox(p, 'slow', {
        text: 'Your things were stopped: ' + text(e.message, 80) + '. Make think and rules shorter.',
      });
    const rest = this.t + Math.min(60, c.hits * 3),
      hits = c.hits;
    c.rest = rest;
    if (/memory|stack|gone/i.test(e.message) || hits % 8 === 0) {
      c.kill();
      this.cages.delete(p.id);
      const n = this.cage(p.id);
      n.hits = hits;
      n.rest = rest;
    }
  }
  smell(u) {
    const o = [],
      j = (d) => (this.rand() - 0.5) * (2.4 + d * 0.5 + u.fog * 14);
    for (const [p, x, z] of this.hoards(u.x, u.z, 1)) {
      if (p.id === u.p) continue;
      const d = d2(x, z, u.x, u.z);
      if (d < u.T.nose) o.push({ x: f1(x + j(d)), z: f1(z + j(d)), strong: +(1 - d / u.T.nose).toFixed(2) });
    }
    for (let lv = -LV; lv <= LV; lv++)
      for (const q of this.near(u.x, u.z, u.T.nose + 10, lv))
        if (!q.out && q.T.field && q.T.field.fake && q.p !== u.p) {
          const d = d2(q.x, q.z, u.x, u.z);
          if (d < u.T.nose + q.T.field.r * 0.5)
            o.push({
              x: f1(q.x + this.rand() * 2 - 1),
              z: f1(q.z + this.rand() * 2 - 1),
              strong: +clamp(1 - d / (u.T.nose + 4), 0.1, 1).toFixed(2),
            });
        }
    return o.sort((a, b) => b.strong - a.strong).slice(0, 4);
  }
  // who sits on what: the names of the riders by the number of the mount
  // does the text of this thing ask who of the animals and cars is near (world.life)? Only then they are looked for
  curious(u) {
    const m = this.moves.get(u.m);
    if (!m) return false;
    if (m.eyes === undefined) m.eyes = /\blife\b/.test(m.code);
    return m.eyes;
  }
  riders() {
    if (this.ridAt === this.tick && !this.quick) return this.rid;
    const m = new Map();
    for (const h of this.riding) {
      if (h.aboard) continue;
      if (!h.ride) {
        this.riding.delete(h);
        continue;
      }
      const p = this.players.get(h.p),
        l = m.get(h.ride);
      if (!p) continue;
      if (l) l.push(p.name);
      else m.set(h.ride, [p.name]);
    }
    this.ridAt = this.tick;
    return (this.rid = m);
  }
  // Whose turn it is to think. A thing thinks every 1.2 seconds. The time of the cages is shared by players, not by things: every player has a
  // clock that runs with the milliseconds their things took, and the one whose clock is behind goes first. So a heavy world only makes
  // its own things think more rarely; a light one never waits for it.
  think(us) {
    const T0 = performance.now(),
      by = new Map(),
      line = [],
      rest = (id) => {
        const c = this.cages.get(id),
          r = c && !c.dead ? c.rest : (this.books.get(id) || {}).nap && this.book(id).nap.rest;
        return !!r && this.t < r;
      };
    for (const u of us)
      if (!u.out && u.T.thinks && u.m && this.tick >= u.due && !u.T.item && this.units.has(u.id)) {
        const l = by.get(u.p);
        if (l) l.push(u);
        else by.set(u.p, [u]);
      }
    const enter = (id, l) => {
      if (!this.players.has(id)) return;
      if (rest(id)) {
        if (l) for (const u of l) u.due = this.tick + 6;
        else this.calls.delete(id);
        return;
      }
      const b = this.book(id);
      b.vt = Math.max(b.vt, this.vt);
      line.push({ id, b, l, i: 0 });
    };
    for (const id of this.calls.keys()) enter(id, null);
    for (const [id, l] of by)
      enter(
        id,
        l.sort((a, b) => a.due - b.due),
      );
    while (line.length) {
      const t0 = performance.now();
      if (t0 - T0 > BUDGET) break;
      let k = 0;
      for (let i = 1; i < line.length; i++) if (line[i].b.vt < line[k].b.vt) k = i;
      const e = line[k],
        b = e.b;
      this.vt = b.vt;
      if (!e.l) {
        line.splice(k, 1);
        this.answer(e.id);
        b.vt += performance.now() - t0 + 0.05;
        continue;
      }
      const l = e.l.slice(e.i, e.i + clamp(Math.floor(9 / b.per), 1, 40));
      e.i += l.length;
      if (e.i >= e.l.length) line.splice(k, 1);
      for (const u of l) u.due = this.tick + 6;
      this.ponder(e.id, l);
      const ms = performance.now() - t0;
      b.vt += ms + 0.05;
      b.per = b.per * 0.7 + (ms / l.length) * 0.3;
      if (e.i < e.l.length && rest(e.id)) line.splice(k, 1);
    }
  }
  ponder(pid, l) {
    {
      const r = this.ask(pid, l);
      if (!r) return;
      l.forEach((u, i) => {
        const a = r[i];
        u.act = a && typeof a === 'object' && !a.error ? a : {};
        if (a && a.error) {
          const m = this.moves.get(u.m),
            s = text(a.error, 160);
          if (m && m.err !== s) {
            m.err = s;
            this.inbox(this.players.get(pid), 'error', { what: u.T.name, text: s, m: m.id });
          }
          return;
        }
        if (this.units.has(u.id)) this.once(u);
      });
    }
  }
  // things that happen once per thought: hits, shots, words, hands. A thing may leave while the others of its player still speak
  once(u) {
    const a = u.act,
      T = u.T,
      o = this.players.get(u.p);
    if (!o) return;
    if (a.pose !== undefined) u.pose = typeof a.pose === 'string' && T.poses[a.pose] ? a.pose : '';
    if (a.label !== undefined) u.label = text(a.label, 40);
    if (a.tint !== undefined) u.tint = color(a.tint, '');
    if (a.size !== undefined) u.size = +clamp(num(a.size, 1), 0.2, 8).toFixed(1);
    if (a.face !== undefined)
      u.face =
        FACE[a.face] !== undefined
          ? FACE[a.face]
          : a.face !== null && a.face !== '' && Number.isFinite(+a.face)
            ? +(((((+a.face % 360) + 360) % 360) * Math.PI) / 180).toFixed(3)
            : undefined;
    if (a.up !== undefined) u.hi = T.soft ? +clamp(num(a.up, 0), -40, 120).toFixed(1) : 0;
    if (a.roll !== undefined) u.roll = Math.round(((num(a.roll, 0) % 360) + 360) % 360);
    if (a.lean !== undefined) u.lean = Math.round(clamp(num(a.lean, 0), -180, 180));
    if (a.set && typeof a.set === 'object') this.lead(u, a.set);
    if (a.say) this.say(u, a.say);
    if (a.tell && typeof a.tell === 'object') this.tell(u, a.tell.to, a.tell.text);
    if (a.sound && this.t - (u.sndAt || -9) >= 1.5 && this.quota(u.p, 'sound', 20, 2)) {
      const s = tune(a.sound, 16);
      if (s) {
        u.sndAt = this.t;
        this.ev('sound', { id: u.id, x: +u.x.toFixed(1), z: +u.z.toFixed(1), lv: u.lv, s });
      }
    }
    if (a.fx && this.t - (u.fxAt || -9) > 1 && this.quota(u.p, 'fx', 30, 2)) {
      const f = typeof a.fx === 'object' ? a.fx : { kind: a.fx };
      u.fxAt = this.t;
      this.ev('fx', {
        id: u.id,
        k: FX.includes(f.kind) ? f.kind : 'spark',
        c: color(f.color, '#ffe08a'),
        r: clamp(num(f.r, 2), 0.5, 10),
      });
    }
    if (a.hit !== undefined && a.hit !== null && T.hit && this.t >= u.cd) this.strike(u, a.hit);
    if (a.shoot !== undefined && a.shoot !== null && T.shot && this.t >= u.sd) this.fire(u, a.shoot);
    if (a.give && typeof a.give === 'object') this.give(u, o, a.give);
    if (a.drop && u.carry) {
      this.letGo(u);
      u.noTake = this.t + 3;
    }
    if (a.eat && u.carry > 0) {
      const i = this.units.get(u.carry);
      u.carry = 0;
      if (i) this.drop(i);
      this.ev('eat', { id: u.id });
    }
    if (a.take && T.carries && !u.carry && this.t > (u.noTake || 0)) this.take(u, a.take);
    if (T.soft && u.m) this.will(u, a);
    if (a.put && T.soft && u.m) this.cast(u, a.put);
  }
  // a free thing of the owner of a world moves a person it touches to another spot of that world, as a marked place does: a catcher, a doorman, a slide
  cast(u, g) {
    const m = this.moves.get(u.m),
      e = g && typeof g === 'object' && !Array.isArray(g) ? this.find(g.who) : null;
    if (!m || m.in || !e || !e.hero || e.out) return;
    const at = pt(g.at !== undefined ? g.at : g.to);
    if (!at) {
      u.last = 'put: say where, at: [x, z, level]';
      return;
    }
    if (
      this.ownerAt(u.x, u.z) !== m.p ||
      e.lv !== u.lv ||
      d2(u.x, u.z, e.x, e.z) > 2.6 + Math.min(4, u.T.ext * u.size)
    ) {
      u.last = 'put: too far, a thing moves only whom it touches';
      return;
    }
    if (e.carry === -1) {
      u.last = 'put: who carries a treasure is not moved';
      return;
    }
    if (this.t - (e.putAt || -99) < 6) return;
    const h = this.ground(m),
      x = clamp(at[0], h[0] - L.YARD, h[0] + L.YARD + 0.99),
      z = clamp(at[1], h[1] - L.YARD, h[1] + L.YARD + 0.99),
      lv = at[2] === undefined ? u.lv : at[2];
    if (!this.free(x, z, lv)) {
      u.last = 'put: no place to stand there';
      return;
    }
    e.putAt = this.t;
    this.jump(e, [x, z, lv]);
    e.last = `moved by ${JSON.stringify(u.T.name)} of ${JSON.stringify((this.players.get(u.p) || {}).name || '')}`;
    u.last = 'put';
  }
  // a thing without strength is free in the world where its move stands: it jumps to any spot and level there, makes others of its move, and leaves
  will(u, a) {
    const m = this.moves.get(u.m);
    if (!m) return;
    const h = this.ground(m),
      X = (v) => clamp(v, h[0] - L.YARD, h[0] + L.YARD + 0.99),
      Z = (v) => clamp(v, h[1] - L.YARD, h[1] + L.YARD + 0.99);
    if (a.to !== undefined || a.level !== undefined) {
      const q = a.to !== undefined && a.to !== null ? pt(a.to) : null,
        lv = lev(q && q[2] !== undefined ? q[2] : a.level, u.lv);
      if (q || lv !== u.lv) {
        if (u.T.solid) this.block(u, false);
        if (q) {
          u.x = X(q[0]);
          u.z = Z(q[1]);
        }
        u.lv = lv;
        if (u.T.solid) this.block(u, true);
        u.path = null;
        u.blocked = null;
        u.rise = 0;
        this.settle(u);
      }
    }
    if (a.make && this.t >= (u.mkAt || 0)) {
      const g = typeof a.make === 'object' ? a.make : { kind: a.make },
        K = m.types[String(g.kind)],
        o = this.players.get(u.p);
      if (!K || !(K.soft || K.item)) u.last = 'make: there is no such kind without strength in this move';
      else if (!this.room(u.p)) u.last = 'make: the server moves no more things of yours now';
      else {
        const q = pt(g.at) || [u.x + (this.rand() - 0.5) * 2.4, u.z + (this.rand() - 0.5) * 2.4];
        u.mkAt = this.t + 0.35;
        this.born(K, o, X(q[0]), Z(q[1]), m, lev(q[2], u.lv), u);
      }
    }
    // it takes away what the things of its move made while the world ran: a city that falls and grows again, eggs that are gathered, a board that is wiped
    if (a.remove !== undefined && a.remove !== null && a.remove !== false) {
      let n = 0;
      for (const r of (Array.isArray(a.remove) ? a.remove : [a.remove]).slice(0, 12)) {
        if (typeof r === 'string') {
          for (const e of [...m.us])
            if (n < 600 && e.born && e !== u && e.T.kind === r) {
              this.drop(e);
              n++;
            }
        } else {
          const e = this.units.get(Number(r && typeof r === 'object' ? r.id : r));
          if (e && e.born && e.m === u.m && e !== u) {
            this.drop(e);
            n++;
          }
        }
      }
      u.last = 'removed ' + n;
    }
    if (a.gone) this.drop(u);
  }
  strike(u, q) {
    const T = u.T,
      e = this.find(q);
    if (e) {
      if (
        e === u ||
        e.lv !== u.lv ||
        this.friendly(e.p, u.p) ||
        d2(u.x, u.z, e.x, e.z) > T.hit.reach + e.T.ext * 0.9 + 0.3
      )
        return;
      if (this.peace(e.x, e.z) || u.calm || e.calm) {
        u.last = 'peace here';
        return;
      }
      if (!this.fight(u, e)) {
        u.last = 'the rules of this world forbid fights';
        return;
      }
      u.cd = this.t + T.hit.every;
      this.turn(u, e.x, e.z);
      this.ev('hit', { id: u.id, to: e.id });
      this.hurt(e, T.hit.power, u);
      u.last = 'hit';
      return;
    }
    const p = pt(q);
    if (!p || d2(u.x, u.z, p[0], p[1]) > T.hit.reach + 1.8) return;
    const c = ci(p[0], p[1], u.lv);
    if (this.wallAt(c) > 0) {
      u.cd = this.t + T.hit.every;
      this.ev('hit', { id: u.id, x: p[0], z: p[1] });
      this.harm(c, T.hit.power, u);
      u.last = 'hit wall';
      return;
    }
    const b = this.units.get(this.solidAt(c));
    if (b && !this.fight(u, b)) {
      u.last = 'the rules of this world forbid fights';
      return;
    }
    if (b && !b.out && !u.calm && !this.friendly(b.p, u.p)) {
      u.cd = this.t + T.hit.every;
      this.ev('hit', { id: u.id, to: b.id });
      this.hurt(b, T.hit.power, u);
      u.last = 'hit';
    }
  }
  fire(u, q) {
    const S = u.T.shot,
      e = this.find(q),
      p = e ? [e.x, e.z] : pt(q);
    if (!p || (e && (e.lv !== u.lv || this.friendly(e.p, u.p))) || d2(u.x, u.z, p[0], p[1]) > S.range + 1) return;
    if (u.calm || this.peace(u.x, u.z)) {
      u.last = 'peace here';
      return;
    }
    if (e && !this.fight(u, e)) {
      u.last = 'the rules of this world forbid fights';
      return;
    }
    u.sd = this.t + S.every;
    let [x, z] = p,
      cell = -1;
    if (!S.over && !u.T.flies) {
      const bar = this.wallOn(u, x, z);
      if (bar) {
        [x, z] = bar;
        cell = ci(x, z, u.lv);
      }
    }
    this.turn(u, x, z);
    this.shots.push({ at: this.t + d2(u.x, u.z, x, z) / 22, x, z, lv: u.lv, cell, to: e ? e.id : 0, S, by: u });
    this.ev('shot', { id: u.id, x: f1(x), z: f1(z), c: S.color, over: S.over, s: S.splash });
    u.last = 'shot';
  }
  wallOn(u, x, z) {
    const n = Math.ceil(d2(u.x, u.z, x, z) * 2);
    for (let i = 1; i < n; i++) {
      const X = u.x + ((x - u.x) * i) / n,
        Z = u.z + ((z - u.z) * i) / n,
        c = ci(X, Z, u.lv),
        q = this.wallAt(c) > 0 && this.cellOf.get(c);
      if (q) {
        const m = this.moves.get(q.m);
        if (!m || m.p !== u.p) return [X, Z];
      }
    }
    return null;
  }
  give(u, o, g) {
    const n = Math.floor(num(g.coins, 0)),
      to = this.who(g.to);
    if (n > 0 && to && to.id !== o.id && !to.guest && o.coins >= n && this.t - (u.payAt || -99) > 10) {
      u.payAt = this.t;
      this.pay(o, to, n, u.T.name);
    }
    if (g.item && u.carry > 0) {
      const e = this.find(g.to),
        i = this.units.get(u.carry);
      if (i && e && e.T.carries && !e.carry && e.lv === u.lv && d2(u.x, u.z, e.x, e.z) < 2.5 + e.T.ext) {
        u.carry = 0;
        e.carry = i.id;
        i.by = e.id;
        this.ev('give', { id: u.id, to: e.id });
      }
    }
  }
  pay(o, to, n, by) {
    o.coins -= n;
    to.coins += n;
    this.marked.add(o.id);
    this.marked.add(to.id);
    this.stir(this.homeOf(o));
    this.stir(this.homeOf(to));
    this.news('pay', { p: o.id, who: o.name, to: to.name, coins: n, by });
    this.inbox(to, 'coins', { who: o.name, by, coins: n });
    if (by !== 'the rules of this world') this.event(to.id, 'pay', this.units.get(o.hero), { coins: n });
  }
  who(q) {
    if (q && typeof q === 'object' && q.id) q = Number(q.id);
    if (typeof q === 'number') {
      const u = this.units.get(q);
      return u ? this.players.get(u.p) : null;
    }
    const s = String(q || '')
        .toLowerCase()
        .trim(),
      P = this.players,
      one = P.get(this.names.get(s)) || P.get(q);
    if (one) return one;
    // the number of a world works wherever its name does (world12, w12, #12), and so does its middle (112,16): names in letters that a shell can not send stay reachable
    const n = /^(?:world|w|#)[ _-]?(\d{1,7})$/.exec(s),
      c = !n && /^(\d{1,5})\s*[,; ]\s*(\d{1,5})$/.exec(s);
    if (n) return P.get(this.whose(n[1] - 1)) || null;
    if (c) return P.get(this.ownerAt(+c[1], +c[2])) || null;
    // letters of UTF-8 that were read one byte at a time on the way
    if (/[\u0080-\u00ff]/.test(s) && !/[\u0100-\uffff]/.test(s)) {
      const t = Buffer.from(String(q), 'latin1').toString('utf8').toLowerCase().trim();
      return P.get(this.names.get(t)) || null;
    }
    return null;
  }
  say(u, s) {
    s = text(s, 80);
    if (!s || this.t - u.sayAt < 4 || !this.quota(u.p, 'say', 24, 4)) return;
    u.sayAt = this.t;
    this.ev('say', { id: u.id, text: s, x: Math.round(u.x), z: Math.round(u.z) });
    this.event(u.land, 'say', u, { text: s });
    const me = this.players.get(u.p);
    this.said.push({ t: this.t, x: u.x, z: u.z, p: u.p, who: u.T.name, by: me.name, text: s });
    if (this.said.length > 600) this.said.splice(0, 200);
    for (const e of this.near(u.x, u.z, 12, u.lv))
      if (e !== u && e.T.thinks && !e.T.item && e.heard.length < 6 && d2(e.x, e.z, u.x, u.z) < 12)
        e.heard = e.heard.concat({ t: this.t, id: u.id, from: u.T.name, by: me.name, text: s });
  }
  tell(u, to, s) {
    s = text(s, 160);
    if (!s || this.t - u.tellAt < 6) return 'wait 6 seconds between messages';
    if (!this.quota(u.p, 'tell', 12, 60)) return 'wait: 12 letters a minute from one player';
    const me = this.players.get(u.p),
      low = typeof to === 'string' ? to.toLowerCase() : '',
      named = (q) => !q.hero && !q.T.item && q.T.name.toLowerCase() === low,
      e =
        this.find(to) || (low && ([...this.book(u.p).units].find(named) || this.near(u.x, u.z, 48, u.lv).find(named)));
    if (e && !e.hero) {
      u.tellAt = this.t;
      if (e.heard.length < 12)
        e.heard = e.heard.concat({ t: this.t + 10, id: u.id, from: u.T.name, by: me.name, text: s });
      const o = this.players.get(e.p);
      if (o && o !== me && !this.closed(o.id, me.id)) this.inbox(o, 'told', { who: me.name, thing: e.T.name, text: s });
      return 'told ' + e.T.name;
    }
    const p = e ? this.players.get(e.p) : this.who(to);
    if (p && p !== me && this.closed(p.id, me.id)) return p.name + ' takes no letters from your person';
    if (p && p !== me) {
      u.tellAt = this.t;
      this.inbox(p, 'letter', { who: me.name, from: u.T.name, text: s });
      return 'told ' + JSON.stringify(p.name);
    }
    return 'nobody has that name';
  }
  take(u, q) {
    for (const id of this.loose) {
      const p = this.players.get(id),
        T = p && p.treasure;
      if (T && T.state === 'ground' && (T.lv || 0) === u.lv && d2(T.x, T.z, u.x, u.z) < 2) {
        T.state = 'hand';
        T.hand = u.id;
        T.took = this.t;
        u.carry = -1;
        u.loot = p.id;
        this.post(p);
        if (this.luck) this.luck(p, this.players.get(u.p), Math.round(T.value));
        this.news('grab', {
          p: u.p,
          who: this.players.get(u.p).name,
          by: u.T.name,
          hero: !!u.hero,
          owner: p.name,
          what: T.name,
          x: f1(u.x),
          z: f1(u.z),
        });
        return true;
      }
    }
    const i =
      this.find(q) ||
      (q === true ? this.near(u.x, u.z, 2, u.lv).find((e) => e.T.item && !e.by && d2(e.x, e.z, u.x, u.z) < 2) : null);
    if (!i || !i.T.item || i.by || i.lv !== u.lv || d2(i.x, i.z, u.x, u.z) > 2.2) return false;
    const at = this.ownerAt(i.x, i.z);
    if (i.p !== u.p && !this.may(u.p, 'take', at)) {
      u.last = 'the rules of this world forbid taking things';
      return false;
    }
    this.event(at, 'take', u, { what: i.T.name });
    i.by = u.id;
    u.carry = i.id;
    this.ev('take', { id: u.id });
    const o = this.players.get(i.p);
    if (o && o.id !== u.p) this.inbox(o, 'taken', { who: this.players.get(u.p).name, by: u.T.name, what: i.T.name });
    return true;
  }
  // a person may sit on a thing and go where it goes: a train, a dragon, a wheel, a friend
  // a thing changes how other things of its player look, all at the same moment: one judge writes every row of a board
  lead(u, set) {
    let pool = null;
    for (const s of (Array.isArray(set) ? set : [set]).slice(0, 40)) {
      if (!s || typeof s !== 'object') continue;
      if (!pool) pool = [...this.book(u.p).units].filter((e) => !e.hero && e !== u);
      const id = Number(s.id),
        n = s.n === undefined || s.n === null ? null : Number(s.n),
        kind = String(s.kind);
      for (const e of pool) {
        if (s.id !== undefined ? e.id !== id : e.T.kind !== kind || (n !== null && e.kn !== n)) continue;
        if (!e.live) {
          if (this.book(u.p).alive >= L.MAX_ALIVE) continue;
          e.led = 1;
          this.enliven(e);
        }
        if (s.pose !== undefined) e.pose = typeof s.pose === 'string' && e.T.poses[s.pose] ? s.pose : '';
        if (s.label !== undefined) e.label = text(s.label, 40);
        if (s.tint !== undefined) e.tint = color(s.tint, '');
        if (s.size !== undefined) e.size = +clamp(num(s.size, 1), 0.2, 8).toFixed(1);
      }
    }
  }
  alight(u) {
    if (u.aboard && this.beings) return this.beings.off(u);
    u.hi = 0;
    u.ride = 0;
    u.rise = 0;
    u.sp = 0;
    u.path = null;
  }
  act(u) {
    if (u.aboard) {
      const q = u.queue && u.queue[0];
      if (this.beings && u.carry !== -1 && (!q || q.k === 'say' || q.k === 'life') && this.beings.carry(u)) {
        if (q) this.orders(u);
        return;
      }
      this.beings.off(u);
    }
    if (u.ride) {
      this.riding.add(u);
      const r = this.units.get(u.ride),
        q = u.queue && u.queue[0];
      if (r && !r.out && u.carry !== -1 && (!q || q.k === 'say')) {
        u.x = r.x;
        u.z = r.z;
        u.lv = r.lv;
        u.hi = r.hi || 0;
        u.a = r.a;
        u.sp = r.sp;
        u.rise = r.rise;
        u.rise0 = r.rise0;
        u.riseDir = r.riseDir;
        u.path = null;
        if (q) this.orders(u);
        return;
      }
      this.alight(u);
    }
    const a = u.act || {},
      T = u.T,
      tg = a.go !== undefined && a.go !== null ? this.find(a.go) : null;
    let go = tg ? [tg.x, tg.z, tg.lv] : pt(a.go),
      sp =
        clamp(num(a.speed, T.speed), 0, T.speed) *
        (1 - u.slow) *
        (u.carry === -1 ? 0.72 : u.carry ? 0.9 : 1) *
        this.tempo(u);
    if (u.hero) go = this.orders(u);
    else if (u.fear) {
      u.rise = 0;
      this.walk(u, u.fear[0], u.fear[1], T.speed * (1 - u.slow));
      return;
    }
    if (u.busy) {
      u.sp = 0;
      if (this.t < u.busy) return;
      u.busy = 0;
      const a1 = this.dig(u);
      this.event(u.land, 'dig', u, { found: a1 === 'found' });
      if (u.report) u.report.push(`dug at ${Math.round(u.x)},${Math.round(u.z)}: ${a1}`);
    }
    if (u.carry === -1) {
      const h = this.home(this.players.get(u.p));
      if (!u.lv && d2(u.x, u.z, h[0], h[1]) < 2.4) {
        this.arrive(u);
        return;
      }
      if (!go && !u.hero) go = [h[0], h[1], 0];
    }
    if (T.work > 0 && !u.hero && u.carry !== -1 && this.labour1(u)) return;
    if (go) this.route(u, go[0], go[1], go[2], sp);
    else {
      u.sp = 0;
      u.path = null;
      u.rise = 0;
    }
    if (T.digs && !u.hero && a.dig && !u.carry && this.t > u.dd) {
      const p = a.dig === true ? [u.x, u.z] : pt(a.dig);
      if (p) {
        if (d2(u.x, u.z, p[0], p[1]) < 1.2) {
          u.dd = this.t + L.DIG.every + 2;
          u.busy = this.t + L.DIG.time;
        } else if (!go) this.walk(u, p[0], p[1], sp);
      }
    }
    if (T.work > 0) this.labour(u, a);
  }
  labour(u, a) {
    for (const k of ['wall', 'moat', 'clear']) {
      const p = a[k] && pt(a[k]);
      if (!p || d2(u.x, u.z, p[0], p[1]) > 4.5) continue;
      const c = ci(p[0], p[1], u.lv),
        o = this.ownerAt(p[0], p[1]),
        h = o && this.home(this.players.get(o));
      if (!o || !this.may(u.p, 'build', o) || (Math.abs(p[0] - h[0]) < 2 && Math.abs(p[1] - h[1]) < 2)) {
        u.last = 'only in your own yard or where the rules let you build';
        continue;
      }
      if (this.hard(c)) {
        u.last = 'taken';
        continue;
      }
      const q = this.cellOf.get(c),
        own = !q || (this.moves.get(q.m) || {}).p === u.p;
      if ((k === 'moat' && this.moatAt(c)) || (k === 'wall' && this.wallAt(c) > 0) || (k === 'clear' && !q) || !own) {
        u.last = 'already';
        continue;
      }
      u.work += u.T.work * DT;
      if (u.work < 1) return;
      u.work = 0;
      const M = this.moves.get(u.m),
        H1 = M.hand || (M.hand = { moat: { k: 'moat', m: u.m }, wall: { k: 'stone', m: u.m, h: 2, c: '', hp: 90 } });
      if (k === 'moat') {
        this.setWall(c, 0);
        this.setMoat(c, 1);
        this.cellOf.set(c, H1.moat);
        u.last = 'dug';
      } else if (k === 'wall') {
        this.setMoat(c, 0);
        this.setWall(c, 90);
        this.cellOf.set(c, H1.wall);
        u.last = 'built';
      } else {
        this.setMoat(c, 0);
        this.setWall(c, 0);
        this.cellOf.delete(c);
        this.unreal(c);
        const b = this.blk(c);
        if (b) this.tidy(b);
        u.last = 'cleared';
      }
      if (k !== 'clear') this.setReal(c);
      this.broken.delete(c);
      this.stir(this.regAt(p[0], p[1]), true);
      return;
    }
  }
  // a person obeys the owner: a short list of orders from the chat or from clicks in the browser
  orders(u) {
    const q = u.queue[0];
    if (!q || u.busy) return null;
    if (q.k === 'drop') {
      u.queue.shift();
      const it = u.carry > 0 && this.units.get(u.carry),
        what = u.carry === -1 ? 'the treasure (it lies open here now)' : it ? JSON.stringify(it.T.name) : '';
      if (u.carry) this.letGo(u);
      if (u.report) u.report.push(what ? 'your person put down ' + what : 'drop: your person carries nothing');
      return null;
    }
    if (q.k === 'jump') {
      const rest = u.queue.slice(1),
        rep = u.report;
      if (u.carry === -1) {
        u.queue = rest;
        if (rep) rep.push('with a treasure in the hands one can only walk');
        return null;
      }
      this.jump(u, q.at);
      u.queue = rest;
      u.came = q.came;
      if (rep) rep.push(q.note);
      return null;
    }
    if (q.k === 'life') {
      u.queue.shift();
      const r = this.beings ? this.beings.act(this.players.get(u.p), q.v, q.what) : null;
      if (r && u.report) u.report.push(r.text);
      return null;
    }
    if (q.k === 'say') {
      if (this.t - u.sayAt < 2) return null;
      u.sayAt = -9;
      this.say(u, q.text);
      if (u.report) u.report.push('said');
      u.queue.shift();
      return null;
    }
    if (!q.t0) q.t0 = this.t;
    const done = (s) => {
      if (s) {
        u.last = s;
        if (u.report && s !== 'came') u.report.push(s);
      }
      u.queue.shift();
      return null;
    };
    if (this.t - q.t0 > 80) return done('gave up, too far or shut');
    if (u.barred) {
      const s = u.barred;
      u.barred = '';
      return done(s);
    }
    const e = q.id ? this.find(q.id) : null,
      at = q.id ? e && [e.x, e.z, e.lv] : q.at;
    if (!at) return done('it is gone');
    const near = (at[2] === undefined ? u.lv : at[2]) === u.lv ? d2(u.x, u.z, at[0], at[1]) : 99,
      stuck = u.shut && u.path && !u.path.length && this.t - q.t0 > 2,
      SHUT = u.lv
        ? 'no floor leads there: above and below the ground one walks only where somebody built a floor; the stairs to every level are in the middle of each world'
        : 'the way is shut: break the wall with a thing that has hit, fly over it, or ask the owner to let you in';
    if (q.k === 'board') return this.beings ? this.beings.board(u, q, done) : done('it is gone');
    if (q.k === 'take') {
      if (near < 1.9) return done(this.take(u, q.id || true) ? 'took' : 'nothing to take');
      return stuck ? done(SHUT) : at;
    }
    if (q.k === 'dig') {
      if (near < 0.6) {
        if (this.t < u.dd) return null;
        u.dd = this.t + L.DIG.every;
        u.busy = this.t + L.DIG.time;
        return done('');
      }
      return stuck ? done(SHUT) : at;
    }
    if (q.k === 'ride') {
      if (!e || e === u || e.T.item || e.ride || e.out) return done('there is nothing to ride');
      if (u.carry === -1) return done('with a treasure in the hands one can only walk');
      if (!(e.p === u.p || e.T.soft || (e.hero && this.friendly(u.p, e.p))))
        return done('one rides only own things, free things and friends');
      const lord = e.p === u.p && u.land === u.p && this.ownerAt(e.x, e.z) === u.p;
      if (lord || (e.lv === u.lv && near < 2.6 + e.T.ext * (e.size || 1))) {
        u.ride = e.id;
        this.riding.add(u);
        u.path = null;
        if (this.kind && e.p !== u.p) this.kind.rode(u, e);
        return done('riding ' + JSON.stringify(e.T.name) + ': {"off":true} or any go gets off');
      }
      return stuck || (e.lv !== u.lv && !this.realAt(ci(e.x, e.z, e.lv))) ? null : at;
    } // a mount that is away over a place with no floor is waited for
    if (near < (q.id ? 2.2 : 0.4)) return done('came');
    return stuck ? done(SHUT) : at;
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
for (const o of [Cells, Near, Lands, View, Fields, Paths, Make, Build, Treasures])
  for (const k of Object.getOwnPropertyNames(o)) World.prototype[k] = o[k];
module.exports = { World, wrap, COLORS, base, lvOf, ci, AT };
