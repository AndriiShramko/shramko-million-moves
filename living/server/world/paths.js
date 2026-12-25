// How a thing comes to a place: the search for a way (seek), the steps along it (walk), and from floor to floor (route). These are methods of World (world.js).
'use strict';
const KART = require('../../client/karting.js'),
  { L, clamp, d2 } = require('../laws.js'),
  { shut } = require('../splat.js'),
  { W, H, N, SIDE, base, lvOf, ci, xOf, zOf, kOf, middle } = require('../cells.js');
const DT = L.DT,
  WIN = 512,
  LEG = 200;
// the three tables of a search and its number. One set for all worlds: a search is over before the next one begins
const COST = new Float32Array(WIN * WIN),
  MARK = new Int32Array(WIN * WIN),
  PREV = new Int32Array(WIN * WIN);
let runs = 0;
const Paths = {
  // ---------- moving ----------
  // what is free shuts no way: people and things walk through it, so a train runs through its station and a ball rolls over its table
  pass(c, u) {
    const b = this.blk(c),
      k = kOf(c);
    /* nobody walks over the race track; who stands there may leave */ if (
      !this.id &&
      KART.inside(xOf(c), zOf(c)) &&
      !KART.inside(u.x, u.z)
    )
      return false;
    // the walls and trees of a real place; whoever stands on one of them gets down
    if (c < N && this.scan && shut(this, xOf(c) + 0.5, zOf(c) + 0.5) && !shut(this, u.x, u.z)) return false;
    if (!b) return c < N || middle(k);
    if ((c >= N && !b.real[k]) || (b.moat && b.moat[k]) || (b.wall && b.wall[k] > 0)) return false;
    const s = b.solid ? b.solid[k] : 0;
    if (!s || s === u.id) return true;
    const q = this.units.get(s);
    return !q || q.out > 0 || q.T.soft || (q.T.gate && this.folk.friendly(u.p, q.p));
  },
  clear(u, x1, z1) {
    const l = d2(u.x, u.z, x1, z1),
      n = Math.ceil(l * 2);
    for (let i = 1; i <= n; i++) {
      const x = u.x + ((x1 - u.x) * i) / n,
        z = u.z + ((z1 - u.z) * i) / n;
      if (!this.pass(ci(x, z, u.lv), u)) return [Math.floor(x) + 0.5, Math.floor(z) + 0.5];
    }
    return null;
  },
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
      run = ++runs,
      g = COST,
      mark = MARK,
      prev = PREV,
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
  },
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
  },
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
  },
  ahead(u, gx, gz) {
    const e = u.path.length ? u.path[u.path.length - 1] : [u.x, u.z];
    return this.clear({ x: e[0], z: e[1], lv: u.lv, id: u.id, p: u.p }, gx, gz);
  },
  plotAt(x, z) {
    const i = clamp(Math.floor(x / L.PLOT), 0, SIDE - 1),
      j = clamp(Math.floor(z / L.PLOT), 0, SIDE - 1);
    return { k: j * SIDE + i, x: i * L.PLOT + 16, z: j * L.PLOT + 16 };
  },
  // the way to another level: walkers and people climb the stairs in the middle of a world, a level in RISE seconds; flyers rise anywhere above the ground
  // a thing without strength in the world where its move stands: it needs no stairs and no floor there
  athome(u) {
    const m = u.T.soft && u.m && this.moves.get(u.m);
    return !!m && u.land === (m.in || m.p);
  },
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
  },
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
  },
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
    if (u.hero && !fly) this.ashore(u);
  },
  turn(u, x, z) {
    const w = Math.atan2(x - u.x, z - u.z),
      d = Math.atan2(Math.sin(w - u.a), Math.cos(w - u.a));
    u.a += clamp(d, -2, 2);
  },
};
module.exports = { Paths };
