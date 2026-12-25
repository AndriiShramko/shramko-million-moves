// Who is where, who is awake, whose turn it is. The land is far too big to walk through, so every question ("who is near", "whose is it",
// "what is hidden here") is asked of a plot, never of the whole world. These are methods of World (world.js).
//
// THE LAW OF SLEEP. A plot is awake while people are with it, and it is awake or asleep as a whole:
//  1. people wake a plot: a person of a player whose chat spoke in the last NAP seconds stands there or at its border (who comes to visit
//     stands on the road in front of the world, and that is a guest already), or it is the home of that player,
//     or a chat looked at it, or a page looks at it now (view). A person who still walks an order is awake until the end of the way.
//  2. in a plot that is awake everything thinks and moves, whoever made it. In a plot that sleeps nothing does; it goes on where it was.
//  3. a thing that walked out of a world that people keep awake keeps awake the plot where it stands, and so does who carries a treasure,
//     so nobody is robbed in sleep: the guards there see the thief. It ends there: a plot awake only through a thing wakes nothing more.
//  4. time does not sleep: the worth of a treasure, day and night, broken walls, the wounded, an open treasure go on by the clock.
'use strict';
const KART = require('../client/karting.js');
const { L, clamp, d2 } = require('./laws.js'),
  { plotXY, plotNo, SIDE, OLD, LV } = require('./cells.js');
const NAP = 300,
  HELD = 600,
  CAGES = 150,
  DOOR = 4,
  pk = (x, z) => ((z / 32) | 0) * SIDE + ((x / 32) | 0),
  FIELD = ['slow', 'hurt', 'heal', 'push', 'fear', 'calm', 'hide', 'show', 'muddle', 'fake', 'lift'];

class Reg {
  constructor(k, v) {
    this.k = k;
    this.px = k % SIDE;
    this.pz = (k / SIDE) | 0;
    this.n = plotNo(this.px, this.pz);
    this.x = this.px * 32 + 16;
    this.z = this.pz * 32 + 16;
    this.owner = '';
    this.fd = '';
    this.units = new Set();
    this.act = new Set();
    this.src = new Set();
    this.away = new Set();
    this.hoard = new Set();
    this.moves = [];
    this.until = this.via = -1;
    this.on = false;
    this.mv = this.cv = v;
  }
}

const Near = {
  regAt(x, z) {
    return this.regs.get(pk(x, z));
  },
  reg1(k) {
    let r = this.regs.get(k);
    if (!r) this.regs.set(k, (r = new Reg(k, ++this.mv)));
    return r;
  },
  // a plot with nothing on it and without an owner is forgotten
  idle(r) {
    if (r.owner || r.units.size || r.hoard.size || r.moves.length || r.away.size || (r.over && r.over.size)) return;
    this.awake.delete(r);
    r.on = false;
    this.regs.delete(r.k);
    if (r.pic) {
      this.picB -= r.pic.s.length;
      this.pics.delete(r);
      r.pic = null;
    }
  },
  // the page asks only for plots whose number has changed; heavy is what stands still: floors, walls, houses
  stir(r, heavy) {
    if (!r) return;
    r.mv = ++this.mv;
    if (heavy) r.cv = r.mv;
  },
  // the yard of a player in this place; nothing for somebody who only visits it
  homeOf(p) {
    const b = p && this.books.get(p.id);
    return b ? b.yard : undefined;
  },
  // their own little person in this place; nothing when they are not here
  body(p) {
    const b = p && this.books.get(p.id);
    return b ? this.units.get(b.body) : undefined;
  },
  *ring(r, k) {
    const x = r.px,
      z = r.pz;
    if (!k) {
      yield r;
      return;
    }
    for (let i = -k; i <= k; i++)
      for (const [a, b] of i === -k || i === k
        ? Array.from({ length: 2 * k + 1 }, (_, j) => [i, j - k])
        : [
            [i, -k],
            [i, k],
          ]) {
        const X = x + a,
          Z = z + b;
        if (X < 0 || Z < 0 || X >= SIDE || Z >= SIDE) continue;
        const q = this.regs.get(Z * SIDE + X);
        if (q) yield q;
      }
  },
  // the plots around a point, the nearest first, until enough of them suit
  around(x, z, n, f, far) {
    const o = { px: clamp((x / 32) | 0, 0, SIDE - 1), pz: clamp((z / 32) | 0, 0, SIDE - 1) },
      out = [],
      end = Math.min(far === undefined ? SIDE : far, Math.max(this.far, o.px, o.pz));
    let last = end;
    for (let k = 0; k <= last; k++) {
      if (!k) {
        const q = this.regs.get(o.pz * SIDE + o.px);
        if (q && f(q)) out.push(q);
      } else for (const q of this.ring(o, k)) if (f(q)) out.push(q);
      if (out.length >= n) last = Math.min(last, Math.ceil(k * 1.42));
    }
    return out.sort((a, b) => d2(a.x, a.z, x, z) - d2(b.x, b.z, x, z)).slice(0, n);
  },

  // ---------- plots ----------
  // the first free one, the nearest to the middle first: the old map, then shell after shell around it
  // land that belongs to everybody and is given to nobody: the race track
  kept(i, j) {
    return !this.id && KART.kept(i, j);
  },
  freePlot(village) {
    const take = (l) => {
        let best = -1,
          bd = 1e9;
        for (const n of l) {
          const [i, j] = plotXY(n),
            r = this.regs.get(j * SIDE + i);
          if ((r && r.owner) || this.kept(i, j)) continue;
          const d = d2(i * 32 + 16, j * 32 + 16, L.WELL[0], L.WELL[1]);
          if (d < bd) {
            bd = d;
            best = n;
          }
        }
        return best;
      },
      V = (n) => {
        const [i, j] = plotXY(n);
        return i >= 2 && i <= 3 && j >= 2 && j <= 3;
      },
      old = Array.from({ length: OLD * OLD }, (_, i) => i);
    if (village) {
      const n = take(old.filter(V));
      if (n >= 0) return n;
    }
    if (this.low <= OLD) {
      const n = take(old.filter((i) => !V(i)));
      if (n >= 0) return n;
    }
    for (let s = Math.max(OLD, this.low); s < SIDE; s++) {
      const n = take(Array.from({ length: 2 * s + 1 }, (_, i) => s * s + i));
      if (n >= 0) {
        this.low = s;
        return n;
      }
    }
    return -1;
  },
  // the yard number n is theirs from now on
  seat(p, n) {
    const [i, j] = plotXY(n),
      r = this.reg1(j * SIDE + i);
    r.owner = p.id;
    this.book(p.id).yard = r;
    this.far = Math.max(this.far, i, j);
    this.stir(r);
    this.refit(r);
    return r;
  },
  vacate(p) {
    for (const f of [...(p.fields || [])]) this.shed(p, f);
    const r = this.homeOf(p);
    if (!r) return;
    r.owner = '';
    this.low = Math.min(this.low, r.n < OLD * OLD ? 0 : Math.max(r.px, r.pz));
    this.stir(r, true);
    this.refit(r);
    this.idle(r);
  },
  // how far people live: the side of the square that holds all worlds, for programs that wander over the whole land
  span() {
    return (Math.max(OLD - 1, this.far) + 1) * L.PLOT;
  },

  // ---------- the book of a player: all that belongs to them ----------
  book(id) {
    let b = this.books.get(id);
    if (!b) {
      this.folk.booked(id, this.id);
      this.books.set(
        id,
        (b = {
          yard: undefined,
          body: 0,
          units: new Set(),
          moves: new Set(),
          alive: 0,
          vt: this.vt,
          per: 0.4,
          seeks: 0,
          st: -1,
          nap: null,
          box: null,
          lies: null,
        }),
      );
    }
    return b;
  },
  mine(id) {
    return [...this.book(id).moves].sort((a, b) => a.ord - b.ord);
  },
  enlist(r, m) {
    let i = r.moves.length;
    while (i && r.moves[i - 1].ord > m.ord) i--;
    r.moves.splice(i, 0, m);
    this.book(m.p).moves.add(m);
  },

  // ---------- the net of 16 by 16 cells ----------
  // a unit tells where it is now; only a step over a border changes anything
  settle(u) {
    const k = pk(u.x, u.z),
      o = u.reg,
      g = (u.x >> 4) + (u.z >> 4) * 2048 + (u.lv + LV) * 4194304;
    if (g !== u.gk) {
      this.unhook(u);
      u.gk = g;
      const l = this.net.get(g);
      if (l) l.add(u);
      else this.net.set(g, new Set([u]));
    }
    if (o && o.k === k) return;
    const r = (u.reg = this.reg1(k));
    r.units.add(u);
    if (u.on) r.act.add(u);
    if (u.fieldy) r.src.add(u);
    if (o) {
      o.units.delete(u);
      o.act.delete(u);
      o.src.delete(u);
      if (!u.live) this.stir(o, true);
    }
    if (!u.live) this.stir(r, true);
    if (u.hides)
      for (const id of u.hides) {
        const b = this.book(id);
        if (b.lies) b.lies.hoard.delete(id);
        b.lies = r;
        r.hoard.add(id);
      }
    if (o) this.idle(o);
    if (u.hero) {
      if (this.here.has(u.p) || u.queue.length) this.greet(u, 5);
      return;
    }
    const h = u.home0 && this.regs.get(u.home0);
    if (h) {
      if (h === r) h.away.delete(u);
      else h.away.add(u);
    }
    if (o && !r.on && this.led(u, h)) {
      r.via = this.t + 2;
      this.rouse(r);
    }
  },
  unhook(u) {
    const l = u.gk >= 0 && this.net.get(u.gk);
    if (l) {
      l.delete(u);
      if (!l.size) this.net.delete(u.gk);
    }
    u.gk = -1;
  },
  unsettle(u) {
    this.unhook(u);
    const r = u.reg;
    if (!r) return;
    r.units.delete(u);
    r.act.delete(u);
    r.src.delete(u);
    const h = u.home0 && this.regs.get(u.home0);
    if (h) h.away.delete(u);
    u.reg = null;
    if (!u.live) this.stir(r, true);
    this.idle(r);
  },
  // a still thing that a program changes joins those that are told every moment
  enliven(u) {
    if (u.live) return;
    u.live = true;
    this.book(u.p).alive++;
    u.on = true;
    if (u.reg) {
      u.reg.act.add(u);
      this.stir(u.reg, true);
    }
  },
  near(x, z, r, lv) {
    const a = Math.max(0, (x - r) >> 4),
      b = (x + r) >> 4,
      c = Math.max(0, (z - r) >> 4),
      d = (z + r) >> 4,
      B = ((lv || 0) + LV) * 4194304,
      out = [];
    for (let j = c; j <= d; j++)
      for (let i = a; i <= b; i++) {
        const l = this.net.get(i + j * 2048 + B);
        if (l) for (const u of l) out.push(u);
      }
    return out;
  },
  fieldy(T) {
    return !!T.field && FIELD.some((k) => T.field[k]);
  },

  // ---------- awake and asleep ----------
  wake(r, sec) {
    if (!r) return;
    const t = this.t + (sec || NAP);
    if (t > r.until) r.until = t;
    if (!r.on) this.rouse(r);
  },
  rouse(r) {
    r.on = true;
    this.awake.add(r);
  },
  // a person is with the plot where they stand and with every plot whose border is a few cells away
  greet(u, sec) {
    const a = (u.x - DOOR) >> 5,
      b = (u.x + DOOR) >> 5,
      c = (u.z - DOOR) >> 5,
      d = (u.z + DOOR) >> 5;
    for (let j = Math.max(0, c); j <= d; j++)
      for (let i = Math.max(0, a); i <= b; i++) this.wake(this.regs.get(j * SIDE + i), sec);
  },
  // the chat of a player spoke: the home and the plot where the person stands are awake now and for some minutes
  touch(p, sec) {
    if (!p) return;
    const t = this.t + (sec || NAP);
    if (!(this.here.get(p.id) > t)) this.here.set(p.id, t);
    for (const r of this.lands(p)) this.wake(r, 5);
    const u = this.body(p);
    if (u) this.greet(u, 5);
  },
  led(u, h) {
    return u.carry === -1 || (!!h && h.until >= this.t);
  },
  // once a second: who is here keeps the plots awake, the others fall asleep
  drowse() {
    for (const [id, t] of this.here) {
      const p = this.players.get(id),
        u = this.body(p);
      if (!p || (t < this.t && !(u && u.queue.length))) {
        this.here.delete(id);
        continue;
      }
      if (t >= this.t) for (const r of this.lands(p)) this.wake(r, 3);
      if (u) this.greet(u, 3);
    }
    for (const id of this.loose) {
      const p = this.players.get(id),
        T = p && p.treasure,
        u = T && T.state === 'hand' && this.units.get(T.hand);
      if (u && u.reg && this.t - (T.took || 0) < HELD) {
        u.reg.via = this.t + 3;
        if (!u.reg.on) this.rouse(u.reg);
      }
    }
    for (const r of [...this.awake])
      if (r.until >= this.t)
        for (const u of r.away)
          if (u.reg !== r) {
            u.reg.via = this.t + 3;
            if (!u.reg.on) this.rouse(u.reg);
          }
    for (const r of [...this.awake])
      if (r.until < this.t && r.via < this.t) {
        r.on = false;
        this.awake.delete(r);
        for (const u of r.act) {
          u.sp = 0;
          u.act = NOACT;
          u.path = null;
        }
      }
    this.stow();
  },
  // a cage costs memory, so only the players of the last while have one; the others keep the memory of their things as text
  stow() {
    if (this.cages.size <= CAGES) return;
    const l = [...this.cages].sort((a, b) => a[1].use - b[1].use);
    let n = Math.min(8, this.cages.size - CAGES);
    for (const [id, c] of l) {
      if (n-- <= 0 || (c.use > this.tick - 50 && this.cages.size < CAGES * 3)) break;
      const b = this.book(id);
      let mems = '';
      if (!c.dead)
        try {
          mems = c.call(
            '__mems',
            [
              JSON.stringify(
                [...b.units]
                  .filter((u) => u.T.thinks)
                  .map((u) => u.id)
                  .concat('@' + id),
              ),
              200000,
              1000000,
            ],
            200,
          );
        } catch (e) {
          void e;
        }
      b.nap = { rest: c.rest, hits: c.hits, mems: mems === '{}' ? '' : mems };
      c.kill();
      this.cages.delete(id);
      if (b.nap.mems && this.slept) this.slept(id);
    }
  },
  // what the things of a player remember, for the disk: under the number of the move, the kind and the number in the kind, because a thing gets a new number at every start
  memo(id) {
    const b = this.book(id),
      c = this.cages.get(id),
      at = this.minds(id);
    let s = b.nap ? b.nap.mems : '';
    if (c) {
      if (c.dead) return null;
      try {
        s = c.call('__mems', [JSON.stringify([...at.keys()].concat('@' + id)), 20000, 100000], 100);
      } catch (e) {
        return null;
      }
    }
    const o = s ? JSON.parse(s) : {},
      out = {};
    for (const i in o) {
      const k = i === '@' + id ? '@' : at.get(i);
      if (k) out[k] = o[i];
    }
    return Object.keys(out).length ? JSON.stringify(out) : '';
  },
  minds(id) {
    const at = new Map();
    for (const u of this.book(id).units)
      if (u.T.thinks && !u.born && u.kn !== undefined) at.set(String(u.id), u.m + '#' + u.T.kind + '#' + u.kn);
    return at;
  },
  // at the start of the server: it waits as text until the first thing of the player thinks
  recall(id, o) {
    const b = this.book(id),
      back = {};
    if (this.cages.has(id)) return;
    for (const [i, k] of this.minds(id)) if (typeof o[k] === 'string') back[i] = o[k];
    if (typeof o['@'] === 'string') back['@' + id] = o['@'];
    if (Object.keys(back).length) b.nap = { rest: 0, hits: 0, mems: JSON.stringify(back) };
  },

  // ---------- treasures: which plot each one lies in ----------
  post(p) {
    this.folk.marked.add(p.id);
    const T = p.treasure,
      b = this.book(p.id),
      s = T.state,
      u = (s === 'hidden' && T.in && this.units.get(T.in)) || null,
      q = s === 'hidden' || s === 'ground' ? this.where(T) : null,
      r = u ? u.reg : q ? this.reg1(pk(q[0], q[1])) : null,
      o = b.lies,
      home = this.homeOf(p);
    if (b.box !== u) {
      if (b.box && b.box.hides) b.box.hides.delete(p.id);
      b.box = u;
      if (u) (u.hides || (u.hides = new Set())).add(p.id);
    }
    if (o !== r) {
      b.lies = r;
      if (o) o.hoard.delete(p.id);
      if (r) r.hoard.add(p.id);
      if (o) this.idle(o);
    }
    // an open treasure is seen by all; that a hidden one came to a plot is told to nobody
    if (s === 'ground') {
      this.stir(r);
      b.open = r;
    } else if (b.open) {
      this.stir(b.open);
      b.open = null;
    }
    if (s === 'ground' || s === 'hand') this.loose.add(p.id);
    else this.loose.delete(p.id);
    this.stir(home);
  },
  unpost(p) {
    const b = this.book(p.id);
    if (b.box && b.box.hides) b.box.hides.delete(p.id);
    if (b.lies) {
      b.lies.hoard.delete(p.id);
      if (b.open) this.stir(b.open);
      this.idle(b.lies);
    }
    b.box = b.lies = b.open = null;
    this.loose.delete(p.id);
  },
  // the treasures of the plots around: [player, x, z, level]
  hoards(x, z, k) {
    const o = [],
      a = (x / 32) | 0,
      b = (z / 32) | 0;
    for (let j = b - k; j <= b + k; j++)
      for (let i = a - k; i <= a + k; i++) {
        const r = i >= 0 && j >= 0 && this.regs.get(j * SIDE + i);
        if (r)
          for (const id of r.hoard) {
            const p = this.players.get(id);
            if (p && p.treasure.state === 'hidden') o.push([p, ...this.where(p.treasure)]);
          }
      }
    return o;
  },
  // what a program and a chat hear about hidden treasures: the nearest circles; counted anew every few seconds
  hints(r) {
    if (!r.hint || this.t - r.hintAt > 4) {
      r.hintAt = this.t;
      const l = this.around(r.x, r.z, 24, (q) => q.hoard.size > 0, 14),
        o = [];
      for (const q of l)
        for (const id of q.hoard) {
          const p = this.players.get(id);
          if (p && p.treasure.state === 'hidden' && o.length < 60) o.push(this.circle(p));
        }
      r.hint = o;
    }
    return r.hint;
  },

  // ---------- the lists for people: the nearest, the most visited, by name ----------
  // things of others that keep treasures, the nearest plots first
  keepers(x, z, n, f) {
    const o = [];
    for (const r of this.around(
      x,
      z,
      n,
      (q) => {
        for (const u of q.units) if (u.T.keeps && !u.out && f(u)) return true;
        return false;
      },
      8,
    ))
      for (const u of r.units) if (u.T.keeps && !u.out && f(u)) o.push(u);
    return o.slice(0, n);
  },
  // an inner world is no sight of the land, so who comes there does not count for the list of the places people like
  visited(host, u) {
    if (this.id) return;
    const k = host + '>' + u.p,
      p = this.players.get(host);
    if (!p || this.now() - (this.came.get(k) || 0) < 3600000) return;
    if (this.came.size > 20000)
      for (const [q, t] of this.came) if (this.now() - t > 3600000 || this.came.size > 20000) this.came.delete(q);
    this.came.set(k, this.now());
    p.visits = (p.visits || 0) + 1;
    this.folk.marked.add(p.id);
    this.stir(this.homeOf(p));
  },
  popular(n) {
    if (!this.top || this.t - this.topAt > 20) {
      this.topAt = this.t;
      this.top = [...this.players.values()]
        .filter((p) => p.visits && this.homeOf(p))
        .sort((a, b) => b.visits - a.visits)
        .slice(0, 60)
        .map((p) => p.id);
    }
    return this.top
      .map((id) => this.players.get(id))
      .filter(Boolean)
      .slice(0, n);
  },
  neighbours(p, x, z, n) {
    return this.around(x, z, n + 1, (r) => !!r.owner && !r.fd && r.owner !== p.id)
      .slice(0, n)
      .map((r) => this.players.get(r.owner))
      .filter(Boolean);
  },
  // worlds by a part of the name of the player or of the world, or by the number
  search(s, n, x, z) {
    const q = String(s || '')
        .toLowerCase()
        .trim()
        .slice(0, 60),
      hit = [];
    if (!q) return [];
    const one = this.who(q);
    for (const p of this.players.values()) {
      if (!this.homeOf(p)) continue;
      const a = p.name.toLowerCase(),
        r = this.rule(p.id),
        b = r && r.name ? r.name.toLowerCase() : '';
      const k =
        p === one
          ? 0
          : a === q || b === q
            ? 1
            : a.startsWith(q) || b.startsWith(q)
              ? 2
              : a.includes(q) || b.includes(q)
                ? 3
                : 9;
      if (k < 9) hit.push([k, d2(...this.home(p), x, z), p]);
    }
    return Object.assign(
      hit
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .slice(0, n)
        .map((h) => h[2]),
      { all: hit.length },
    );
  },
};
const NOACT = Object.freeze({}),
  NOTHING = Object.freeze([]);
module.exports = { Near, Reg, NAP, NOACT, NOTHING, pk };
