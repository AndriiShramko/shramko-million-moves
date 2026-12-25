// One living world. The server is the only judge: it keeps the secrets (where things are hidden) and moves everything by the same laws.
// What people wrote runs only in cages (cage.js). This file never evaluates anybody's text.
'use strict';
const KART = require('../client/karting.js'),
  { L, bare, clamp, num, color, lev, text, tune, looks, plan, pt, local, WALL } = require('./laws.js'),
  { HOW } = require('./track.js'),
  { under } = require('./event.js');
const FACE = bare({
  south: 0,
  east: +(Math.PI / 2).toFixed(3),
  north: +Math.PI.toFixed(3),
  west: +(Math.PI * 1.5).toFixed(3),
});
const { Names, official, notOurs, A_PLAYER } = require('./bin.js'),
  { Cage } = require('./cage.js'),
  { Lands, rules } = require('./lands.js'),
  { Cells, Field, base, lvOf, ci, xOf, zOf, kOf, middle, plotXY, SIDE, W, H, N, LV } = require('./cells.js'),
  { Near, NOACT, NOTHING } = require('./near.js'),
  { View } = require('./view.js'),
  { Fields } = require('./fields.js');
const DT = L.DT,
  WIN = 512,
  LEG = 200,
  BUDGET = 36,
  AT = Symbol.for('mm.at'),
  d2 = (a, b, c, d) => Math.hypot(a - c, b - d),
  f1 = (v) => +v.toFixed(1);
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

// the places of a move over several fields are counted from so far outside its first plot
const FAR = 8192;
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
    this.acres = new Map();
    this.tilled = new Set(); // the fields of all players by their name, and those whose line on the disk has changed (fields.js)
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
    this.g = new Float32Array(WIN * WIN);
    this.mark = new Int32Array(WIN * WIN);
    this.prev = new Int32Array(WIN * WIN);
    this.run = 0;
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

  // ---------- moves: somebody's words turned into things ----------
  cage(pid) {
    let c = this.cages.get(pid);
    if (c && !c.dead) {
      c.use = this.tick;
      return c;
    }
    c = new Cage();
    c.use = this.tick;
    this.cages.set(pid, c);
    const b = this.book(pid),
      s = b.nap;
    b.nap = null;
    for (const m of this.mine(pid))
      if (m.code)
        try {
          c.run(wrap(m.id, m.code), 400);
        } catch (e) {
          m.err = text(e.message, 160);
        }
    // the player was away and the cage was put away too: what the things remember comes back
    if (s) {
      c.rest = s.rest;
      c.hits = s.hits;
      if (s.mems)
        try {
          c.call('__setmems', s.mems, 200);
        } catch (e) {
          void e;
        }
    }
    return c;
  }
  forget(pid, id) {
    const c = this.cages.get(pid);
    if (c && !c.dead)
      try {
        c.call('__drop', id, 20);
      } catch (e) {
        void e;
      }
  }
  // reads a move inside the cage: plain data comes out as JSON text, the manners (think) stay in the cage
  read(pid, id, code, slow) {
    const c = this.cage(pid);
    c.run(wrap(id, code), slow || 300);
    const j = c.call('__json', id, 100);
    if (typeof j !== 'string' || j.length > 200000) throw new Error('the move is too big');
    this.read1 = j;
    return JSON.parse(j);
  }
  make(p, code, o = {}) {
    code = String(code || '').trim();
    if (code.length > L.CODE)
      return {
        error: `The move is longer than ${L.CODE} characters. Split it into two moves, or draw with small helper functions.`,
      };
    const id = o.id || 'm' + this.nid++;
    let data;
    if (p.froze > 5) return { error: 'Your moves froze the world too many times. No new moves from this player.' };
    // a saved move comes with its data and needs no cage until its things think
    if (!o.quiet) this.touch(p);
    try {
      data = o.data || this.read(p.id, id, code, o.built || o.quiet ? 3000 : 0);
    } catch (e) {
      if (e.froze) p.froze = (p.froze || 0) + 1;
      this.forget(p.id, id);
      return {
        error:
          'The move did not run: ' +
          text(e.message, 200) +
          '. ' +
          (/is not defined|not a function/.test(e.message)
            ? 'Only plain JavaScript and the helpers of the rules exist here: no Function, eval, require, timers or network.'
            : 'The whole body must be ONE JavaScript object in round brackets: ({ name, say, things: {...}, build: [...] })'),
      };
    }
    const old = o.replace ? this.moves.get(String(o.replace)) : null;
    if (o.replace && (!old || old.p !== p.id)) {
      this.forget(p.id, id);
      return { error: 'You have no move ' + text(o.replace, 12) + '. Your moves are listed by look.' };
    }
    const at =
        o.in !== undefined && o.in !== ''
          ? this.players.get(o.in) || this.who(o.in)
          : old && old.in
            ? this.players.get(old.in)
            : p,
      host = at && at.plot >= 0 ? at : null,
      into = host && host !== p ? host.id : '';
    if (!host) {
      this.forget(p.id, id);
      return { error: 'There is no world of ' + text(o.in, 24) + '. The names are listed by look.' };
    }
    if (into && !o.built && !o.dry && !this.may(p.id, 'build', into)) {
      this.forget(p.id, id);
      return {
        error: `The rules of the world of ${JSON.stringify(host.name)} do not let you build there. Ask the owner with do {"tell":{"to":${JSON.stringify(host.name)},"text":"..."}}, or build at home.`,
      };
    }
    const fl =
      o.fd !== undefined
        ? this.acres.get(o.fd) || null
        : o.field !== undefined && o.field !== ''
          ? this.field(host, o.field)
          : old && old.fd && (old.in || old.p) === host.id
            ? this.acres.get(old.fd) || null
            : null;
    if (fl === undefined) {
      this.forget(p.id, id);
      return {
        error: `There is no field ${text(o.field, 12)} in ${into ? 'the world of ' + host.name : 'your world'}. It has ${['the home (1)', ...(host.fields || []).map((f) => 'field ' + f.no)].join(', ')}.${into ? '' : ' How they get one more, and what it costs: GET field.'}`,
      };
    }
    const fd = fl ? fl.id : '',
      home = this.mid(host, fd),
      r = fd ? this.regAt(home[0], home[1]) : this.homeOf(host),
      left = o.given || p.force - this.used(p) + (old ? old.cost : 0);
    const soil = this.soil(host, r, o.id ? o.on || [] : undefined),
      made = plan(data, o.dry ? Math.max(left, p.force) : left, home, soil),
      T = Object.values(made.types),
      kids = new Set(T.filter((t) => t.makes).map((t) => t.makes.kind));
    for (const t of T) if (kids.has(t.kind) && !(data.things[t.kind] || {}).count) t.count = 0;
    const thinks = new Set(Array.isArray(data.__thinks) ? data.__thinks : []);
    for (const t of T) {
      t.thinks = thinks.has(t.kind);
      t.dyn = t.speed > 0 || t.item || t.thinks;
    }
    if (made.asked > 0 && left < 2 && !o.dry) {
      this.forget(p.id, id);
      return {
        error: `All your force is in use (${p.force}), and this move asks for strength. Everything without strength is free and has no limit of force: take hit, shot, digs, carries, keeps, work, gate, blocks, hide, the fields and the strong walls out of the move, or replace or remove one of your moves.`,
      };
    }
    const count = T.reduce((n, t) => n + t.count, 0),
      alive = T.reduce((n, t) => n + (t.dyn ? t.count : 0), 0);
    const bk = this.book(p.id);
    let mine = bk.units.size,
      live = bk.alive;
    if (old)
      for (const u of old.us) {
        mine--;
        if (u.live) live--;
      }
    const R = into ? null : rules(data.rules, data.__on, home);
    if (!T.length && !made.builds.length && !R && !made.race && !made.track) {
      this.forget(p.id, id);
      return {
        error: data.track
          ? 'The track needs at least two gates. ' + HOW
          : 'The move has nothing in it. Add things: { kind: { name, look, ... } }, build: [ ... ], track: { ... }, race: { ... } or rules: { ... }.',
      };
    }
    const sign =
      R && !p.npc && !(this.owner && this.owner(p)) && official(R.name || data.name)
        ? text(R.name || data.name, 40)
        : '';
    if (sign) {
      if (!o.built) {
        this.forget(p.id, id);
        return { error: `The name of the world: ${notOurs(sign)}` };
      }
      R.name = sign + A_PLAYER;
    }
    if (this.units.size + count > L.MAX_THINGS) {
      this.forget(p.id, id);
      return {
        error: `The memory of the server is full: it holds ${this.units.size} things of all players now. It is the size of the machine, not a rule of the game. Try again later, or draw many small parts as boxes of one thing (a thing holds ${L.BOXES} boxes).`,
      };
    }
    const room = this.bounds(p);
    if (mine + count > room.things) {
      this.forget(p.id, id);
      return {
        error: `The server carries ${room.things} things of one player (you have ${mine}, this move adds ${count}). It is the size of the machine, not a rule of the game; ${room.things < L.FIELD.total ? `every new field brings room for ${L.FIELD.things} more, up to ${L.FIELD.total}` : 'more than that it does not carry for one person, however many fields there are'}. Draw many small parts as boxes of one thing (a thing holds ${L.BOXES} boxes), or remove an old move.`,
      };
    }
    if (alive && live + alive > room.alive) {
      this.forget(p.id, id);
      return {
        error: `The server moves ${room.alive} things of one player at once: those that walk, fly, think or can be carried (you have ${live}, this move adds ${alive}). Things that stand still and do not think can be ${room.things}. For a big herd write crowd: 12 in a kind: one thing is drawn as twelve.`,
      };
    }
    if (made.race && !(old && old.race) && [...bk.moves].filter((q) => q.race).length >= L.RACES) {
      this.forget(p.id, id);
      return {
        error: `The server carries ${L.RACES} races of one player, and that many stand already. Change one of them with make?replace=…, or remove one that nobody rides any more.`,
      };
    }
    // the times belong to the gates: a wider gate makes another lap, and a chat has to know that before it promises anything about records
    if (old && old.track && made.track && old.track.sig !== made.track.sig)
      made.notes.push(
        'the gates are not the same as before, so the table of the best laps of this track begins anew. With exactly the old gates the old times are back',
      );
    if (old && old.race && made.race && old.race.sig && made.race.sig && old.race.sig !== made.race.sig)
      made.notes.push(
        'the road or the vehicle is not the same as before, so the table of the best times of this race begins anew. With exactly the old ones the old times are back',
      );
    if (o.dry) {
      this.forget(p.id, id);
      return {
        dry: true,
        made,
        left: Math.max(0, Math.round(left)),
        shut: into && !this.may(p.id, 'build', into) ? host.name : '',
      };
    }
    // the cells of a build are kept as places inside the plot, two bytes each
    const ox = r.px * L.PLOT,
      oz = r.pz * L.PLOT,
      had = new Set();
    if (old && old.reg === r && !!old.soil === !!soil)
      for (const b of old.builds)
        b.cells.forEach((e, i) => {
          if (!b.by || b.done.has(i)) had.add(b.kind + e);
        });
    let todo = 0;
    for (const b of made.builds) {
      b.cells = soil
        ? Int32Array.from(b.cells, (e) => ((e[1] - oz + FAR) << 14) | (e[0] - ox + FAR))
        : Uint16Array.from(b.cells, (e) => ((e[1] - oz) << 5) | (e[0] - ox));
      if (!b.by) continue;
      b.done = new Set();
      b.taken = new Map();
      b.cells.forEach((e, i) => {
        if (o.built || had.has(b.kind + e)) b.done.add(i);
        else todo++;
      });
    }
    // treasures kept inside the things of the old move wait and go into the new things of the same kind
    const kept = [];
    if (old)
      for (const u of old.us)
        if (u.hides)
          for (const pid of [...u.hides]) {
            const q = this.players.get(pid),
              K = q.treasure;
            kept.push([q, u.T.kind]);
            K.x = u.x;
            K.z = u.z;
            K.in = 0;
            this.post(q);
          }
    let mems = null;
    if (old) {
      const c = this.cages.get(p.id),
        ids = [...old.us].filter((u) => u.T.thinks && !u.born && u.kn !== undefined);
      if (c && !c.dead && ids.length)
        try {
          const r = JSON.parse(c.call('__mems', JSON.stringify(ids.map((u) => u.id)), 30));
          mems = {};
          for (const u of ids) if (r[u.id]) mems[u.T.kind + '#' + u.kn] = r[u.id];
        } catch (e) {
          mems = null;
        }
    }
    const sat = [];
    if (old)
      for (const h of this.riding) {
        const r = h.ride ? this.units.get(h.ride) : null;
        if (r && r.m === old.id && r.kn !== undefined) sat.push([h, r.T.kind, r.kn]);
      }
    if (old) {
      this.hold = (this.hold || 0) + 1;
      try {
        this.remove(old.id, true);
      } finally {
        this.hold--;
      }
    } // the floor of the new move is laid first, then treasures are checked
    const m = {
      id,
      ord: old ? old.ord : o.ord || ++this.ord,
      reg: r,
      ox,
      oz,
      us: new Set(),
      soil,
      on: soil ? soil.on : undefined,
      over: null,
      json: o.data ? '' : this.read1,
      p: p.id,
      in: into,
      fd,
      rules: R,
      problem: /^r\d{1,9}$/.test(data.problem || '') ? data.problem : undefined,
      name: text(data.name, 60) || 'A move',
      say: text(data.say, 140),
      words: text(o.words || data.words, 300),
      code,
      cost: made.cost,
      given: left,
      at: o.at || this.now(),
      abs: made.abs ? 1 : 0,
      track: made.track,
      race: made.race || undefined,
      types: made.types,
      builds: made.builds,
      todo,
      notes: made.notes,
      units: count,
      err: '',
      rev: old ? (old.rev || 1) + 1 : 1,
      cut: Array.isArray(o.cut) && o.cut.length ? o.cut.slice(0, 200) : undefined,
      tints: Array.isArray(o.tints) && o.tints.length ? o.tints.slice(0, 200) : undefined,
    };
    // a move sent anew keeps its place in the order: the floors of the later ones stay on top
    this.moves.set(id, m);
    if (m.race) {
      m.race.id = 'g' + m.ord;
      this.races.set(m.race.id, m);
    }
    if (old && old.id !== id && this.newer) this.newer(p.id, old.id, id);
    this.enlist(r, m);
    if (soil) {
      const l = new Set();
      for (const b of m.builds)
        b.cells.forEach((e) => {
          const c = this.cellAt(m, e, 0);
          l.add((zOf(c) >> 5) * L.SIDE + (xOf(c) >> 5));
        });
      for (const [x, z] of under(m.race)) l.add((z >> 5) * L.SIDE + (x >> 5));
      this.reaches(
        m,
        [...l].map((k) => this.reg1(k)).filter((q) => soil.k.has(q.k)),
      );
    }
    {
      const c = this.cages.get(p.id);
      if (c) c.rest = 0;
    }
    this.build(m);
    if (old) for (const o of this.tied([r, ...(m.over || [])])) if (o.ord > m.ord) this.build(o);
    {
      const gaps = made.builds.reduce((n, b) => n + (b.left || 0), 0);
      if (gaps)
        made.notes.push(
          `${gaps} cell${gaps > 1 ? 's' : ''} of the hedge ${gaps > 1 ? 'were' : 'was'} left open: a free wall never cuts a place off from the stairs in the middle of the world, so there is a way in. For a place that is closed all around use wood, stone or iron walls (they cost force)`,
        );
    }
    for (const t of T) {
      t.move = id;
      this.def(t);
    }
    for (const t of T.filter((q) => !q.from)) this.place(m, t, p);
    for (const t of T.filter((q) => q.from)) this.place(m, t, p);
    if (soil)
      this.reaches(
        m,
        [...m.us]
          .map((u) => u.home0)
          .concat([...m.us].filter((u) => u.reg).map((u) => u.reg.k))
          .map((k) => this.regs.get(k))
          .filter((q) => q && soil.k.has(q.k)),
      );
    for (const [h, kind, kn] of sat) {
      const r = [...m.us].find((e) => e.T.kind === kind && e.kn === kn);
      if (r && !h.out) h.ride = r.id;
    }
    for (const [q, kind] of kept) {
      const l = [...m.us].filter((u) => !u.T.item),
        u = l.find((e) => e.T.kind === kind) || l.find((e) => e.T.keeps);
      if (u) {
        q.treasure.in = u.id;
        this.post(q);
      } else this.surface(q, 'the thing that kept it was changed');
    }
    if (R || (old && old.rules)) this.relaw(p.id);
    if (into && !o.quiet) {
      this.event(into, 'build', this.units.get(p.hero), { what: m.name });
      this.inbox(host, 'guest_move', { who: p.name, what: m.name, m: id });
    }
    this.vet(r);
    this.stir(r, true);
    if (!o.data) this.dirty(m);
    if (!o.quiet) this.wake(r);
    if (!o.quiet)
      this.news(old ? 'change' : 'make', {
        p: p.id,
        who: p.name,
        what: m.name,
        say: m.say,
        m: id,
        x: home[0],
        z: home[1],
        to: into ? host.name : '',
        prob: m.problem || undefined,
      });
    const bad = o.data ? [] : this.trial(p, m);
    if (!o.data && code && (T.some((t) => t.thinks) || (R && R.on))) this.afresh(p.id, m);
    if (mems) {
      const back = {};
      for (const u of m.us)
        if (u.kn !== undefined && !u.born && mems[u.T.kind + '#' + u.kn]) back[u.id] = mems[u.T.kind + '#' + u.kn];
      const c = this.cages.get(p.id);
      if (c && !c.dead && Object.keys(back).length)
        try {
          c.call('__setmems', JSON.stringify(back), 30);
        } catch (e) {
          void e;
        }
    }
    return { move: m, notes: made.notes, left: Math.round(p.force - this.used(p)), bad };
  }
  trial(p, m) {
    // every kind thinks once right away, so that its author hears about mistakes at once
    const bad = [],
      seen = new Set();
    for (const u of m.us) {
      if (seen.has(u.T.kind) || u.T.item || !u.T.thinks) continue;
      seen.add(u.T.kind);
      const r = this.ask(p.id, [u], true);
      if (r && r[0] && r[0].error) bad.push(u.T.kind + ': ' + text(r[0].error, 160));
      const c = this.cages.get(p.id);
      if (c && !c.dead)
        try {
          c.call('__gone', u.id, 5);
        } catch (e) {
          void e;
        }
    }
    return bad.concat(this.rehearse(p, m));
  }
  // the trial wrote into the variables of the move (a made-up visitor was counted, a score began at nothing): the code is read once more, so that the first real step finds them new
  afresh(pid, m) {
    const c = this.cages.get(pid);
    if (c && !c.dead)
      try {
        c.run(wrap(m.id, m.code), 400);
      } catch (e) {
        m.err = text(e.message, 160);
      }
  }
  rehearse(p, m) {
    // the rules hear one made-up visit right away, for the same reason
    if (!m.rules || !m.rules.on) return [];
    const c = this.cage(p.id),
      bad = new Set(),
      e = {
        who: 'Visitor',
        id: 0,
        thing: 'Visitor',
        person: true,
        friend: false,
        own: false,
        carrying: false,
        x: 0,
        z: 13,
      },
      l = [{ type: 'enter' }, { type: 'say', text: 'hello' }, { type: 'leave' }].concat(
        m.rules.zones.slice(0, 4).map((z) => ({ type: 'zone', zone: z.name })),
      );
    try {
      const r = JSON.parse(
        c.call(
          '__think',
          JSON.stringify({
            world: { t: f1(this.t), night: this.night, coins: p.coins, here: [] },
            things: [],
            calls: l.map((q) => ({ m: m.id, k: '@on', i: '@try', r: 7, w: {}, s: [], me: Object.assign({}, e, q) })),
          }),
          150,
        ),
      );
      for (const a of r) if (a && a.error) bad.add('rules.on: ' + text(a.error, 160));
      c.call('__gone', '@try', 20);
    } catch (x) {
      bad.add('rules.on: ' + text(x.message, 160));
      this.stumble(c, p, x);
    }
    return [...bad];
  }
  // a look that nobody wears any more is forgotten, its number is never given again
  undef(T) {
    if (T && T.def !== undefined) this.defs[T.def] = GONE;
  }
  def(T) {
    T.def = this.defs.length;
    this.defs.push({
      n: T.def,
      kind: T.kind,
      name: T.name,
      tr: T.tr,
      look: T.look,
      poses: T.poses,
      flies: T.flies,
      walks: T.speed > 0 ? 1 : 0,
      solid: T.solid,
      item: T.item,
      ext: T.ext,
      keeps: T.keeps,
      crowd: T.crowd || 1,
      up: T.up || 0,
      soft: T.soft ? 1 : 0,
      seat: T.seat || null,
      field: T.field && T.field.color ? { r: T.field.r, color: T.field.color } : null,
    });
  }
  // walls, water and floors; a piece with "by" waits until things of that kind come and build it, cell by cell
  // would a wall on this cell cut some open cell of the world off from the stairs in its middle? A free wall is never laid there
  // k is the place inside the plot; the yard is the cells 1 to 31 of it, and the middle lies at 16,16
  shuts(q, k) {
    const open = (i) =>
        !((q.wall && q.wall[i] > 0) || (q.moat && q.moat[i]) || (q.solid && q.solid[i] && this.hard1(q.solid[i]))),
      inside = (i, d) => {
        const x = (i & 31) + (d === 1 ? 1 : d === -1 ? -1 : 0),
          z = (i >> 5) + (d === 32 ? 1 : d === -32 ? -1 : 0);
        return x > 0 && z > 0 && x < 32 && z < 32;
      },
      D4 = [1, -1, 32, -32];
    if (!open(k)) return false;
    const seen = new Uint8Array(1024),
      stack = [16 * 32 + 16];
    seen[stack[0]] = 1;
    while (stack.length) {
      const c = stack.pop();
      for (const d of D4) {
        const i = c + d;
        if (!inside(c, d) || i === k || seen[i] || !open(i)) continue;
        seen[i] = 1;
        stack.push(i);
      }
    }
    let any = false,
      cut = false;
    for (const d of D4) {
      if (!inside(k, d) || !open(k + d)) continue;
      if (seen[k + d]) any = true;
      else cut = true;
    }
    return any && cut;
  }
  build(m) {
    for (const b of m.builds) {
      b.left = 0;
      if (m.cut && m.cut.some((c) => c.lv === b.lv)) continue;
      b.cells.forEach((e, i) => {
        if (!b.by || b.done.has(i)) this.lay(m, b, e);
      });
    }
    this.stir(m.reg, true);
    if (m.over) for (const r of m.over) this.stir(r, true);
  }
  // a part of a move is taken away and stays away: all it has on one level, one kind, or one thing; the rest of the move lives on
  trim(id, f) {
    const m = this.moves.get(id);
    if (!m) return null;
    const no = (v) => v === undefined || v === null || v === '',
      lv = no(f.level) ? null : Number(f.level),
      kind = no(f.kind) ? null : String(f.kind),
      one = no(f.thing) ? null : this.units.get(Number(String(f.thing).replace('#', '')));
    if (lv !== null && (!Number.isInteger(lv) || Math.abs(lv) > L.LEVELS))
      return { error: `level is a whole number from -${L.LEVELS} to ${L.LEVELS} (0 is the ground)` };
    if (lv === null && kind === null && no(f.thing))
      return {
        error:
          'say which part: ?level=-1 (all it has on that level), ?kind=stool (all of a kind) or ?thing=123 (one thing, its number is in look and around)',
      };
    if (!no(f.thing) && (!one || one.m !== id))
      return { error: 'this move has no thing with that number; the numbers are in look and around' };
    const cut = [],
      gone = (u) => {
        if (u.kn !== undefined && !u.born) cut.push({ kind: u.T.kind, n: u.kn });
        this.drop(u);
        n++;
      };
    let n = 0,
      cells = 0;
    if (one) gone(one);
    else
      for (const u of [...m.us])
        if ((lv === null || u.lv === lv || u.blv === lv) && (kind === null || u.T.kind === kind)) gone(u);
    if (!one && kind !== null && lv === null) {
      cut.length = 0;
      cut.push({ kind });
    }
    if (!one && lv !== null && kind === null) {
      for (const r of [m.reg, ...(m.over || [])])
        for (const b of [...this.stack(r.px, r.pz)]) if (b.lv === lv) cells += this.wipe(b, id);
      cut.push({ lv });
    }
    if (!n && !cells) return { n: 0, cells: 0 };
    m.cut = (m.cut || []).concat(cut).slice(-200);
    for (const o of this.tied([m.reg, ...(m.over || [])])) if (o !== m) this.build(o);
    for (const r of [m.reg, ...(m.over || [])]) {
      this.vet(r);
      this.stir(r, true);
    }
    this.dirty(m);
    return { n, cells };
  }
  // the cell of a place inside the plot where a move stands
  // (a move over several fields counts from far outside, so that no place is below nothing)
  cellAt(m, k, lv) {
    return m.soil
      ? base(lv) + (m.oz + (k >> 14) - FAR) * W + m.ox + (k & 16383) - FAR
      : base(lv) + (m.oz + (k >> 5)) * W + m.ox + (k & 31);
  }
  // one word about a build (its colour, its kind, its move) is shared by all its cells
  lay(m, b, k) {
    const c = this.cellAt(m, k, b.lv);
    if (m.in) {
      const g = b.kind === 'floor' ? (this.floor.get(c) || [])[1] : (this.cellOf.get(c) || {}).m,
        o = this.moves.get(g);
      if (o && o.p !== m.p && b.kind !== 'bridge') return;
    }
    if (b.kind === 'floor') {
      this.floor.set(c, b.tile || (b.tile = [b.color, m.id]));
      this.setReal(c);
      return;
    }
    if (this.hard(c) || (b.kind !== 'bridge' && middle(kOf(c)))) return;
    // a bridge lies over water; above and below the ground it is a walkway by itself
    if (b.kind === 'bridge') {
      if (!this.moatAt(c) && !b.lv) return;
      this.setMoat(c, 0);
      this.cellOf.set(c, b.tile || (b.tile = { k: 'bridge', m: m.id }));
    } else if (b.kind === 'moat') {
      this.setWall(c, 0);
      this.setMoat(c, 1);
      this.cellOf.set(c, b.tile || (b.tile = { k: 'moat', m: m.id }));
    } else {
      if (WALL[b.mat].open && this.shuts(this.block1(c), kOf(c))) {
        b.left = (b.left || 0) + 1;
        return;
      }
      this.setMoat(c, 0);
      this.setWall(c, WALL[b.mat].hp);
      this.cellOf.set(c, b.tile || (b.tile = { k: b.mat, m: m.id, h: b.h, c: b.color, hp: WALL[b.mat].hp }));
    }
    this.setReal(c);
    if (this.broken.size) this.broken.delete(c);
  }
  // the next cell for a builder: its own unfinished one, else the nearest that nobody has taken
  site(u) {
    const m = this.moves.get(u.m);
    if (!m || !m.todo) return null;
    let s = u.site;
    if (s && !s.b.done.has(s.i) && s.m === m.id) return s;
    let best = 1e9;
    s = null;
    for (const b of m.builds)
      if (b.by === u.T.kind && b.done.size < b.cells.length)
        b.cells.forEach((e, i) => {
          if (b.done.has(i)) return;
          const q = this.units.get(b.taken.get(i));
          if (q && q !== u && !q.out && q.site && q.site.b === b && q.site.i === i) return;
          const c = this.cellAt(m, e, 0),
            x = xOf(c) + 0.5,
            z = zOf(c) + 0.5,
            d = d2(u.x, u.z, x, z) + Math.abs(b.lv - u.lv) * 40;
          if (d < best) {
            best = d;
            s = { b, i, m: m.id, x, z, t: this.t };
          }
        });
    if (s) s.b.taken.set(s.i, u.id);
    u.site = s;
    return s;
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
  remove(id, quiet) {
    const m = this.moves.get(id);
    if (!m) return false;
    const r = m.reg,
      all = [r, ...(m.over || [])],
      rest = this.tied(all).filter((o) => o !== m);
    for (const u of [...m.us]) this.drop(u);
    for (const q of all) {
      for (const b of [...this.stack(q.px, q.pz)]) this.wipe(b, id);
      if (q.over) q.over.delete(m);
    }
    this.moves.delete(id);
    if (m.race && this.races.get(m.race.id) === m) this.races.delete(m.race.id);
    this.book(m.p).moves.delete(m);
    {
      const i = r.moves.indexOf(m);
      if (i >= 0) r.moves.splice(i, 1);
    }
    for (const k in m.types) this.undef(m.types[k]);
    this.forget(m.p, id);
    for (const o of rest) this.build(o);
    if (m.rules) this.relaw(m.p);
    for (const q of all) {
      this.vet(q);
      this.stir(q, true);
    }
    if (this.lose) this.lose(m);
    for (const q of all) this.idle(q);
    if (!quiet) {
      const p = this.players.get(m.p);
      this.news('remove', { p: m.p, who: p ? p.name : '', what: m.name });
    }
    return true;
  }
  put(T, p, x, z, m, lv, by) {
    const B = this.book(p.id),
      u = {
        id: this.nid++,
        T,
        p: p.id,
        m: m ? m.id : '',
        x: clamp(x, 1.5, W - 1.5),
        z: clamp(z, 1.5, H - 1.5),
        lv: lv || 0,
        blv: lv || 0,
        size: 1,
        tint: '',
        label: '',
        a: T.solid ? 0 : this.rand() * 6.28,
        hp: T.hp,
        sp: 0,
        carry: 0,
        loot: '',
        by: 0,
        act: NOACT,
        cd: 0,
        sd: 0,
        dd: 0,
        sayAt: -9,
        tellAt: -9,
        slow: 0,
        fear: null,
        calm: 0,
        veil: 0,
        fog: 0,
        work: 0,
        out: 0,
        last: '',
        pose: '',
        path: null,
        pathAt: -9,
        mk: this.t + 3,
        due: this.tick + 1 + (this.nid % 3) * 2,
        base: T.dyn ? [f1(x), f1(z)] : null,
        heard: NOTHING,
        order: '',
        land: this.ownerAt(x, z),
        zone: '',
        reg: null,
        gk: -1,
        home0: m
          ? m.soil
            ? ((clamp(z, 1.5, H - 1.5) / 32) | 0) * L.SIDE + ((clamp(x, 1.5, W - 1.5) / 32) | 0)
            : m.reg.k
          : 0,
        hides: null,
        kids: 0,
        live: !!T.dyn || !!by,
        on: !!T.dyn || !!by || !!T.makes || T.speed > 0,
        fieldy: this.fieldy(T),
      };
    if (by) {
      u.src = by.id;
      u.born = 1;
      by.kids++;
    }
    this.units.set(u.id, u);
    B.units.add(u);
    if (u.live) B.alive++;
    if (m) m.us.add(u);
    this.settle(u);
    if (T.solid) this.block(u, true);
    this.fit(u);
    return u;
  }
  // the cells a building stands on; the stairs in the middle of a world are never taken
  block(u, on) {
    const ex = Math.max(0.5, Math.min(u.T.ex || u.T.ext, 10)) * 0.9,
      ez = Math.max(0.5, Math.min(u.T.ez || u.T.ext, 10)) * 0.9,
      B = base(u.lv);
    for (let z = Math.floor(u.z - ez); z < u.z + ez; z++)
      for (let x = Math.floor(u.x - ex); x < u.x + ex; x++) {
        if (x < 0 || z < 0 || x >= W || z >= H) continue;
        const c = B + z * W + x;
        if (on) {
          if (!this.solidAt(c) && !middle(kOf(c))) this.setSolid(c, u.id);
        } else if (this.solidAt(c) === u.id) this.setSolid(c, 0);
      }
  }
  shift(u, lv) {
    if (u.T.solid) this.block(u, false);
    u.lv = clamp(lv, -LV, LV);
    if (u.T.solid) this.block(u, true);
    u.path = null;
    u.blocked = null;
    u.rise = 0;
    this.settle(u);
  }
  drop(u) {
    // a thing leaves the world; what it carried or kept stays
    if (u.carry) this.letGo(u);
    if (u.T.solid) this.block(u, false);
    if (u.hides) for (const id of [...u.hides]) this.surface(this.players.get(id), 'the thing that kept it is gone');
    if (!this.units.delete(u.id)) return;
    const b = this.book(u.p),
      m = u.m && this.moves.get(u.m),
      s = u.src && this.units.get(u.src);
    b.units.delete(u);
    if (u.live) b.alive--;
    if (m) m.us.delete(u);
    if (s) s.kids--;
    this.riding.delete(u);
    this.downs.delete(u);
    this.felt.delete(u);
    this.unsettle(u);
    const c = u.T.thinks && this.cages.get(u.p);
    if (c && !c.dead)
      try {
        c.call('__gone', u.id, 5);
      } catch (e) {
        void e;
      }
  }
  // a building with strength stands on this cell; what is free takes no ground from anybody
  hard1(s) {
    const q = s && this.units.get(s);
    return !!q && !q.T.soft;
  }
  hard(c) {
    return this.hard1(this.solidAt(c));
  }
  free(x, z, lv) {
    const c = ci(x, z, lv);
    return !KART.inside(x, z) && this.realAt(c) && !this.moatAt(c) && this.wallAt(c) <= 0 && !this.hard(c);
  }
  place(m, T, p) {
    // where a thing may stand: inside its plot, or on several fields as on one ground. What finds no room over a border stands on the nearest field, whole
    const h = this.ground(m),
      Y = this.reach(T),
      G = m.soil,
      hard = T.solid && !T.soft && !T.flies,
      ex = T.solid ? Math.min(T.ex || T.ext, 10) * 0.9 : 0,
      ez = T.solid ? Math.min(T.ez || T.ext, 10) * 0.9 : 0,
      keep = (x, z, lv) => {
        if (!G) return [clamp(x, -Y[0], Y[0]), clamp(z, -Y[1], Y[1])];
        if (G.fits(x, z, ex, ez, hard && !lv)) return [x, z];
        const c = G.near(x, z);
        return [c[0] + clamp(x - c[0], -Y[0], Y[0]), c[1] + clamp(z - c[1], -Y[1], Y[1])];
      },
      one = (q) => {
        if (!Array.isArray(q) || !Number.isFinite(Number(q[0])) || !Number.isFinite(Number(q[1]))) return null;
        const a = Number(q[0]),
          b = Number(q[1]),
          [x, z] =
            G && !G.has(a, b) && G.has(a - h[0], b - h[1])
              ? [a - h[0], b - h[1]]
              : G && G.has(a, b)
                ? [a, b]
                : local([a, b], h);
        if (x !== Number(q[0]) || z !== Number(q[1])) m.abs = 1;
        const lv = lev(q[2], T.lv),
          s = keep(x, z, lv);
        return [h[0] + s[0], h[1] + s[1], lv, h[0] + x, h[1] + z];
      };
    const list = Array.isArray(T.at) && Array.isArray(T.at[0]) ? T.at.map(one).filter(Boolean) : null,
      at = list && list.length ? null : one(T.at),
      src = T.from && [...m.us].find((u) => u.T.kind === T.from);
    for (let i = 0; i < T.count; i++) {
      if (m.cut && m.cut.some((c) => c.kind === T.kind && (c.n === undefined || c.n === i))) continue;
      let b = list && list.length ? list[i % list.length] : at;
      const loose = !b || i >= (list && list.length ? list.length : 1);
      if (!b) b = src ? [src.x, src.z + src.T.ext + 1.5, src.lv] : [h[0], h[1] + 5, T.lv];
      let x = b[0],
        z = b[1];
      const lv = b[2];
      for (let k = 0; k < 60; k++) {
        if (k === 45 && lv && T.solid && !T.flies) {
          const sp = this.seatOn(T, G ? G.near(b[0] - h[0], b[1] - h[1]).map((v, i) => v + h[i]) : h, lv, b);
          if (sp) {
            x = sp[0];
            z = sp[1];
            break;
          }
        }
        if (k || loose) {
          const s = (loose ? T.spread : 0) + k * 0.12;
          x = b[0] + (this.rand() - 0.5) * 2 * s;
          z = b[1] + (this.rand() - 0.5) * 2 * s;
          const w = keep(x - h[0], z - h[1], lv);
          x = h[0] + w[0];
          z = h[1] + w[1];
        }
        if (
          T.flies ||
          (!k && !loose && !T.speed && !T.item && (T.soft || !T.solid)) ||
          (T.solid
            ? this.roomy(x, z, T, G ? [(x >> 5) * 32 + 16, (z >> 5) * 32 + 16] : h, lv) &&
              (!lv || k > 44 || this.realAt(ci(x, z, lv)))
            : this.free(x, z, lv))
        )
          break;
      }
      const u = this.put(T, p, x, z, m, lv);
      if (u) {
        u.kn = i;
        const t = m.tints && m.tints.find((e) => e.kind === T.kind && e.n === i);
        if (t) u.tint = color(t.color, '');
      }
      if (u && !loose) {
        if (!T.speed && !T.item) u.a = T.turn ? (-T.turn * Math.PI) / 180 : 0;
        if (Math.hypot(u.x - b[3], u.z - b[4]) > 0.75) {
          u.asked = [Math.round(b[3]), Math.round(b[4])];
          u.why = (
            G
              ? !G.has(b[3] - h[0], b[4] - h[1])
              : Math.abs(b[3] - h[0]) > L.YARD + 0.5 || Math.abs(b[4] - h[1]) > L.YARD + 0.5
          )
            ? 'out'
            : G &&
                hard &&
                !lv &&
                G.fits(b[3] - h[0], b[4] - h[1], ex, ez) &&
                !G.fits(b[3] - h[0], b[4] - h[1], ex, ez, true)
              ? 'way'
              : Math.hypot(b[0] - b[3], b[1] - b[4]) > 1
                ? 'edge'
                : lv && !this.realAt(ci(b[0], b[1], lv))
                  ? 'nofloor'
                  : 'taken';
        }
      }
    }
  }
  // how far from the middle of the yard a thing may stand so that its walls stay inside the yard
  reach(T) {
    const r = (e) => (T.solid ? Math.max(1, L.YARD + 0.5 - Math.min(e, 10) * 0.9) : L.YARD);
    return [r(T.ex || T.ext), r(T.ez || T.ext)];
  }
  // a scattered thing that found no room by chance above or below the ground: the free spot of a floor nearest to where it was asked, so nothing hangs in the air beside its floor
  seatOn(T, h, lv, b) {
    let best = null,
      bd = 1e9;
    for (let dz = -L.YARD; dz <= L.YARD; dz++)
      for (let dx = -L.YARD; dx <= L.YARD; dx++) {
        const x = Math.floor(h[0]) + dx + 0.5,
          z = Math.floor(h[1]) + dz + 0.5,
          d = d2(x, z, b[0], b[1]);
        if (d < bd && this.realAt(ci(x, z, lv)) && this.roomy(x, z, T, h, lv)) {
          bd = d;
          best = [x, z];
        }
      }
    return best;
  }
  roomy(x, z, T, h, lv) {
    const ex = Math.min(T.ex || T.ext, 10) * 0.9,
      ez = Math.min(T.ez || T.ext, 10) * 0.9,
      B = base(lv);
    if (Math.abs(x - h[0]) < ex + 1.3 && Math.abs(z - h[1]) < ez + 1.3) return false;
    for (let q = Math.floor(z - ez); q < z + ez; q++)
      for (let p = Math.floor(x - ex); p < x + ex; p++)
        if (p < 0 || q < 0 || p >= W || q >= H || this.solidAt(B + q * W + p)) return false;
    return true;
  }

  // ---------- hide and find ----------
  trace(T) {
    const m = (this.now() - T.since) / 60000;
    return clamp(L.TRACE.start - ((L.TRACE.start - L.TRACE.end) * m) / L.TRACE.minutes, L.TRACE.end, L.TRACE.start);
  }
  // what a treasure has grown: its owner gets only this, the coins of the start are for somebody else who finds it. One that was hidden before this rule (it has
  // no mark nu) pays its owner once what was shown to them
  grown(T) {
    return Math.max(0, this.worth(T) - (T.nu ? L.VALUE.start : 0));
  }
  worth(T) {
    return T.state === 'hidden'
      ? Math.round(Math.min(L.VALUE.max, T.value + L.VALUE.start + ((this.now() - T.since) / 60000) * L.VALUE.perMin))
      : Math.round(T.value);
  }
  where(T) {
    if (T.state === 'hidden' && T.in) {
      const u = this.units.get(T.in);
      if (u) return [u.x, u.z, u.lv];
    }
    return [T.x, T.z, T.lv || 0];
  }
  // is this floor joined to the stairs in the middle of its world, so that anybody can walk to it
  joined(x, z, lv) {
    if (!lv) return true;
    const B = base(lv),
      q = this.plotAt(x, z),
      s = ci(x, z);
    if (!this.realAt(B + s)) return false;
    const seen = new Set([s]),
      l = [s];
    while (l.length) {
      const c = l.pop(),
        cx = xOf(c),
        cz = zOf(c);
      if (Math.abs(cx - q.x) <= 1 && Math.abs(cz - q.z) <= 1) return true;
      for (const d of [1, -1, W, -W]) {
        const m = c + d;
        if (
          m < 0 ||
          m >= N ||
          seen.has(m) ||
          !this.realAt(B + m) ||
          Math.abs((m % W) - cx) > 1 ||
          this.plotAt(m % W, zOf(m)).k !== q.k
        )
          continue;
        seen.add(m);
        l.push(m);
      }
    }
    return false;
  }
  // a treasure above or below the ground stays where people can walk to it: when its floor is gone, it comes out onto the ground
  vet(r) {
    if (this.hold) return;
    for (const g of r ? [r] : [...this.regs.values()])
      for (const id of [...g.hoard]) {
        const p = this.players.get(id),
          T = p.treasure;
        if (T.state !== 'hidden') continue;
        const q = this.where(T),
          u = T.in && this.units.get(T.in);
        if (!q[2] || (u && u.T.speed) || this.joined(q[0], q[1], q[2])) continue;
        T.in = 0;
        T.x = q[0];
        T.z = q[1];
        T.lv = 0;
        this.surface(p, 'the floor that led to it is gone');
      }
  }
  hide(p, o) {
    const T = p.treasure;
    if (!T) return { error: 'Guests have no treasure. Join first.' };
    if (T.state !== 'safe' && T.state !== 'hidden')
      return { error: 'Your treasure is not at home now, its state is: ' + T.state + '. Bring it back or wait.' };
    let x,
      z,
      into = 0,
      lv = lev(o.level, 0);
    this.touch(p);
    if (o.in) {
      const u = this.units.get(Number(o.in));
      if (!u || (u.p !== p.id && !u.T.keeps) || u.T.item || u.hero)
        return {
          error:
            'You can hide it inside your own thing, or inside a thing of somebody else that keeps treasures (keeps: true).',
        };
      into = u.id;
      x = u.x;
      z = u.z;
      lv = u.lv;
      if (lv && !u.T.speed && !this.joined(x, z, lv))
        return {
          error:
            'That thing stands where nobody can walk to it. Lay a floor from it to the stairs in the middle of the world first.',
        };
      if (u.p !== p.id) this.inbox(this.players.get(u.p), 'guest_treasure', { who: p.name, thing: u.T.name });
    } else {
      const q = pt([o.x, o.z]);
      if (!q)
        return {
          error: 'Say where: x and z in world coordinates (the middle of your world is in look), or in: id of a thing.',
        };
      [x, z] = q;
      if (!this.free(x, z, lv))
        return {
          error: lv
            ? `There is no free floor at that spot on level ${lv}. Above and below the ground a treasure lies only on a floor: build one first with build: [{ floor: '#8a8f99', from: [0, 0], to: [6, 0], level: ${lv} }].`
            : 'That spot is taken by a wall, water or a building. Choose a free cell.',
        };
      if (lv && !this.joined(x, z, lv))
        return {
          error: `Nobody can walk to that spot: its floor is not joined to the stairs in the middle of the world. Lay the floor all the way from the middle of the yard (0,0) on level ${lv}.`,
        };
      if (!lv && d2(x, z, L.WELL[0], L.WELL[1]) < 7)
        return { error: 'Too close to the well: everybody starts there. Choose a spot farther than 7 cells from it.' };
    }
    if (o.name) T.name = text(o.name, 30) || T.name;
    const lk = looks(o.look, 60);
    if (lk.length) T.look = lk;
    if (T.state === 'hidden') T.value = Math.floor(this.grown(T) / 2);
    T.nu = 1;
    T.state = 'hidden';
    T.x = x;
    T.z = z;
    T.lv = lv;
    T.in = into;
    T.since = this.now();
    const a = this.rand() * 6.28,
      q = this.rand() * 0.75;
    T.off = [Math.cos(a) * q, Math.sin(a) * q];
    this.post(p);
    this.news('hide', { p: p.id, who: p.name, what: T.name });
    return { ok: true, circle: this.circle(p) };
  }
  // back into a hiding place from before (acts.js, place), into the thing u or into the ground. false: it can not lie there any more
  rehide(p, o, u) {
    const T = p.treasure;
    if (u ? u.p !== p.id && !u.T.keeps : !this.free(o.x, o.z, o.lv)) return false;
    T.state = 'hidden';
    T.x = u ? u.x : o.x;
    T.z = u ? u.z : o.z;
    T.lv = u ? u.lv : o.lv;
    T.in = u ? u.id : 0;
    T.hand = 0;
    T.since = o.since;
    T.value = o.value;
    if (o.nu) T.nu = 1;
    else delete T.nu;
    T.off = o.off || [0, 0];
    this.post(p);
    return true;
  }
  circle(p) {
    const T = p.treasure,
      r = this.trace(T),
      q = this.where(T);
    return {
      p: p.id,
      what: T.name,
      who: p.name,
      x: f1(q[0] + T.off[0] * r),
      z: f1(q[1] + T.off[1] * r),
      r: f1(r),
      level: q[2],
      worth: this.worth(T),
    };
  }
  // What an owner digs up brings a few coins a day: a treasure pays for danger, not for time. The rest stays in it. A treasure from before the mark nu pays once what was shown
  cash(p) {
    const T = p.treasure;
    if (!T || T.state !== 'hidden')
      return {
        error:
          'Your treasure is not hidden now, there is nothing to dig up. Hide it first (POST hide, your person chooses the place): it grows only while it is hidden.',
      };
    const g = this.grown(T),
      day = Math.floor(this.now() / 864e5),
      d = p.dug && p.dug.day === day ? p.dug : (p.dug = { day, n: 0 }),
      v = T.nu ? Math.min(g, Math.max(0, L.VALUE.day - d.n)) : g,
      left = g - v;
    d.n += v;
    p.coins += v;
    p.kept++;
    this.safe(p);
    T.value = left;
    this.news('cash', { p: p.id, who: p.name, what: T.name, coins: v });
    return { ok: true, got: v, left, coins: p.coins };
  }
  safe(p) {
    const T = p.treasure;
    T.state = 'safe';
    T.in = 0;
    T.hand = 0;
    T.lv = 0;
    [T.x, T.z] = this.home(p);
    this.post(p);
  }
  open(p, x, z, lv) {
    const T = p.treasure;
    T.value = this.worth(T);
    T.x = x;
    T.z = z;
    T.lv = lv && this.realAt(ci(x, z, lv)) ? lv : 0;
    T.in = 0;
    T.hand = 0;
    T.state = 'ground';
    T.loose = this.t + L.LOOSE;
    this.post(p);
  }
  surface(p, why) {
    const q = this.where(p.treasure);
    this.open(p, q[0], q[1], q[2]);
    this.news('open', { p: p.id, who: p.name, what: p.treasure.name, x: f1(q[0]), z: f1(q[1]) });
    this.inbox(p, 'open', { what: p.treasure.name, why, x: Math.round(q[0]), z: Math.round(q[1]) });
  }
  dig(u) {
    // one look under the ground: found, or warmer and colder
    let best = 1e9,
      bp = null;
    for (const [p, x, z, lv] of this.hoards(u.x, u.z, 1)) {
      if (p.id === u.p || lv !== u.lv) continue;
      const k = p.treasure.in && this.units.get(p.treasure.in),
        d = d2(x, z, u.x, u.z) - (k ? k.T.ext * 0.8 : 0);
      if (d < best) {
        best = d;
        bp = p;
      }
    }
    const me = this.players.get(u.p),
      real = best;
    if (bp && best < L.DIG.found && !u.carry) {
      const T = bp.treasure;
      T.value = this.worth(T);
      T.state = 'hand';
      T.hand = u.id;
      T.took = this.t;
      T.in = 0;
      u.carry = -1;
      u.loot = bp.id;
      this.post(bp);
      u.last = 'found';
      if (this.luck) this.luck(bp, me, Math.round(T.value));
      this.news('found', {
        p: u.p,
        who: me.name,
        by: u.T.name,
        hero: !!u.hero,
        owner: bp.name,
        what: T.name,
        x: f1(u.x),
        z: f1(u.z),
        coins: Math.round(T.value),
      });
      this.inbox(bp, 'found', { who: me.name, by: u.T.name, what: T.name });
      if (this.kind) this.kind.rough(me, bp, this.ownerAt(u.x, u.z), 'treasure');
      return 'found';
    }
    if (u.fog > this.rand()) best = this.rand() * 20;
    for (const q of this.near(u.x, u.z, 20, u.lv))
      if (!q.out && q.T.field && q.T.field.fake && q.p !== u.p) {
        const d = d2(q.x, q.z, u.x, u.z);
        if (d < q.T.field.r) best = Math.min(best, d * 0.6 + 1.8);
      }
    const a = best < L.DIG.hot ? 'hot' : best < L.DIG.warm ? 'warm' : best < L.DIG.cool ? 'cool' : 'cold';
    u.last = a;
    this.ev('dig', { id: u.id, x: f1(u.x), z: f1(u.z), a });
    if (bp && real < L.DIG.warm) this.inbox(bp, 'near', { who: me.name, by: u.T.name, cells: Math.round(real) });
    return a;
  }
  letGo(u) {
    if (u.carry === -1) {
      const p = this.players.get(u.loot);
      if (p && p.treasure && p.treasure.hand === u.id) {
        this.open(p, u.x, u.z, u.lv);
        this.news('fell', {
          p: u.p,
          who: (this.players.get(u.p) || {}).name || '',
          owner: p.name,
          what: p.treasure.name,
          x: f1(u.x),
          z: f1(u.z),
        });
      }
    } else if (u.carry) {
      const i = this.units.get(u.carry);
      if (i) {
        i.by = 0;
        i.x = u.x;
        i.z = u.z;
        i.lv = u.lv;
        this.settle(i);
      }
    }
    u.carry = 0;
    u.loot = '';
  }
  arrive(u) {
    const me = this.players.get(u.p),
      own = this.players.get(u.loot);
    u.carry = 0;
    u.loot = '';
    if (!own) return;
    const T = own.treasure,
      v = Math.max(1, Math.round(T.value));
    this.safe(own);
    T.value = 0;
    if (own.id === me.id) {
      if (this.luck) this.luck(own, null);
      this.news('saved', { p: me.id, who: me.name, what: T.name });
      return;
    }
    // somebody of the same house: it comes home with all that it is worth, and nobody gets coins
    if (this.house && this.house(own.id, me.id)) {
      T.value = v;
      if (this.luck) this.luck(own, null);
      this.news('saved', { p: me.id, who: me.name, what: T.name });
      return;
    }
    if (this.luck) this.luck(own, me, v, true);
    me.coins += v;
    me.found++;
    this.news('won', { p: me.id, who: me.name, by: u.T.name, hero: !!u.hero, owner: own.name, what: T.name, coins: v });
    this.inbox(me, 'won', { what: T.name, owner: own.name, coins: v });
    this.inbox(own, 'lost', { what: T.name, who: me.name, coins: v });
  }

  // ---------- moving ----------
  // what is free shuts no way: people and things walk through it, so a train runs through its station and a ball rolls over its table
  pass(c, u) {
    const b = this.blk(c),
      k = kOf(c);
    /* nobody walks over the race track; who stands there may leave */ if (
      KART.inside(xOf(c), zOf(c)) &&
      !KART.inside(u.x, u.z)
    )
      return false;
    if (!b) return c < N || middle(k);
    if ((c >= N && !b.real[k]) || (b.moat && b.moat[k]) || (b.wall && b.wall[k] > 0)) return false;
    const s = b.solid ? b.solid[k] : 0;
    if (!s || s === u.id) return true;
    const q = this.units.get(s);
    return !q || q.out > 0 || q.T.soft || (q.T.gate && this.friendly(u.p, q.p));
  }
  clear(u, x1, z1) {
    const l = d2(u.x, u.z, x1, z1),
      n = Math.ceil(l * 2);
    for (let i = 1; i <= n; i++) {
      const x = u.x + ((x1 - u.x) * i) / n,
        z = u.z + ((z1 - u.z) * i) / n;
      if (!this.pass(ci(x, z, u.lv), u)) return [Math.floor(x) + 0.5, Math.floor(z) + 0.5];
    }
    return null;
  }
  // A* with a budget; ends at the closest reachable cell when the goal is shut off. It looks at a window of the land around the walker;
  // a way that is longer than a leg is walked leg by leg
  seek(u, gx, gz) {
    const t0 = performance.now(),
      B = base(u.lv),
      sx = Math.floor(u.x),
      sz = Math.floor(u.z),
      ox = sx - WIN / 2,
      oz = sz - WIN / 2,
      D = Math.max(Math.abs(gx - sx), Math.abs(gz - sz)),
      k = D > LEG ? LEG / D : 1,
      X = clamp(Math.floor(sx + 0.5 + (gx - sx - 0.5) * k), 1, W - 2) - ox,
      Z = clamp(Math.floor(sz + 0.5 + (gz - sz - 0.5) * k), 1, H - 2) - oz,
      goal = Z * WIN + X,
      s = (WIN / 2) * WIN + WIN / 2,
      run = ++this.run,
      g = this.g,
      mark = this.mark,
      prev = this.prev,
      heap = [],
      at = (x, z) => B + (z + oz) * W + x + ox;
    const hh = (c) => {
      const x = Math.abs((c & (WIN - 1)) - X),
        z = Math.abs((c >> 9) - Z);
      return x + z - 0.586 * Math.min(x, z);
    };
    const push = (c, f) => {
      const e = [f, c];
      let i = heap.length;
      heap.push(e);
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= f) break;
        heap[i] = heap[p];
        i = p;
      }
      heap[i] = e;
    };
    const pop = () => {
      const r = heap[0],
        l = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let k = 2 * i + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[k][0] >= l[0]) break;
          heap[i] = heap[k];
          i = k;
        }
        heap[i] = l;
      }
      return r;
    };
    g[s] = 0;
    mark[s] = run;
    prev[s] = -1;
    push(s, hh(s));
    let best = s,
      bh = hh(s),
      n = 0,
      holes = 0,
      walls = 0;
    while (heap.length && n++ < 5200) {
      const [f, c] = pop(),
        h = hh(c);
      if (f > g[c] + h + 0.01) continue;
      if (h < bh) {
        bh = h;
        best = c;
      }
      if (c === goal) break;
      const x = c & (WIN - 1),
        z = c >> 9;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const nx = x + dx,
            nz = z + dz;
          if (
            nx < 1 ||
            nz < 1 ||
            nx >= WIN - 1 ||
            nz >= WIN - 1 ||
            nx + ox < 1 ||
            nz + oz < 1 ||
            nx + ox >= W - 1 ||
            nz + oz >= H - 1
          )
            continue;
          const m = nz * WIN + nx,
            M = at(nx, nz);
          if (!this.pass(M, u)) {
            if (this.realAt(M)) walls++;
            else holes++;
            continue;
          }
          if (dx && dz && (!this.pass(at(nx, z), u) || !this.pass(at(x, nz), u))) continue;
          const q = g[c] + (dx && dz ? 1.414 : 1);
          if (mark[m] === run && g[m] <= q) continue;
          g[m] = q;
          mark[m] = run;
          prev[m] = c;
          push(m, q + hh(m));
        }
    }
    const path = [];
    for (let c = best; c !== -1 && c !== s; c = prev[c]) path.push([(c & (WIN - 1)) + ox + 0.5, (c >> 9) + oz + 0.5]);
    path.reverse();
    u.path = path;
    u.pathAt = this.t;
    u.goal = [gx, gz];
    u.shut = best !== goal && !(k < 1 && path.length > LEG / 4);
    u.air = u.shut && !walls && holes > 0;
    if ((this.sought += performance.now() - t0) > 14) this.budget = 0;
  }
  // who found no free search of a way this tick waits in a line; the line is served by who waited longest, so a crowd of old walkers never leaves a newer one standing.
  // The players take turns in it: first one walker of each, then the second ones
  served() {
    if (!this.asks.length) return;
    const live = (u) => u.ask && this.t - u.ask[2] <= 1 && !u.out && this.units.has(u.id),
      turn = new Map(),
      rows = [];
    for (const u of this.asks.sort((a, b) => a.pathAt - b.pathAt)) {
      const n = turn.get(u.p) || 0;
      turn.set(u.p, n + 1);
      (rows[n] || (rows[n] = [])).push(u);
    }
    const q = rows.flat();
    this.asks = [];
    let i = 0;
    for (; i < q.length && this.budget > 4; i++) {
      const u = q[i],
        a = u.ask;
      u.queued = 0;
      if (!live(u)) {
        u.ask = null;
        continue;
      }
      u.ask = null;
      this.budget--;
      this.seek(u, a[0], a[1]);
    }
    for (; i < q.length; i++) {
      const u = q[i];
      if (live(u)) this.asks.push(u);
      else {
        u.queued = 0;
        u.ask = null;
      }
    }
  }
  walk(u, gx, gz, sp) {
    let left = sp * DT;
    u.sp = 0;
    if (left <= 0) return;
    const l = d2(u.x, u.z, gx, gz);
    if ((u.T.flies || u.lift) && u.lv >= 0) {
      if (l < 0.2) return;
      u.path = null;
      u.blocked = null;
      const s = Math.min(left, l);
      this.turn(u, gx, gz);
      u.x += ((gx - u.x) / l) * s;
      u.z += ((gz - u.z) / l) * s;
      u.sp = sp;
      return;
    }
    if (l < 0.25) {
      u.blocked = null;
      return;
    }
    let way = null;
    const bar = l < 40 ? this.clear(u, gx, gz) : true;
    if (bar) {
      const age = this.t - u.pathAt;
      if ((!u.path || !u.goal || d2(u.goal[0], u.goal[1], gx, gz) > 2.5 || age > (u.shut ? 4 : 8)) && age > 0.7) {
        const b = this.book(u.p);
        if (b.st !== this.tick) {
          b.st = this.tick;
          b.seeks = 0;
        }
        if (this.budget > 0 && b.seeks < this.share) {
          this.budget--;
          b.seeks++;
          u.ask = null;
          this.seek(u, gx, gz);
        } else {
          u.ask = [gx, gz, this.t];
          if (!u.queued) {
            u.queued = 1;
            this.asks.push(u);
          }
        }
      }
      way = u.path;
      u.blocked = way && u.shut ? this.ahead(u, gx, gz) : null;
    } else {
      u.path = null;
      u.blocked = null;
      u.shut = false;
    }
    while (left > 0.01) {
      let tx = gx,
        tz = gz;
      if (way) {
        while (way.length && d2(u.x, u.z, way[0][0], way[0][1]) < 0.35) way.shift();
        if (way.length) [tx, tz] = way[0];
        else if (u.shut) return;
      }
      const q = d2(u.x, u.z, tx, tz);
      if (q < 0.05) return;
      const s = Math.min(left, q, 0.5),
        nx = u.x + ((tx - u.x) / q) * s,
        nz = u.z + ((tz - u.z) / q) * s,
        here = this.pass(ci(u.x, u.z, u.lv), u);
      this.turn(u, tx, tz);
      if (this.pass(ci(nx, nz, u.lv), u) || !here) {
        u.x = clamp(nx, 1.5, W - 1.5);
        u.z = clamp(nz, 1.5, H - 1.5);
      } else if (Math.abs(nx - u.x) > 0.02 && this.pass(ci(nx, u.z, u.lv), u)) u.x = nx;
      else if (Math.abs(nz - u.z) > 0.02 && this.pass(ci(u.x, nz, u.lv), u)) u.z = nz;
      else {
        u.path = null;
        if (!u.blocked) u.blocked = [Math.floor(nx) + 0.5, Math.floor(nz) + 0.5];
        return;
      }
      u.sp = sp;
      left -= s;
    }
  }
  ahead(u, gx, gz) {
    const e = u.path.length ? u.path[u.path.length - 1] : [u.x, u.z];
    return this.clear({ x: e[0], z: e[1], lv: u.lv, id: u.id, p: u.p }, gx, gz);
  }
  plotAt(x, z) {
    const i = clamp(Math.floor(x / L.PLOT), 0, SIDE - 1),
      j = clamp(Math.floor(z / L.PLOT), 0, SIDE - 1);
    return { k: j * SIDE + i, x: i * L.PLOT + 16, z: j * L.PLOT + 16 };
  }
  // the way to another level: walkers and people climb the stairs in the middle of a world, a level in RISE seconds; flyers rise anywhere above the ground
  // a thing without strength in the world where its move stands: it needs no stairs and no floor there
  athome(u) {
    const m = u.T.soft && u.m && this.moves.get(u.m);
    return !!m && u.land === (m.in || m.p);
  }
  glide(u, gx, gz, sp) {
    const l = d2(u.x, u.z, gx, gz),
      s = Math.min(sp * DT, l);
    u.path = null;
    u.blocked = null;
    if (l < 0.05) {
      u.sp = 0;
      return;
    }
    this.turn(u, gx, gz);
    u.x += ((gx - u.x) / l) * s;
    u.z += ((gz - u.z) / l) * s;
    u.sp = sp;
  }
  // do floors lead from here to a place in another world on this level? Looked up again every few seconds, as floors come and go;
  // a thing that hunts somebody keeps the answer for the whole world of its goal, a person asks for every new place
  linked(u, gx, gz) {
    const o = u.link,
      goal = ci(gx, gz, u.lv),
      key = u.hero ? goal : -1 - this.plotAt(gx, gz).k;
    if (o && o[0] === key && o[1] === u.lv && this.t < o[2]) return o[3];
    const t0 = performance.now(),
      from = ci(u.x, u.z, u.lv),
      seen = new Set([from]),
      l = [from];
    let ok = false;
    if (this.pass(goal, u))
      for (let i = 0; i < l.length && i < 5200; i++) {
        const c = l[i];
        if (c === goal) {
          ok = true;
          break;
        }
        for (const d of [1, -1, W, -W]) {
          const m = c + d;
          if (!seen.has(m) && m >= N && Math.abs(xOf(m) - xOf(c)) < 2 && lvOf(m) === u.lv && this.pass(m, u)) {
            seen.add(m);
            l.push(m);
          }
        }
      }
    u.link = [key, u.lv, this.t + (ok ? 4 : 2), ok];
    if ((this.sought += performance.now() - t0) > 14) this.budget = 0;
    return ok;
  }
  route(u, gx, gz, glv, sp) {
    if (glv === undefined) glv = u.lv;
    const own = this.athome(u),
      fly = ((u.T.flies || u.lift) && u.lv >= 0 && glv >= 0) || own,
      here = this.plotAt(u.x, u.z),
      there = this.plotAt(gx, gz);
    // on its own level a thing just walks; the sky and the underground of two worlds are joined where their floors meet at the edge, else over the ground
    if (glv === u.lv && (fly || !u.lv || here.k === there.k || this.linked(u, gx, gz))) {
      u.rise = 0;
      if (
        own &&
        u.lv &&
        !u.T.flies &&
        (!this.realAt(ci(u.x, u.z, u.lv)) || !this.realAt(ci(gx, gz, u.lv)) || this.t < (u.adrift || 0))
      )
        return this.glide(u, gx, gz, sp);
      this.walk(u, gx, gz, sp);
      if (own && u.lv && !u.T.flies && u.shut && u.air) u.adrift = this.t + 3;
      return;
    }
    const q = u.lv ? here : there,
      sx = q.x + 0.5,
      sz = q.z + 0.5;
    // the owner may shut the middle stairs for visitors, but never on the way to the ground: nobody is locked in
    if (!fly) {
      const t0 = u.lv && here.k !== there.k ? 0 : glv,
        host = this.ownerAt(sx, sz);
      if (Math.abs(u.lv + Math.sign(t0 - u.lv)) > Math.abs(u.lv) && host && !this.may(u.p, 'stairs', host)) {
        u.rise = 0;
        u.sp = 0;
        u.path = null;
        u.last =
          'the stairs in the middle of the world of ' +
          JSON.stringify((this.players.get(host) || {}).name || '') +
          ' are shut for visitors (to the ground they are always open): look for a thing of that world that carries people to another floor';
        if (u.hero) u.barred = u.last;
        return;
      }
    }
    if (!fly && d2(u.x, u.z, sx, sz) > 1.2) {
      u.rise = 0;
      return this.walk(u, sx, sz, sp);
    }
    if (own && !u.T.flies) this.glide(u, gx, gz, sp);
    else if (fly) this.walk(u, gx, gz, sp);
    else {
      u.sp = 0;
      u.path = null;
    }
    // who flies or glides comes to the other level together with the end of the way, so a train runs down a slope and a rocket goes straight up
    const to = !fly && u.lv && here.k !== there.k ? 0 : glv;
    if (!u.rise) {
      const n = Math.abs(to - u.lv) || 1;
      u.rise0 = this.t;
      u.riseDir = Math.sign(to - u.lv);
      u.rise = this.t + (fly && sp > 0 ? Math.max(L.RISE, d2(u.x, u.z, gx, gz) / sp / n) : L.RISE);
    }
    if (this.t < u.rise) return;
    this.shift(u, u.lv + Math.sign(to - u.lv));
  }
  turn(u, x, z) {
    const w = Math.atan2(x - u.x, z - u.z),
      d = Math.atan2(Math.sin(w - u.a), Math.cos(w - u.a));
    u.a += clamp(d, -2, 2);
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
const GONE = Object.freeze({ n: -1, kind: '', name: '', look: [] });
// the author's text goes into the cage as one value; data comes out as JSON, functions stay inside under the id of the move
// a move may be read many times (after its trial, when its world wakes, after a new version of the server): what it draws by chance outside think must be the same each time,
// so the chance begins from the number of the move while the code is read, and from a new number after it
function wrap(id, code) {
  const k = JSON.stringify(String(id));
  let n = 2166136261;
  for (const c of String(id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return `(()=>{'use strict';__seed(${n});const __v=(${String(code)
    .trim()
    .replace(
      /;+\s*$/,
      '',
    )}\n);if(!__v||typeof __v!=='object')throw new Error('the move must be an object');const f=Object.create(null);for(const k of Object.keys(__v.things||{}))if(typeof (__v.things[k]||{}).think==='function')f[k]=__v.things[k].think;const th=Object.keys(f),on=!!__v.rules&&typeof __v.rules.on==='function';if(on)f['@on']=__v.rules.on;__def(${k},f,JSON.stringify(Object.assign({},__v,{__on:on,__thinks:th})));__seed(${Math.floor(Math.random() * 4294967295)});return 1})()`;
}
for (const o of [Cells, Near, Lands, View, Fields])
  for (const k of Object.getOwnPropertyNames(o)) World.prototype[k] = o[k];
module.exports = { World, wrap, COLORS, base, lvOf, ci, AT };
