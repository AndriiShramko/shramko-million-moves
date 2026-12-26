// Things come into the world and leave it: the cells of a move (lay, cellAt, trim), a thing in its place (put, place, reach), away with it (drop, remove). These are methods of World (world.js).
'use strict';
const KART = require('../../client/karting.js'),
  { L, clamp, d2, f1, color, lev, local, WALL } = require('../laws.js'),
  { W, H, LV, base, ci, xOf, zOf, kOf, FAR } = require('../cells.js'),
  { NOACT, NOTHING } = require('../near.js'),
  { stands } = require('../sleep.js'),
  { leave } = require('../heirs.js'),
  { settle } = require('../splat.js'),
  { drain } = require('../slices.js');
const GONE = Object.freeze({ n: -1, kind: '', name: '', look: [] });
const Build = {
  // a look that nobody wears any more is forgotten, its number is never given again
  undef(T) {
    if (T && T.def !== undefined) this.defs[T.def] = GONE;
  },
  def(T) {
    T.def = this.defs.length;
    this.defs.push({
      n: T.def,
      kind: T.kind,
      name: T.name,
      tr: T.tr,
      look: T.look,
      model: T.model,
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
      ride: T.ride,
      field: T.field && T.field.color ? { r: T.field.r, color: T.field.color } : null,
    });
  },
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
  },
  build(m) {
    drain(this.building(m));
  },
  // the same in pieces (slices.js)
  *building(m) {
    for (const b of m.builds) {
      b.left = 0;
      if (m.cut && m.cut.some((c) => c.lv === b.lv)) continue;
      for (let i = 0; i < b.cells.length; i++) {
        if (!b.by || b.done.has(i)) this.lay(m, b, b.cells[i]);
        if (i % 1000 === 999) yield;
      }
      yield;
    }
    this.stir(m.reg, true);
    if (m.over) for (const r of m.over) this.stir(r, true);
  },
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
  },
  // the cell of a place inside the plot where a move stands
  // (a move over several fields counts from far outside, so that no place is below nothing)
  cellAt(m, k, lv) {
    return m.soil
      ? base(lv) + (m.oz + (k >> 14) - FAR) * W + m.ox + (k & 16383) - FAR
      : base(lv) + (m.oz + (k >> 5)) * W + m.ox + (k & 31);
  },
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
    if (this.hard(c) || (b.kind !== 'bridge' && this.landing(c))) return;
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
      if (WALL[b.mat].open && !this.id && this.shuts(this.block1(c), kOf(c))) {
        b.left = (b.left || 0) + 1;
        return;
      }
      this.setMoat(c, 0);
      this.setWall(c, WALL[b.mat].hp);
      this.cellOf.set(c, b.tile || (b.tile = { k: b.mat, m: m.id, h: b.h, c: b.color, hp: WALL[b.mat].hp }));
    }
    this.setReal(c);
    if (this.broken.size) this.broken.delete(c);
  },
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
  },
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
    leave(this, m);
    if (this.id) settle(this);
    this.folk.stands.delete(id);
    this.folk.stock.drop(m, this.id);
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
  },
  put(T, p, x, z, m, lv, by) {
    const B = this.book(p.id),
      u = {
        id: this.folk.nid++,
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
        due: this.tick + 1 + (this.folk.nid % 3) * 2,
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
  },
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
          if (!this.solidAt(c) && !this.landing(c)) this.setSolid(c, u.id);
        } else if (this.solidAt(c) === u.id) this.setSolid(c, 0);
      }
  },
  shift(u, lv) {
    if (u.T.solid) this.block(u, false);
    u.lv = clamp(lv, -LV, LV);
    if (u.T.solid) this.block(u, true);
    u.path = null;
    u.blocked = null;
    u.rise = 0;
    this.settle(u);
  },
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
  },
  hard(c) {
    return this.hard1(this.solidAt(c));
  },
  free(x, z, lv) {
    const c = ci(x, z, lv);
    return (this.id || !KART.inside(x, z)) && this.realAt(c) && !this.moatAt(c) && this.wallAt(c) <= 0 && !this.hard(c);
  },
  *placing(m, T, p) {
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
      if (i % 25 === 24) yield;
      if (m.cut && m.cut.some((c) => c.kind === T.kind && (c.n === undefined || c.n === i))) continue;
      const was = m.bed && (m.bed.get(T.kind) || new Map()).get(i); // it stood already, before its place fell asleep (sleep.js)
      if (m.bed && !was) continue;
      let b = list && list.length ? list[i % list.length] : at;
      const loose = !b || i >= (list && list.length ? list.length : 1);
      if (!b) b = src ? [src.x, src.z + src.T.ext + 1.5, src.lv] : [h[0], h[1] + 5, T.lv];
      let x = was ? was[1] : b[0],
        z = was ? was[2] : b[1];
      const lv = was ? was[3] : b[2];
      for (let k = 0; k < 60 && !was; k++) {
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
      if (u && was) stands(this, u, was.slice(4));
    }
  },
  // how far from the middle of the yard a thing may stand so that its walls stay inside the yard
  reach(T) {
    const r = (e) => (T.solid ? Math.max(1, L.YARD + 0.5 - Math.min(e, 10) * 0.9) : L.YARD);
    return [r(T.ex || T.ext), r(T.ez || T.ext)];
  },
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
  },
  roomy(x, z, T, h, lv) {
    const ex = Math.min(T.ex || T.ext, 10) * 0.9,
      ez = Math.min(T.ez || T.ext, 10) * 0.9,
      B = base(lv);
    if (Math.abs(x - h[0]) < ex + 1.3 && Math.abs(z - h[1]) < ez + 1.3) return false;
    for (let q = Math.floor(z - ez); q < z + ez; q++)
      for (let p = Math.floor(x - ex); p < x + ex; p++)
        if (p < 0 || q < 0 || p >= W || q >= H || this.solidAt(B + q * W + p)) return false;
    return true;
  },
  // ---------- hide and find ----------
  trace(T) {
    const m = (this.now() - T.since) / 60000;
    return clamp(L.TRACE.start - ((L.TRACE.start - L.TRACE.end) * m) / L.TRACE.minutes, L.TRACE.end, L.TRACE.start);
  },
};
module.exports = { Build };
