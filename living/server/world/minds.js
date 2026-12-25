// What the program of a thing sees (ask), when it may think (think, ponder), and how its wishes are carried out (once). These are methods of World (world.js).
'use strict';
const { L, bare, clamp, color, d2, f1, lev, num, pt, text, tune } = require('../laws.js'),
  { ci, LV } = require('../cells.js'),
  { plain } = require('../cage.js'),
  { NOTHING } = require('../near.js');
const BUDGET = 36; // ms of thinking in one step, for all together
const FACE = bare({
  south: 0,
  east: +(Math.PI / 2).toFixed(3),
  north: +Math.PI.toFixed(3),
  west: +(Math.PI * 1.5).toFixed(3),
});
const clock = (ms) => {
  const d = new Date(ms);
  return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
};
const FX = ['spark', 'smoke', 'rain', 'hearts', 'light', 'snow', 'confetti', 'ring', 'boom', 'fire'];
const Minds = {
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
  },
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
          friend: this.folk.friendly(pid, e.p),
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
      if (u.drv && this.rides) w.driver = this.rides.news(u);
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
    const hero = this.body(me0),
      world = {
        t: f1(this.t),
        night: this.night,
        size: [this.span(), this.span()],
        levels: LV,
        well: this.id ? this.start : L.WELL,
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
      const r = plain(c.call('__think', JSON.stringify({ world, things, calls }), quick ? 120 : 40 + us.length * 3));
      c.ms = (c.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
      return Array.isArray(r) ? r : null;
    } catch (e) {
      if (quick && !e.froze) c.hits++;
      else this.stumble(c, me0, e);
      return quick ? [{ error: e.message }] : null;
    }
  },
  stumble(c, p, e) {
    if (e.froze) {
      p.froze = (p.froze || 0) + 1;
      this.cage(p.id).rest = p.froze > 1 ? Infinity : this.t + 60;
      this.write(p, 'slow', {
        text:
          'Your things froze the world and were put to sleep' +
          (p.froze > 1 ? ' until you change the move' : ' for a minute') +
          '. Keep think and rules short: no big lists, no long loops.',
      });
      return;
    }
    c.hits++;
    if (c.hits % 5 === 1)
      this.write(p, 'slow', {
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
  },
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
  },
  // who sits on what: the names of the riders by the number of the mount
  // does the text of this thing ask who of the animals and cars is near (world.life)? Only then they are looked for
  curious(u) {
    const m = this.moves.get(u.m);
    if (!m) return false;
    if (m.eyes === undefined) m.eyes = /\blife\b/.test(m.code);
    return m.eyes;
  },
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
  },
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
  },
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
            this.write(this.players.get(pid), 'error', { what: u.T.name, text: s, m: m.id });
          }
          return;
        }
        if (this.units.has(u.id)) this.once(u);
      });
    }
  },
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
    if (a.face !== undefined && !u.drv)
      u.face =
        FACE[a.face] !== undefined
          ? FACE[a.face]
          : a.face !== null && a.face !== '' && Number.isFinite(+a.face)
            ? +(((((+a.face % 360) + 360) % 360) * Math.PI) / 180).toFixed(3)
            : undefined;
    // an anchor, a brake: it stays where it is, whatever its driver does, until its program lets go
    if (a.hold !== undefined && u.drv) u.drv.hold = !!a.hold;
    // how high it is and how it leans says whoever drives it, until it is home again
    if (!u.drv) {
      if (a.up !== undefined) u.hi = T.soft ? +clamp(num(a.up, 0), -40, 120).toFixed(1) : 0;
      if (a.roll !== undefined) u.roll = Math.round(((num(a.roll, 0) % 360) + 360) % 360);
      if (a.lean !== undefined) u.lean = Math.round(clamp(num(a.lean, 0), -180, 180));
    }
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
  },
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
      x = clamp(at[0], h[0] - this.side(), h[0] + this.side() + 0.99),
      z = clamp(at[1], h[1] - this.side(), h[1] + this.side() + 0.99),
      lv = at[2] === undefined ? u.lv : at[2];
    if (!this.free(x, z, lv)) {
      u.last = 'put: no place to stand there';
      return;
    }
    e.putAt = this.t;
    this.jump(e, [x, z, lv]);
    e.last = `moved by ${JSON.stringify(u.T.name)} of ${JSON.stringify((this.players.get(u.p) || {}).name || '')}`;
    u.last = 'put';
  },
  // a thing without strength is free in the world where its move stands: it jumps to any spot and level there, makes others of its move, and leaves
  will(u, a) {
    const m = this.moves.get(u.m);
    if (!m) return;
    const h = this.ground(m),
      X = (v) => clamp(v, h[0] - this.side(), h[0] + this.side() + 0.99),
      Z = (v) => clamp(v, h[1] - this.side(), h[1] + this.side() + 0.99);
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
  },
};
module.exports = { Minds };
