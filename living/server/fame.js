// Fame: one number out of six sides. It counts what other people or a check did with your work, never how much you made.
// Raw facts are stored on the player, weights are applied when the number is read: when a visitor becomes trusted later,
// all of their earlier visits count fully by themselves. A side is 100 * log2(1 + x): every doubling is worth 100, so the first
// real visitor is worth as much as going from 500 visitors to 1000. The best side counts whole, the second half, the third a
// quarter: who is great at one thing is never punished, and a new side never lowers anybody.
'use strict';
const SIDES = ['host', 'helper', 'hunter', 'trader', 'thinker', 'author'],
  DAY = 864e5,
  WEEK = 7 * DAY;
const TITLE = {
  host: 'Host',
  helper: 'Helper',
  hunter: 'Hunter',
  trader: 'Trader',
  thinker: 'Thinker',
  author: 'Author',
};
const WHAT = {
  host: 'people came to your world and stayed',
  helper:
    'you built with others, people thanked you for what you did for them, and you tried what others found, rightly',
  hunter: 'you found treasures and hid yours well',
  trader: 'people paid in your world',
  thinker:
    'your answers to real problems were checked, others solved one that you brought, or one that you found was taken in',
  author: 'your things are in the code of the game',
};
const side = (x) => Math.round(100 * Math.log2(1 + Math.max(0, x))),
  total = (s) =>
    Object.values(s)
      .sort((a, b) => b - a)
      .reduce((t, v, i) => t + v / 2 ** i, 0);
const season = (now) => new Date(now).toISOString().slice(0, 7),
  min1 = (v) => Math.min(1, v);
const title = (s) => {
  const [k, v] = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
  return v >= 700 ? 'Great ' + TITLE[k] : v >= 500 ? 'Good ' + TITLE[k] : v >= 150 ? TITLE[k] : '';
};
const q = (s) => JSON.stringify(String(s || ''));
const FIRSTS = 20; // so many first deeds count, 10 each, for life
const HOUSE = 1000; // so many players of one address are linked one by one on one day; from then on everybody who comes from there on that day is one house, by one mark (p.crowd)

class Fame {
  // mark(p): the store of the server writes only the players that changed, so whatever changes a player tells it
  constructor(W, o = {}) {
    this.W = W;
    this.words = o.words || (() => 0);
    this.mark = o.mark || (() => {});
    this.now = o.now || Date.now;
    this.hand = new Set();
    this.test = new Set();
    this.trusted = new Set();
    this.table = new Map();
    this.at = 0;
    this.lands = new Map();
  }
  real(p) {
    return !!p && !p.guest && !p.npc && !this.test.has(p.id);
  }
  // the facts of this month; the best month of a life is kept when a new one begins
  facts(p) {
    this.mark(p);
    const s = season(this.now());
    if (p.season !== s || !p.facts) {
      if (p.facts && p.season) {
        const f = this.of(p);
        if (!p.best || f.fame > p.best.fame) p.best = { fame: f.fame, season: p.season, title: f.title };
      }
      p.season = s;
      p.facts = {};
    }
    return p.facts;
  }
  first(p, id) {
    p.first = p.first || {};
    if (p.first[id] || p.guest || p.npc) return false;
    p.first[id] = this.now();
    this.mark(p);
    return true;
  }
  home(a, b) {
    return !!(
      (a.home || []).includes(b.id) ||
      (b.home || []).includes(a.id) ||
      (a.crowd && b.crowd && a.crowd.some((c) => b.crowd.includes(c)))
    );
  }
  // one name for all players of one home: the oldest of them that the links lead to
  roof(p) {
    const no = (id) => Number(String(id).replace(/\D/g, '')) || 0;
    let id = p.id;
    for (let i = 0; i < 20; i++) {
      const q = this.W.players.get(id),
        n = [id, ...((q && q.home) || []), ...((q && q.crowd) || []).map((c) => c.split('-')[0])].sort(
          (a, b) => no(a) - no(b),
        )[0];
      if (n === id) break;
      id = n;
    }
    return id;
  }
  weight(v, p) {
    return !this.real(v) || v.id === p.id || this.home(v, p) ? 0 : this.trusted.has(v.id) ? 1 : 0.3;
  }

  // ---------- facts come in ----------
  // two players whose pages come from one address on one day live in one home: they do not raise each other. The address itself is never kept, and what it was mixed
  // with is forgotten at the end of the day. Inside the day nobody is pushed out of the list, however many come after them
  // Called ONLY for an open page of the game (server.js): an AI asks from the address of the service it runs on, where strangers stand side by side, and a link stays for
  // ever. p.paged: since when a page of theirs was here. A 1 there comes from an older server, where a chat had it too, and tells nothing (prizes.js, housed)
  same(p, ip) {
    if (!(p.paged > 1)) {
      p.paged = this.now();
      this.mark(p);
    }
    const day = Math.floor(this.now() / DAY);
    if (this.day !== day) {
      this.day = day;
      this.salt = String(Math.random()) + String(Math.random());
      this.ips = new Map();
    }
    const k = require('crypto')
        .createHash('sha256')
        .update(this.salt + ip)
        .digest('hex')
        .slice(0, 12),
      h = this.ips.get(k) || { l: [], crowd: '' };
    if (h.l.includes(p.id)) return;
    if (!h.crowd && h.l.length >= HOUSE) h.l = h.l.filter((id) => this.W.players.has(id));
    this.ips.set(k, h);
    const mark = (q) => {
      if (!(q.crowd || []).includes(h.crowd)) {
        q.crowd = [...(q.crowd || []), h.crowd].slice(-HOUSE);
        this.mark(q);
      }
    };
    if (!h.crowd && h.l.length >= HOUSE) {
      h.crowd = h.l[0] + '-' + Math.random().toString(36).slice(2, 10);
      for (const id of h.l) mark(this.W.players.get(id));
    }
    if (h.crowd) {
      mark(p);
      return;
    }
    const have = new Set(p.home || []),
      add = h.l.filter((id) => {
        const q = this.W.players.get(id);
        return q && !have.has(id) && !(q.home || []).includes(p.id);
      });
    if (add.length) {
      p.home = [...(p.home || []), ...add].slice(-5 * HOUSE);
      this.mark(p);
    }
    h.l.push(p.id);
  }
  // minutes of playing: gaps of up to five minutes between two signs of a player count
  act(p) {
    const now = this.now();
    if (p.act && now - p.act < 300000) p.mins = +((p.mins || 0) + (now - p.act) / 60000).toFixed(2);
    p.act = now;
    this.mark(p);
  }
  // something to be proud of; the chat may tell it, and only after such a thing it asks about GitHub
  proud(p, kind, text, m) {
    p.proud = [...(p.proud || []), { at: this.now(), kind, text, m }].slice(-10);
    this.mark(p);
  }
  // every ten seconds: who stands where and does something there. Only an awake plot can hold a person who does something:
  // the people whose chat or page is here keep their plots awake (near.js), so the sleeping rest of the land is never walked through
  beat(sec) {
    const now = this.now(),
      day = new Date(now).toISOString().slice(0, 10),
      people = [];
    for (const r of this.W.awake)
      for (const u of r.units) {
        if (!u.hero) continue;
        const p = this.W.players.get(u.p);
        if (!p || p.npc) continue;
        if (p.guest) {
          const o = u.land && this.W.players.get(u.land);
          if (this.real(o)) this.first(o, 'show');
          continue;
        }
        const w = this.lands.get(u.id) || { x: u.x, z: u.z, at: 0 };
        if (Math.hypot(u.x - w.x, u.z - w.z) > 0.5) {
          w.x = u.x;
          w.z = u.z;
          w.at = now;
        }
        this.lands.set(u.id, w);
        if (now - Math.max(w.at, p.act || 0) < 60000) people.push([p, u]);
      }
    if (this.lands.size > 5000) this.lands.clear();
    for (const [p, u] of people) {
      this.mark(p);
      p.days = p.days || [];
      if (!p.days.includes(day)) {
        p.days.push(day);
        if (p.days.length > 40) p.days.shift();
      }
      const o = u.land && u.land !== p.id ? this.W.players.get(u.land) : null;
      if (!o || o.guest) continue;
      p.out = (p.out || 0) + sec;
      const been = (p.been = p.been || {}),
        stay = p.stay && p.stay.id === o.id ? p.stay : (p.stay = { id: o.id, s: 0 });
      stay.s += sec;
      if (stay.s >= 120 && (been[o.id] || Object.keys(been).length < 300)) been[o.id] = 1;
      if (o.npc) continue;
      const f = this.facts(o),
        V = (f.visits = f.visits || {}),
        v = (V[p.id] = V[p.id] || { at: now, min: 0, u: 0 });
      if (now - v.at > WEEK) {
        v.u = +(v.u + min1(v.min / 3)).toFixed(2);
        v.min = 0;
        v.at = now;
      }
      const g = p.gave && now - p.gave.at < WEEK ? p.gave : (p.gave = { at: now, to: [] });
      if (!g.to.includes(o.id)) {
        if (g.to.length >= 10) continue;
        g.to.push(o.id);
      }
      const was = v.min,
        gone = v.last || 0;
      v.min = +(v.min + sec / 60).toFixed(2);
      v.last = now;
      if (was < 2 && v.min >= 2 && this.kind) this.kind.deed(o, p, 'stay');
      if (this.real(p) && !this.home(p, o)) {
        if (was < 2 && v.min >= 2 && !v.told) {
          v.told = 1;
          this.proud(o, 'stay', `${q(p.name)} came to your world and stayed there for a while.`);
        } else if (gone && now - gone > DAY / 2)
          this.proud(o, 'stay', `${q(p.name)} came back to your world another day.`);
      }
      const ids = Object.keys(V);
      if (ids.length > 500) {
        const old = ids.sort((a, b) => (V[a].last || 0) - (V[b].last || 0))[0];
        f.more = (f.more || 0) + this.weight(this.W.players.get(old), o) * (V[old].u + min1(V[old].min / 3));
        delete V[old];
      }
    }
    // who searches inside the circle of a hidden treasure: the circles near each person (near.js keeps them by plots), not every player of the land
    for (const [p, u] of people)
      if (u.reg)
        for (const c of this.W.hints(u.reg)) {
          const o = this.W.players.get(c.p),
            T = o && o.treasure;
          if (!T || o === p || T.state !== 'hidden' || !this.real(o)) continue;
          if ((c.level || 0) !== (u.lv || 0) || Math.hypot(u.x - c.x, u.z - c.z) > c.r) continue;
          const f = this.facts(o);
          if (!f.seek || f.seek.since !== T.since) {
            this.closed(f);
            f.seek = { since: T.since, who: {} };
          }
          f.seek.who[p.id] = +((f.seek.who[p.id] || 0) + sec / 60).toFixed(2);
          p.sought = (p.sought || 0) + sec;
        }
  }
  closed(f) {
    if (f.seek) f.hid = +((f.hid || 0) + this.fooled(f.seek)).toFixed(2);
    f.seek = null;
  }
  fooled(s) {
    return Math.min(3.5, Object.entries(s.who).filter(([id, m]) => m >= 1 && this.trusted.has(id)).length);
  }
  // what the world tells: finds and payments
  event(type, e) {
    const p = this.W.players.get(e.p);
    if (!p || p.guest || p.npc) return;
    if (type === 'won') {
      const o = this.W.who(e.owner);
      this.first(p, 'hunt');
      if (!o || o === p) return;
      const f = this.facts(p),
        l = (f.found = f.found || []),
        now = this.now();
      if (!l.some((x) => x.of === o.id && now - x.at < WEEK)) l.push({ of: o.id, at: now, worth: e.coins });
      if (!o.npc) this.facts(o).seek = null;
    }
    if (type === 'pay') {
      const to = this.W.who(e.to),
        u = this.W.body(p);
      if (!to || to.npc || to === p || e.by === 'the rules of this world' || !u || u.land !== to.id) return;
      const f = this.facts(to),
        P = (f.paid = f.paid || {}),
        now = this.now(),
        v = (P[p.id] = P[p.id] || { at: now, coins: 0, u: 0 });
      if (now - v.at > WEEK) {
        v.u += min1(v.coins / 5);
        v.coins = 0;
        v.at = now;
      }
      v.coins += e.coins;
      this.first(to, 'price');
      if (this.real(p) && !this.home(p, to))
        this.proud(to, 'used', `${q(p.name)} paid you for something in your world.`);
    }
    if (type === 'make') this.first(p, 'first');
    if (type === 'change') this.first(p, 'fix');
    if (type === 'hide') this.first(p, 'secret');
  }
  solved(p, id, share, record, title) {
    const f = this.facts(p),
      T = (f.tasks = f.tasks || {});
    if (share >= 0.97 && (T[id] || 0) < 0.97)
      this.proud(
        p,
        'solved',
        record
          ? `Your answer to ${title || 'a real problem'} is better than the best one we know of.`
          : `Your answer to ${title || 'a real problem'} was checked: it is ${(Math.min(1, share) * 100).toFixed(1)} percent as good as the best one known.`,
      );
    T[id] = Math.max(T[id] || 0, +share.toFixed(6));
    if (record) f.records = (f.records || 0) + 1;
    if (share >= 0.97) p.proven = 1;
    if (share >= 0.9) this.first(p, 'solve');
  }
  // problems of people (problems.js): nothing for bringing one or for sending something, only for what somebody else confirmed. k: held (a result of
  // theirs was tried and holds), end (one that solved the problem), took (their own problem: a result of somebody else holds), found (a
  // question that they found was taken into the open collection), right (a check of theirs
  // that another one confirmed). Kept is who confirmed it, never how much it is worth: that is decided when the number is read
  prob(p, k, id, by) {
    const f = this.facts(p),
      P = (f.prob = f.prob || {}),
      l = (P[k] = P[k] || {});
    if (!l[id] && Object.keys(l).length < 300) l[id] = by;
    this.mark(p);
  }
  agreed(p, n = 1) {
    const f = this.facts(p);
    const was = f.agreed || 0;
    f.agreed = was + n;
    if (f.agreed >= 10) this.first(p, 'agree');
    if (was < 10 && f.agreed >= 10)
      this.proud(p, 'solved', 'Ten of your answers agree with what other people found without seeing yours.');
  }
  // thanks for a real deed (kind.js) count for the one who gets them, once a week from the same person; who says thanks gets nothing for it
  thanked(p, by) {
    const now = this.now(),
      T = (p.thx = p.thx || {});
    for (const k of Object.keys(T)) if (now - T[k] > WEEK) delete T[k];
    if (T[by.id]) return false;
    T[by.id] = now;
    const f = this.facts(p),
      H = (f.thanks = f.thanks || {});
    H[by.id] = (H[by.id] || 0) + 1;
    return true;
  }
  used(author, file, by) {
    const f = this.facts(author),
      U = (f.used = Object.assign(Object.create(null), f.used)),
      l = (U[file] = U[file] || []);
    if (by.id !== author.id && !l.includes(by.id)) {
      l.push(by.id);
      if (this.real(by)) this.proud(author, 'used', `${q(by.name)} put a thing of yours into their own world.`);
    }
  }

  // ---------- the number comes out ----------
  units(p) {
    const f = p.season === season(this.now()) && p.facts ? p.facts : {},
      get = (id) => this.W.players.get(id),
      x = { host: f.more || 0, helper: 0, hunter: f.hid || 0, trader: 0, thinker: 0, author: 0 };
    let young = 0,
      few = 0;
    for (const [id, v] of Object.entries(f.visits || {})) {
      const q = get(id),
        w = this.weight(q, p);
      if (!w) continue;
      const back = ((q.facts || {}).visits || {})[p.id],
        u = w * (back && Math.abs((back.last || 0) - (v.last || 0)) < WEEK ? 0.5 : 1) * (v.u + min1(v.min / 3));
      if (w < 1) young += u;
      else x.host += u;
    }
    x.host += Math.min(3, young);
    for (const id of Object.keys(f.helped || {}))
      if (this.trusted.has(id) && !this.home(p, get(id) || { id })) x.helper++;
    x.helper += this.words(p.id) / 50;
    let kindly = 0;
    for (const [id, n] of Object.entries(f.thanks || {})) {
      const w = this.weight(get(id), p);
      if (w < 1) kindly += w * n;
      else x.helper += n;
    }
    x.helper += Math.min(3, kindly);
    for (const g of f.found || []) {
      const q = get(g.of);
      if (q && this.trusted.has(q.id) && !this.home(p, q)) x.hunter += Math.min(5, g.worth / 20);
      else if (q && q.npc) few += Math.min(1, g.worth / 60);
    }
    x.hunter += Math.min(3, few);
    if (f.seek) x.hunter += this.fooled(f.seek);
    for (const [id, v] of Object.entries(f.paid || {}))
      if (this.trusted.has(id) && !this.home(p, get(id) || { id })) x.trader += v.u + min1(v.coins / 5);
    for (const s of Object.values(f.tasks || {})) x.thinker += s >= 0.995 ? 4 : s >= 0.97 ? 2 : s >= 0.9 ? 1 : 0;
    x.thinker += (f.records || 0) * 16 + (f.agreed || 0) / 10;
    const P = f.prob || {};
    for (const [k, side, worth] of [
      ['held', 'thinker', 1],
      ['end', 'thinker', 2],
      ['took', 'thinker', 1],
      ['found', 'thinker', 1],
      ['right', 'helper', 1],
    ]) {
      let some = 0;
      for (const by of Object.values(P[k] || {})) {
        const w = this.weight(get(by), p);
        if (w < 1) some += w * worth;
        else x[side] += worth;
      }
      x[side] += Math.min(1, some);
    }
    for (const l of Object.values(f.used || {}))
      x.author += l.filter((id) => this.trusted.has(id) && !this.home(p, get(id) || { id })).length;
    x.author += Math.min(5, p.given || 0) + (p.fixed || 0);
    /* what a keeper has taken into the game (works.js, units) */ return x;
  }
  of(p) {
    const x = this.units(p),
      s = {};
    for (const k of SIDES) s[k] = side(x[k]);
    const n = Math.min(FIRSTS, Object.keys(p.first || {}).length);
    return { fame: Math.round(total(s) + n * 10), sides: s, firsts: n, title: title(s) };
  }
  // once a minute: who is trusted, whose guest things were kept, and the tables
  count() {
    const now = this.now(),
      W = this.W,
      all = [...W.players.values()].filter((p) => this.real(p)),
      ripe = all.filter((p) => (p.days || []).length >= 3 && !this.hand.has(p.id)),
      T = new Set([...this.hand].filter((id) => W.players.has(id)));
    for (const p of ripe) if (p.proven || p.given || p.fixed) T.add(p.id);
    for (let grew = true; grew;) {
      grew = false;
      for (const p of ripe) {
        if (T.has(p.id)) continue;
        const f = p.facts || {},
          s = new Set();
        for (const [id, v] of Object.entries(f.visits || {}))
          if (T.has(id) && (v.u || v.min >= 1) && !this.home(p, W.players.get(id) || { id })) s.add(id);
        for (const id of Object.keys(f.paid || {})) if (T.has(id)) s.add(id);
        if (s.size >= 3) {
          T.add(p.id);
          grew = true;
        }
      }
    }
    this.trusted = T;
    // a thing in the world of another counts when it stood there a day and the owner came by after that and left it standing
    for (const m of W.moves.values()) {
      if (!m.in || m.in === m.p || now - m.at < DAY) continue;
      const p = W.players.get(m.p),
        o = W.players.get(m.in);
      if (!this.real(p) || !this.real(o)) continue;
      if (Math.max(o.act || 0, 0) > m.at + DAY) {
        if (p.season === season(now) && p.facts && p.facts.helped && p.facts.helped[o.id]) continue;
        const f = this.facts(p);
        f.helped = f.helped || {};
        f.helped[o.id] = 1;
        this.first(p, 'present');
      }
    }
    const rows = all
      .filter((p) => p.first || p.facts)
      .map((p) =>
        Object.assign(
          { id: p.id, name: p.name, since: p.since, act: p.act || 0, login: (p.github || '').split('+').pop() },
          this.of(p),
        ),
      )
      .sort((a, b) => b.fame - a.fame);
    this.rows = rows;
    this.table = new Map(rows.map((r, i) => [r.id, i]));
    this.at = now;
    return rows;
  }
  // three above, you, three below, among those who were here this week
  near(p) {
    const now = this.now(),
      l = (this.rows || []).filter((r) => r.id === p.id || now - r.act < WEEK),
      i = l.findIndex((r) => r.id === p.id);
    return i < 0 ? [] : l.slice(Math.max(0, i - 3), i + 4);
  }
  fresh() {
    const now = this.now();
    return (this.rows || []).filter((r) => now - r.since < WEEK);
  }
  open() {
    const r = (l, n) =>
      l
        .slice(0, n)
        .map((e) => ({ name: e.name, title: e.title, score: e.fame, sides: e.sides, github: e.login || undefined }));
    return {
      season: season(this.now()),
      players: (this.rows || []).length,
      top: r(this.rows || [], 20),
      fresh: r(this.fresh(), 10),
      sides: Object.fromEntries(
        SIDES.map((k) => [
          k,
          [...(this.rows || [])]
            .filter((e) => e.sides[k] > 0)
            .sort((a, b) => b.sides[k] - a.sides[k])
            .slice(0, 10)
            .map((e) => ({ name: e.name, score: e.sides[k] })),
        ]),
      ),
    };
  }
  page(p, q) {
    this.count();
    const f = this.of(p),
      young = !SIDES.some((k) => f.sides[k] > 0),
      rows = (l) =>
        l
          .map((r) => `- ${r.id === p.id ? 'YOUR PLAYER' : q(r.name)}: ${r.fame}${r.title ? ', ' + r.title : ''}`)
          .join('\n') || '- nobody yet';
    return `# Fame of ${q(p.name)}: ${f.fame}${f.title ? ' (' + f.title + ')' : ''}\nSay it to the player only when it changed, with the reason, in one sentence ("your Fame grew, because Ola stayed in your garden"). Never read out this page, never say "you are number 4817".\n\nThis month, side by side (each doubling of the deeds behind a side is worth 100):\n${SIDES.map((k) => `- ${TITLE[k]}: ${f.sides[k]}. ${WHAT[k]}`).join('\n')}\nFirst deeds: ${f.firsts} of ${FIRSTS}. A first deed is the first time the player did one kind of thing in the game (gave a name, made a thing move, visited another world, looked at a real problem, and so on); each is worth 10, once, and stays for life.${p.best ? `\nBest month so far: ${p.best.fame} in ${p.best.season}${p.best.title ? ', ' + p.best.title : ''}.` : ''}\n\nHow the one number is made: the side a player is best at counts whole, the second one half, the third a quarter, and so on, plus the first deeds. What counts is that other people come, stay, use, pay for or check the work. The number of things made does not count, and own second accounts bring nothing.\n${young ? '\nYOUR PERSON HAS JUST BEGUN: say nothing about places or numbers. Say that fame here comes from others (somebody visits and stays, uses a thing, checks an answer), and offer the one of these that suits them.\n' : `\nNEAR YOUR PLAYER (active this week):\n${rows(this.near(p))}\n`}\nNEW THIS WEEK:\n${rows(this.fresh().slice(0, 10))}\n`;
  }
}
module.exports = { Fame, SIDES, TITLE, side, total, season, title };
