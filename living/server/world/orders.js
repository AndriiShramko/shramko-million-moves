// What a thing does: strikes, shoots, gives, takes, says (strike, fire, give, take, tell), its turn in a step (act), its work (labour), and what the player told their person (orders). These are methods of World (world.js).
'use strict';
const { L, clamp, color, d2, f1, num, pt, text } = require('../laws.js'),
  { ci } = require('../cells.js');
const DT = L.DT;
const Orders = {
  strike(u, q) {
    const T = u.T,
      e = this.find(q);
    if (e) {
      if (
        e === u ||
        e.lv !== u.lv ||
        this.folk.friendly(e.p, u.p) ||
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
    if (b && !b.out && !u.calm && !this.folk.friendly(b.p, u.p)) {
      u.cd = this.t + T.hit.every;
      this.ev('hit', { id: u.id, to: b.id });
      this.hurt(b, T.hit.power, u);
      u.last = 'hit';
    }
  },
  fire(u, q) {
    const S = u.T.shot,
      e = this.find(q),
      p = e ? [e.x, e.z] : pt(q);
    if (!p || (e && (e.lv !== u.lv || this.folk.friendly(e.p, u.p))) || d2(u.x, u.z, p[0], p[1]) > S.range + 1) return;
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
  },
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
  },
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
  },
  // by: the name of the thing that pays, or the rules; '' is a person who pays with their own hand. Things and rules give only to people who may be here
  // at: the place where the one who pays stands. Only those who may read what happens there read of it, and the rules of that place hear of the coins
  pay(o, to, n, by, at = this) {
    if (by && !this.welcome(to.id)) return;
    o.coins -= n;
    to.coins += n;
    this.folk.marked.add(o.id);
    this.folk.marked.add(to.id);
    this.stir(this.homeOf(o));
    this.stir(this.homeOf(to));
    at.news('pay', { p: o.id, who: o.name, to: to.name, coins: n, by });
    this.folk.inbox(to, 'coins', { who: o.name, by, coins: n });
    if (by !== 'the rules of this world') at.event(to.id, 'pay', at.body(o), { coins: n });
  },
  who(q) {
    const land = this.spaces ? this.spaces.common : this; // the numbers of worlds and the places on the map belong to the common land
    if (q && typeof q === 'object' && q.id) q = Number(q.id);
    if (typeof q === 'number') {
      const u = this.units.get(q);
      return u ? this.players.get(u.p) : null;
    }
    const s = String(q || '')
        .toLowerCase()
        .trim(),
      P = this.players,
      one = P.get(this.folk.names.get(s)) || P.get(q);
    if (one) return one;
    // the number of a world works wherever its name does (world12, w12, #12), and so does its middle (112,16): names in letters that a shell can not send stay reachable
    const n = /^(?:world|w|#)[ _-]?(\d{1,7})$/.exec(s),
      c = !n && /^(\d{1,5})\s*[,; ]\s*(\d{1,5})$/.exec(s);
    if (n) return P.get(land.whose(n[1] - 1)) || null;
    if (c) return P.get(land.ownerAt(+c[1], +c[2])) || null;
    // letters of UTF-8 that were read one byte at a time on the way
    if (/[\u0080-\u00ff]/.test(s) && !/[\u0100-\uffff]/.test(s)) {
      const t = Buffer.from(String(q), 'latin1').toString('utf8').toLowerCase().trim();
      return P.get(this.folk.names.get(t)) || null;
    }
    return null;
  },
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
  },
  tell(u, to, s) {
    s = text(s, 160);
    if (!s || this.t - u.tellAt < 6) return 'wait 6 seconds between messages';
    if (this.folk.tired(u.p, this.t)) return 'wait: 12 letters a minute from one player';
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
      if (o && o !== me && !this.closed(o.id, me.id) && (u.hero || this.welcome(o.id)))
        this.folk.inbox(o, 'told', { who: me.name, thing: e.T.name, text: s });
      return 'told ' + e.T.name;
    }
    const p = e ? this.players.get(e.p) : this.who(to);
    if (p && p !== me && this.closed(p.id, me.id)) return p.name + ' takes no letters from your person';
    if (p && !u.hero && !this.welcome(p.id))
      return p.name + ' may not be in this world, so its things do not write to them';
    if (p && p !== me) {
      u.tellAt = this.t;
      this.folk.inbox(p, 'letter', { who: me.name, from: u.T.name, text: s });
      return 'told ' + JSON.stringify(p.name);
    }
    return 'nobody has that name';
  },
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
    if (o && o.id !== u.p) this.write(o, 'taken', { who: this.players.get(u.p).name, by: u.T.name, what: i.T.name });
    return true;
  },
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
          if (this.book(u.p).alive >= this.bounds(this.players.get(u.p)).alive) continue;
          e.led = 1;
          this.enliven(e);
        }
        if (s.pose !== undefined) e.pose = typeof s.pose === 'string' && e.T.poses[s.pose] ? s.pose : '';
        if (s.label !== undefined) e.label = text(s.label, 40);
        if (s.tint !== undefined) e.tint = color(s.tint, '');
        if (s.size !== undefined) e.size = +clamp(num(s.size, 1), 0.2, 8).toFixed(1);
      }
    }
  },
  alight(u) {
    if (u.aboard && this.beings) return this.beings.off(u);
    u.hi = 0;
    u.ride = 0;
    u.rise = 0;
    u.sp = 0;
    u.path = null;
  },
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
  },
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
  },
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
      if (!(e.p === u.p || e.T.soft || (e.hero && this.folk.friendly(u.p, e.p))))
        return done('one rides only own things, free things and friends');
      const lord = e.p === u.p && u.land === u.p && this.ownerAt(e.x, e.z) === u.p;
      if (lord || (e.lv === u.lv && near < 2.6 + e.T.ext * (e.size || 1))) {
        u.ride = e.id;
        this.riding.add(u);
        u.path = null;
        if (!this.id && this.folk.kind && e.p !== u.p) this.folk.kind.rode(u, e);
        return done('riding ' + JSON.stringify(e.T.name) + ': {"off":true} or any go gets off');
      }
      return stuck || (e.lv !== u.lv && !this.realAt(ci(e.x, e.z, e.lv))) ? null : at;
    } // a mount that is away over a place with no floor is waited for
    if (near < (q.id ? 2.2 : 0.4)) return done('came');
    return stuck ? done(SHUT) : at;
  },
};
module.exports = { Orders };
