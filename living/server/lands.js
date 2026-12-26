// Every yard is a world of its own. Its owner decides who may build, fight or take things there, how it feels inside,
// and writes a small program, rules.on(event), that answers to what visitors do: greets, pays, opens, moves them.
// These are methods of World (world.js); the program itself runs in the owner's cage like every other text of a player.
'use strict';
const { plain } = require('./cage.js');
const { L, clamp, f1, num, color, lev, text, local, tune, who } = require('./laws.js');
const Sky = require('./sky.js');
const { LONG } = require('./vehicle.js'),
  { SIDE, ci } = require('./cells.js'),
  HALF = L.YARD + 0.5,
  FX = ['spark', 'smoke', 'rain', 'hearts', 'light', 'snow', 'confetti', 'ring', 'boom', 'fire'],
  SKY = ['rain', 'snow', 'hearts', 'confetti', 'light', 'storm'],
  WAVE = ['sine', 'square', 'triangle', 'sawtooth'];
const DEF = {
    build: 'friends',
    hit: 'all',
    take: 'all',
    giants: 'friends',
    stairs: 'all',
    animals: 'all',
    cars: 'nobody',
  },
  MOVED = 6,
  GUEST = 3,
  DIM = new WeakMap(),
  obj = (o) => (o && typeof o === 'object' ? o : {});

// what a player wrote under "rules", as plain finite data
// open: the ground of an inner world (open.js); marked places may lie anywhere on it, be wider and more
function rules(r, on, home, open) {
  if (!r || typeof r !== 'object') return null;
  const a = obj(r.let),
    f = obj(r.feel),
    zones = [];
  for (const k of Object.keys(obj(r.zones)).slice(0, open ? L.INNER.zones : 24)) {
    const z = r.zones[k],
      side = open ? open.x1 : L.YARD,
      n = (v) => clamp(num(v, 0), -side, side),
      l = Array.isArray(z) ? z : [obj(z).x, obj(z).z, obj(z).r, obj(z).level];
    if (Number.isFinite(num(l[0], NaN)) && Number.isFinite(num(l[1], NaN))) {
      const at = [num(l[0], 0), num(l[1], 0)],
        q = open ? at : local(at, home);
      zones.push({
        name: text(k, 24),
        x: n(q[0]),
        z: n(q[1]),
        r: clamp(num(l[2], 1.5), 0.8, open ? L.INNER.reach : 6),
        lv: lev(l[3], 0),
      });
    }
  }
  return {
    name: text(r.name, 40),
    about: text(r.about, 240),
    let: {
      build: who(a.build, DEF.build),
      hit: who(a.hit, DEF.hit),
      take: who(a.take, DEF.take),
      fly: who(a.fly, 'nobody'),
      giants: who(a.giants, DEF.giants),
      stairs: who(a.stairs, DEF.stairs),
      animals: who(a.animals, DEF.animals),
      cars: who(a.cars, DEF.cars),
    },
    feel: {
      speed: clamp(num(f.speed, 1), 0.4, 1.8),
      size: clamp(num(f.size, 1), 0.4, 2.2),
      ground: color(f.ground, ''),
      light: color(f.light, ''),
      weather: SKY.includes(f.weather) ? f.weather : '',
      sky: (open && Sky.read(f.sky).sky) || undefined, // only an inner world has one of its own
      style: ['real', 'clay'].includes(f.style) ? f.style : '',
      time: f.time === 'night' || f.time === 'day' ? f.time : '',
      tune: tune(f.tune, 96),
      tempo: clamp(Math.round(num(f.tempo, 110)), 40, 300),
      wave: WAVE.includes(f.wave) ? f.wave : 'triangle',
    },
    zones,
    on: !!on,
  };
}

const Lands = {
  // whose world is at this point ('' on the roads and on free land). An inner world is one land, all of it belongs to its owner
  ownerAt(x, z) {
    if (this.id) return this.id;
    const q = this.regAt(x, z);
    return !q || !q.owner
      ? ''
      : Math.abs(x - q.x - 0.5) <= HALF && Math.abs(z - q.z - 0.5) <= HALF
        ? q.owner
        : this.strip(q, x, z);
  },
  // the middle of the yard where a move stands: the author's own, or the world that let the author build
  ground(m) {
    return this.mid(this.players.get((m && m.in) || (m && m.p)), m && m.fd);
  },
  relaw(pid) {
    let law = null;
    for (const m of this.mine(pid)) if (m.rules && !m.in) law = m;
    if (law) this.laws.set(pid, law);
    else this.laws.delete(pid);
    const p = this.players.get(pid);
    if (p)
      for (const r of this.lands(p)) {
        this.stir(r);
        this.refit(r);
      }
  },
  rule(host) {
    const m = this.laws.get(host);
    return m ? m.rules : null;
  },
  // a player may close the own world to another one (kind.js): it holds for the person, not for the name, and a new name does not open it
  closed(host, pid) {
    const p = this.players.get(host);
    return !!p && !!p.closed && p.closed.includes(pid);
  },
  may(pid, act, host) {
    if (!host || host === pid) return true;
    if (this.closed(host, pid)) return false;
    const r = this.rule(host),
      w = r ? r.let[act] : DEF[act];
    if (w === 'all') return true;
    if (w === 'nobody') return false;
    if (w === 'friends') return this.folk.friendly(pid, host);
    const p = this.players.get(pid);
    return !!p && w.includes(p.name.toLowerCase());
  },
  // peace works both ways: who may not hit in a world can not be hit there either, so nobody shoots from behind a rule
  fight(u, e) {
    const h = e.land;
    if (this.closed(u.p, e.p) || this.closed(e.p, u.p)) return false;
    return !h || (this.may(u.p, 'hit', h) && this.may(e.p, 'hit', h));
  },
  // the owner of a world may let people fly in it: their own little persons rise anywhere above the ground there and need no floor
  wings(u) {
    if (!u.hero || !u.land) return false;
    const r = this.rule(u.land);
    return !!r && r.let.fly !== 'nobody' && this.may(u.p, 'fly', u.land);
  },
  // Inside the maker's own world a thing is as big as the maker likes. Over somebody else's world a thing or a person is drawn
  // no bigger than a guest (6 by 6 steps, one level high) unless that world lets giants in: nobody covers a neighbour's world.
  dims(T) {
    let d = DIM.get(T);
    if (!d) {
      let x = 0.4,
        z = 0.4,
        top = 1;
      for (const b of T.look) {
        x = Math.max(x, Math.abs(b[0]) + b[3] / 2);
        z = Math.max(z, Math.abs(b[2]) + b[5] / 2);
        top = Math.max(top, b[1] + b[4]);
      }
      const k = T.crowd > 1 ? 2.5 + Math.sqrt(T.crowd - 1) * 1.1 : 1,
        r = Math.max(x, z),
        sq = T.speed > 0 || T.crowd > 1;
      DIM.set(T, (d = [sq ? r * k : x, sq ? r * k : z, top + Math.max(0, T.up || 0)]));
    }
    return d;
  },
  // the size is counted for what moves once a second, and for what stands still when it is put, or when a neighbour or a law of a neighbour changes
  refit(r) {
    this.unfit.add(r);
  },
  fits(us) {
    if (us) {
      for (const u of us) this.fit(u);
      if (!this.unfit.size) return;
      const l = new Set();
      for (const r of this.unfit) for (let k = 0; k < 2; k++) for (const q of this.ring(r, k)) l.add(q);
      this.unfit.clear();
      for (const r of l) for (const u of r.units) if (!u.on) this.fit(u);
    } else {
      this.unfit.clear();
      for (const u of this.units.values()) this.fit(u);
    }
  },
  fit(u) {
    {
      if (u.out || u.by || !u.reg) return;
      const d = this.dims(u.T),
        s = u.size || 1,
        most = u.drv ? LONG / 2 : GUEST; // what somebody drives only passes by
      let f = 1,
        by = '';
      if (d[0] * s > most || d[1] * s > most || d[2] * s > 12) {
        const guest = Math.min(s, most / d[0], most / d[1], 12 / d[2]),
          m = u.m && this.moves.get(u.m),
          home = (m && m.in) || u.p;
        let room = s;
        for (let k = 0; k < 14 && ((k - 1) * L.PLOT) / Math.max(d[0], d[1]) < room; k++)
          for (const q of this.ring(u.reg, k)) {
            if (!q.owner || q.owner === u.p || q.owner === home) continue;
            const r = Math.max((Math.abs(u.x - q.x - 0.5) - HALF) / d[0], (Math.abs(u.z - q.z - 0.5) - HALF) / d[1]);
            if (r < room && !this.may(u.p, 'giants', q.owner)) {
              room = r;
              by = q.owner;
            }
          }
        f = Math.max(guest, room) / s;
      }
      const n = f < 0.97 ? Math.max(0.02, +f.toFixed(2)) : 0;
      if (n !== (u.fit || 0)) {
        u.fit = n;
        if (!u.live) this.stir(u.reg, true);
      }
      u.fitBy = n ? by : '';
    }
  },
  // who may build in a world may also paint what stands there: a tint over a thing of the owner or over an own thing, never over a person; an empty colour washes the paint off
  paint(p, g) {
    g = obj(g);
    const c =
        g.color === undefined || g.color === null || g.color === '' || g.color === false ? '' : color(g.color, ''),
      raw = g.thing !== undefined ? g.thing : g.id !== undefined ? g.id : g.things,
      ids =
        raw === undefined
          ? null
          : (Array.isArray(raw) ? raw : [raw]).slice(0, 60).map((v) => Number(v && typeof v === 'object' ? v.id : v)),
      kind = g.kind === undefined ? null : String(g.kind);
    if (c === '' && g.color)
      return { error: 'paint: the colour must look like "#22cc44"; an empty colour washes the paint off' };
    if (!ids && kind === null)
      return {
        error:
          'paint: say what: {"paint":{"thing":123,"color":"#22cc44"}} with the number of the thing from look, around or world, or {"kind":"wheel"} for all of a kind in the world where your person stands',
      };
    const h = this.body(p),
      here = (h && this.ownerAt(h.x, h.z)) || p.id,
      hosts = new Set(),
      yard = this.lands(this.players.get(here));
    let n = 0,
      no = 0;
    this.touch(p);
    for (const u of ids ? new Set(ids.map((i) => this.units.get(i))) : yard.flatMap((r) => [...r.units])) {
      if (!u || u.hero) continue;
      const host = this.ownerAt(u.x, u.z);
      if (ids ? !ids.includes(u.id) : u.T.kind !== kind || host !== here) continue;
      if (!(u.p === p.id || (host && u.p === host && this.may(p.id, 'build', host)))) {
        no++;
        continue;
      }
      u.tint = c;
      if (!u.live) this.stir(u.reg, true);
      n++;
      const mv = u.kn !== undefined && !u.born && this.moves.get(u.m);
      if (mv) {
        this.dirty(mv);
        mv.tints = (mv.tints || []).filter((t) => !(t.kind === u.T.kind && t.n === u.kn));
        if (c) mv.tints.push({ kind: u.T.kind, n: u.kn, color: c });
        if (mv.tints.length > 200) mv.tints.splice(0, mv.tints.length - 200);
      }
      if (host && host !== p.id) hosts.add(host);
    }
    for (const id of hosts)
      this.write(this.players.get(id), 'painted', { who: p.name, n, color: c || 'back to the own colours' });
    return { n, no, color: c };
  },
  // a world may keep its own time of day: always night or always day for everything inside it
  dark(u) {
    const h = u.T.speed > 0 ? u.land : this.ownerAt(u.x, u.z),
      r = h && this.rule(h);
    return r && r.feel.time ? r.feel.time === 'night' : !!this.night;
  },
  // the road in front of a world: where visitors arrive
  // a free spot inside this world, near the one who lives there: a visitor who goes in with one button stands there. Not close to the fence that
  // is nearest to the camera, if it can be helped: the houses of the neighbour behind it would hide them
  inner(p) {
    const h = this.home(p),
      here = (u) => !u.out && !u.lv && this.ownerAt(u.x, u.z) === p.id,
      l = [...this.book(p.id).units].filter((u) => !u.T.item && here(u)),
      me = this.body(p),
      f = (p.npc
        ? l.find((u) => u.T.name === p.name) || l.find((u) => u.T.thinks && u.T.speed)
        : me && here(me) && me) || { x: h[0] + 0.5, z: h[1] + 5 };
    let best = null;
    for (const low of [4, 12.5])
      for (let r = 2; r <= 9 && !best; r++)
        for (let k = 0; k < 16; k++) {
          const a = Math.PI / 2 + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8,
            x = f.x + Math.cos(a) * r,
            z = f.z + Math.sin(a) * r;
          if (
            Math.abs(x - h[0] - 0.5) < 12.5 &&
            z - h[1] - 0.5 > -12.5 &&
            z - h[1] - 0.5 < low &&
            [
              [0, 0],
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].every(([i, j]) => this.free(x + i, z + j, 0))
          ) {
            best = [x, z, 0];
            break;
          }
        }
    return best;
  },
  front(p, fd) {
    const h = this.mid(p, fd);
    return [h[0] + 0.5 + (this.rand() - 0.5) * 3, Math.min(L.H - 2, h[1] + 16.5), 0];
  },
  tempo(u) {
    if (!u.land || u.carry === -1) return 1;
    const r = this.rule(u.land);
    return r ? r.feel.speed : 1;
  },
  jump(u, at) {
    if (u.aboard && this.beings) this.beings.off(u);
    this.ev('jump', { id: u.id, x: f1(u.x), z: f1(u.z), X: f1(at[0]), Z: f1(at[1]) });
    [u.x, u.z] = at;
    if (at[2] !== undefined) u.lv = at[2];
    u.rise = 0;
    u.aboard = null;
    if (u.ride) {
      u.ride = 0;
      u.hi = 0;
    }
    u.path = null;
    u.blocked = null;
    u.busy = 0;
    u.last = '';
    if (u.queue) u.queue = [];
    u.zone = '';
    this.settle(u);
  },

  // who came, who left, who stepped on a marked place
  cross(us) {
    for (const u of us) {
      if (u.out || u.aboard || u.T.item || !(u.T.speed > 0)) continue;
      const h = this.ownerAt(u.x, u.z);
      if (h !== u.land) {
        if (u.land) this.event(u.land, 'leave', u);
        u.land = h;
        u.zone = '';
        if (h) {
          this.event(h, 'enter', u);
          if (u.hero && u.p !== h) this.visited(h, u);
        }
      }
      if (!h) continue;
      const r = this.rule(h);
      if (!r || !r.zones.length) continue;
      const o = this.ground(this.laws.get(h)),
        z = r.zones.find((q) => q.lv === u.lv && Math.hypot(u.x - o[0] - 0.5 - q.x, u.z - o[1] - 0.5 - q.z) < q.r),
        n = z ? z.name : '';
      if (n !== u.zone) {
        u.zone = n;
        if (n) this.event(h, 'zone', u, { zone: n });
      }
    }
  },
  event(host, type, u, more) {
    const m = host && u && this.laws.get(host);
    if (!m || !m.rules.on || (u.p === host && !u.hero)) return;
    let q = this.calls.get(host);
    if (!q) this.calls.set(host, (q = []));
    if (q.length >= 16) return;
    const Y = this.yard(host, u),
      h = Y.at,
      o = this.players.get(u.p);
    q.push({
      u: u.id,
      h,
      e: Object.assign(
        {
          type,
          who: o ? o.name : '',
          id: u.id,
          thing: u.T.name,
          person: !!u.hero,
          friend: this.folk.friendly(u.p, host),
          own: u.p === host,
          field: Y.no,
          carrying: u.carry === -1,
          x: f1(u.x - h[0] - 0.5),
          z: f1(u.z - h[1] - 0.5),
          level: u.lv,
        },
        more,
      ),
    });
  },
  // the people who are in a world now
  within(p) {
    const l = this.id
      ? [...this.books.values()].map((b) => this.units.get(b.body)).filter(Boolean)
      : this.lands(p).flatMap((g) => [...g.units]);
    return l.filter((u) => u.hero && u.land === p.id && !u.out);
  },
  // all that waits is told to the owner's program in one call
  answer(host) {
    {
      const q = this.calls.get(host);
      this.calls.delete(host);
      const m = this.laws.get(host),
        p = this.players.get(host);
      if (!m || !p || !q || !q.length) return;
      const c = this.cage(host);
      if (c.rest && this.t < c.rest) return;
      const here = this.within(p).map((u) => {
        const Y = this.yard(host, u),
          h = Y.at;
        return {
          who: (this.players.get(u.p) || {}).name,
          id: u.id,
          x: f1(u.x - h[0] - 0.5),
          z: f1(u.z - h[1] - 0.5),
          level: u.lv,
          field: Y.no,
        };
      });
      let r;
      try {
        r = plain(
          c.call(
            '__think',
            JSON.stringify({
              world: { t: f1(this.t), night: this.night, coins: p.coins, here: here.slice(0, 24) },
              things: [],
              calls: q.map((e) => ({
                m: m.id,
                k: '@on',
                i: '@' + host,
                r: Math.floor(this.rand() * 4e9),
                w: {},
                s: [],
                me: e.e,
              })),
            }),
            40 + q.length * 3,
          ),
        );
      } catch (e) {
        this.stumble(c, p, e);
        return;
      }
      if (Array.isArray(r))
        r.forEach((a, i) => {
          if (!a || !q[i]) return;
          if (a.error) {
            const s = text(a.error, 160);
            if (m.err !== s) {
              m.err = s;
              this.write(p, 'error', { what: 'rules.on', text: s, m: m.id });
            }
            return;
          }
          for (const o of (Array.isArray(a) ? a : [a]).slice(0, 6))
            if (o && typeof o === 'object') this.obey(p, m, q[i], o);
        });
    }
  },
  obey(p, m, q, a) {
    const u = this.units.get(q.u),
      h = q.h || this.home(p),
      v = u && this.players.get(u.p);
    if (a.say && u) {
      const s = text(a.say, 140);
      u.voices = (u.voices || []).filter((t) => this.t - t < 5);
      if (s && u.voices.length < 3) {
        u.voices.push(this.t);
        this.ev('voice', { id: u.id, p: p.id, text: s, x: f1(u.x), z: f1(u.z) });
        if (u.hero && v) {
          if (u.report) u.report.push({ voice: s, who: p.name });
          if (v !== p) this.write(v, 'voice', { who: p.name, text: s });
        }
      }
    }
    if (a.pay !== undefined) {
      const b = a.pay && typeof a.pay === 'object' ? a.pay : null,
        to = b && b.to !== undefined ? this.who(b.to) : v,
        n = Math.floor(num(b ? b.coins : a.pay, 0)),
        k = p.id + '>' + (to || {}).id;
      if (to && to !== p && !to.guest && n > 0 && p.coins >= n && this.t - (this.gave.get(k) || -99) > 10) {
        if (this.gave.size > 4000) this.gave.clear();
        this.gave.set(k, this.t);
        this.pay(p, to, n, 'the rules of this world');
      }
    }
    // moving a visitor is the answer to a step or a word of that visitor and works rarely, so it can not keep searchers out; who carries a treasure is not moved
    if (
      a.put !== undefined &&
      u &&
      !u.out &&
      u.carry !== -1 &&
      !u.busy &&
      (q.e.type === 'zone' || q.e.type === 'say') &&
      this.t - (u.putAt || -99) > MOVED
    ) {
      if (a.put === 'inside') return this.inward(p, m, u, v);
      let at = null;
      if (typeof a.put === 'string') {
        const o = this.who(a.put);
        if (o && o.plot >= 0) at = this.front(o);
      } else {
        const k = Array.isArray(a.put) ? a.put : [obj(a.put).x, obj(a.put).z, obj(a.put).level],
          spot = [num(k[0], NaN), num(k[1], NaN)],
          g = this.id ? spot : local(spot, h),
          far = this.side(),
          x = g[0],
          z = g[1];
        if (Number.isFinite(x) && Number.isFinite(z))
          at = [h[0] + 0.5 + clamp(x, -far, far), h[1] + 0.5 + clamp(z, -far, far), lev(k[2], u.lv)];
      }
      if (at && ((u.T.flies && at[2] >= 0) || this.free(at[0], at[1], at[2]))) {
        u.putAt = this.t;
        this.jump(u, at);
        u.last = 'moved by the world of ' + JSON.stringify(p.name);
      } else if (at && !m.putTold) {
        m.putTold = 1;
        this.write(p, 'error', {
          what: 'rules.on',
          m: m.id,
          text: `put could not move a visitor to ${Math.round(at[0] - h[0] - 0.5)},${Math.round(at[1] - h[1] - 0.5)} level ${at[2]}: ${at[2] && !this.realAt(ci(at[0], at[1], at[2])) ? 'there is no floor at that spot on that level, lay one with build floor' : 'a wall, water or a building with strength stands there'}. The visitor stayed where they were`,
        });
      }
    }
    if (a.order && typeof a.order === 'object')
      for (const k of Object.keys(a.order).slice(0, 6))
        for (const t of this.book(p.id).units) if (t.m && t.T.kind === k) t.order = text(a.order[k], 120);
    if (a.sound && u && this.t - (u.sndAt || -9) >= 1.5) {
      const s = tune(a.sound, 16);
      if (s) {
        u.sndAt = this.t;
        this.ev('sound', { id: u.id, x: f1(u.x), z: f1(u.z), lv: u.lv, s });
      }
    }
    if (a.fx && u && this.t - (u.fxAt || -9) > 1) {
      const f = typeof a.fx === 'object' ? a.fx : { kind: a.fx };
      u.fxAt = this.t;
      this.ev('fx', {
        id: u.id,
        k: FX.includes(f.kind) ? f.kind : 'spark',
        c: color(f.color, '#ffe08a'),
        r: clamp(num(f.r, 2), 0.5, 10),
      });
    }
    if ((a.let || a.feel) && this.t - (m.lawAt || -99) > 10) {
      m.lawAt = this.t;
      const r = m.rules,
        n = rules(
          { let: Object.assign({}, r.let, obj(a.let)), feel: Object.assign({}, r.feel, obj(a.feel)) },
          false,
          null,
          this.id ? { x1: this.side() } : null,
        );
      r.let = n.let;
      r.feel = n.feel;
      for (const g of this.lands(p)) {
        this.stir(g);
        this.refit(g);
      }
    }
  },
  // put: 'inside' is a door on the land of a player: whoever steps through stands in the inner world of that player, if they may be there. Who may not
  // reads why over their head, and the owner once in a letter: a door that does nothing would be a promise that is not kept
  inward(p, m, u, v) {
    if (!this.spaces || this.id || !u.hero || !v) return;
    u.putAt = this.t;
    const no = v.guest
      ? 'Only a player with an AI goes through this door.'
      : u.carry
        ? 'Put down what you carry, then come through.'
        : this.spaces.may(v, p.id)
          ? ''
          : 'This door is closed: the owner has not opened the inner world to you.';
    if (!no) {
      if (this.spaces.turns.room(v, p.id)) this.spaces.enter(v, p.id);
      else this.spaces.turns.wait(v, p.id);
      return;
    }
    u.last = no;
    this.ev('voice', { id: u.id, p: p.id, text: no, x: f1(u.x), z: f1(u.z) });
    if (u.report) u.report.push({ voice: no, who: p.name });
    if (v.guest || u.carry || m.putTold) return;
    m.putTold = 1;
    this.write(p, 'error', {
      what: 'rules.on',
      m: m.id,
      text: `${v.name} stood before the door into your inner world and could not go in: it is not open to them. inside with act "let" and who "friends" or "all" opens it, only when your person says so`,
    });
  },
  // what others may know about a world
  worldOf(m) {
    const r = m.rules,
      h = this.ground(m);
    return {
      p: m.p,
      m: m.id,
      name: r.name || m.name,
      about: r.about,
      let: r.let,
      feel: r.feel,
      zones: r.zones.map((z) => ({
        name: z.name,
        x: f1(h[0] + 0.5 + z.x),
        z: f1(h[1] + 0.5 + z.z),
        r: z.r,
        level: z.lv,
      })),
    };
  },
  // what the author of a move with rules has to know: the newest one is the whole law of a world, and it names the world too
  relawed(m) {
    if (!m.rules || m.in || this.laws.get(m.p) !== m) return '';
    const old = this.mine(m.p)
        .filter((o) => o !== m && o.rules && !o.in)
        .pop(),
      named = m.rules.name;
    return (
      (old
        ? `\nLAWS: the newest move with rules is the whole law of a world, so the rules of move ${old.id} ${JSON.stringify(old.name)} do not count any more. If the player wants both, send this move again with make?replace=${m.id} and all of them in it, or remove one.`
        : '') +
      (named
        ? ''
        : `\nNAME: this move has rules without a name, so the world is called ${JSON.stringify(m.name)} now, like the move. rules: {name: '...'} gives it the name that the player wants.`)
    );
  },
  worlds() {
    return [...this.laws.values()].map((m) => this.worldOf(m));
  },
};
module.exports = { Lands, rules, DEF };
