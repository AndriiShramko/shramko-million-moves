// Treasures: hidden (hide), growing (grown, worth), found by others (dig), brought home (arrive), dug up by their owner (cash). These are methods of World (world.js).
'use strict';
const { L, d2, f1, lev, looks, pt, text } = require('../laws.js'),
  { W, N, base, ci, xOf, zOf } = require('../cells.js');
const Treasures = {
  // what a treasure has grown: its owner gets only this, the coins of the start are for somebody else who finds it. One that was hidden before this rule (it has
  // no mark nu) pays its owner once what was shown to them
  grown(T) {
    return Math.max(0, this.worth(T) - (T.nu ? L.VALUE.start : 0));
  },
  worth(T) {
    return T.state === 'hidden'
      ? Math.round(Math.min(L.VALUE.max, T.value + L.VALUE.start + ((this.now() - T.since) / 60000) * L.VALUE.perMin))
      : Math.round(T.value);
  },
  where(T) {
    if (T.state === 'hidden' && T.in) {
      const u = this.units.get(T.in);
      if (u) return [u.x, u.z, u.lv];
    }
    return [T.x, T.z, T.lv || 0];
  },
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
  },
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
  },
  // The treasure of a player as this place knows it. The game of hiding and finding belongs to the common land: in an inner world the owner decides who comes in
  chest(p) {
    return this.id ? null : (p && p.treasure) || null;
  },
  hide(p, o) {
    const T = this.chest(p);
    if (!T)
      return {
        error: p.guest
          ? 'Guests have no treasure. Join first.'
          : 'A treasure is hidden on the common land, not in here.',
      };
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
      if (u.p !== p.id) this.folk.inbox(this.players.get(u.p), 'guest_treasure', { who: p.name, thing: u.T.name });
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
  },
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
  },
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
  },
  // What an owner digs up brings a few coins a day: a treasure pays for danger, not for time. The rest stays in it. A treasure from before the mark nu pays once what was shown
  cash(p) {
    const T = this.chest(p);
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
  },
  safe(p) {
    const T = p.treasure;
    T.state = 'safe';
    T.in = 0;
    T.hand = 0;
    T.lv = 0;
    [T.x, T.z] = this.home(p);
    this.post(p);
  },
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
  },
  surface(p, why) {
    const q = this.where(p.treasure);
    this.open(p, q[0], q[1], q[2]);
    this.news('open', { p: p.id, who: p.name, what: p.treasure.name, x: f1(q[0]), z: f1(q[1]) });
    this.folk.inbox(p, 'open', { what: p.treasure.name, why, x: Math.round(q[0]), z: Math.round(q[1]) });
  },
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
      this.folk.inbox(bp, 'found', { who: me.name, by: u.T.name, what: T.name });
      if (this.folk.kind) this.folk.kind.rough(me, bp, this.ownerAt(u.x, u.z), 'treasure');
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
    if (bp && real < L.DIG.warm) this.folk.inbox(bp, 'near', { who: me.name, by: u.T.name, cells: Math.round(real) });
    return a;
  },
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
  },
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
    this.folk.inbox(me, 'won', { what: T.name, owner: own.name, coins: v });
    this.folk.inbox(own, 'lost', { what: T.name, who: me.name, coins: v });
  },
};
module.exports = { Treasures };
