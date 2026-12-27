// How the game grows, in numbers: how many people came, played, came back, for how long, and how far they got. Only sums of days are kept.
// - stats.json: one row of sums for every day, 25 months of them. No name, no address, no number of a player.
// - stats-day.json: who played today and for how many seconds, so that a new version of the server in the middle of a day loses nothing. It is
//   begun anew at midnight (Warsaw); the sums are what is left of it.
// A guest has no key that lives longer than a page. So that one guest who opens three pages is one person, the address and the kind of browser are
// mixed with a random word of this day into a mark that lives in the memory only: it is never written, and at midnight, or when the server starts
// anew, nobody can make it again.
// Beside the new people stands from how many homes they came (one address of the net, or players who live together for fame.js): a crowd from one home is seen as one.
// A player whose page was never opened has no home that we know (an AI comes from the address of its maker), and is counted as such. One home has 50 different guests
// a day at most and all homes together 50,000: a program that calls itself another browser each time fills neither the numbers nor the memory.
// Players for tests and robots are not counted; the owner of the game is counted apart from everybody. A player is one for tests when admin.json says so,
// or when their AI ever sent the header x-mm-test: our own programs send it, and nobody has to keep a list of what they made.
// What is counted costs the same for every request, however many people play.
// The first steps of a player (STEPS) are remembered with the player, so that each is told once: a page whose person said yes to Google Analytics
// asks for them (site/public/stat.js), and what leaves is only the name of the step and the kind of the AI.
// The time on the pages of the site and people as a whole are in stats/site.js, the AIs in stats/ais.js, days and long lists in stats/sums.js.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { SEC, EDGES, dayOf, no, day, inc, tally, middle } = require('./stats/sums.js');
const GAP = 300 * SEC,
  KEEP = 760,
  SEEN = 5,
  HOME = 50,
  ALL = 50000; // a silence of five minutes ends a visit; a page that is in front of somebody asks about 20 times in 10 seconds, a hidden one 2 or 3 times
const STEPS = [
    'ai_connected',
    'first_build',
    'first_flight',
    'first_answer',
    'field_gift',
    'problem_help',
    'world_saved',
    'github_linked',
    'pull_request',
    'came_back',
  ],
  BIT = Object.fromEntries(STEPS.map((s, i) => [s, 1 << i]));
const DOORS = ['link', 'mcp', 'open', 'api'],
  AIS = ['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'Cursor', 'Grok', 'Mistral', 'DeepSeek', 'Qwen', 'Kimi'],
  KINDS = ['terminal', 'program', 'connector'],
  LINKS = ['world', 'inner', 'thing', 'lap', 'place', 'page', 'ai', 'problem', 'job', 'jobs'];
const ROBOT =
  /bot\b|bot\/|crawl|spider|slurp|headless|phantom|lighthouse|prerender|puppeteer|playwright|selenium|externalhit|monitor|uptime/i;
// where a person came from: only these words are kept, whatever the page says
const FROM = [
  ['chatgpt', /chatgpt|openai/],
  ['claude', /claude|anthropic/],
  ['gemini', /gemini/],
  ['perplexity', /perplexity/],
  ['copilot', /copilot/],
  ['search', /google|bing|duckduckgo|yandex|ecosia|yahoo|qwant|brave/],
  ['youtube', /youtu/],
  ['facebook', /facebook|^fb\b|fb\.|messenger/],
  ['instagram', /instagram/],
  ['reddit', /reddit/],
  ['github', /github/],
  ['discord', /discord/],
  ['linkedin', /linkedin|lnkd/],
  ['x', /twitter|^x$|^x\.com|^t\.co$/],
  ['telegram', /telegram|^t\.me$/],
  ['tiktok', /tiktok/],
  ['habr', /habr/],
  ['devto', /^dev\.?to$/],
  ['hackernews', /ycombinator|hackernews/],
  ['catalog', /mcp|glama|smithery|pulse/],
  ['mail', /mail|outlook/],
  ['goggles', /goggles/],
  ['ours', /flyreelstudio|gsfpv/],
];
const come = (ref, utm) => {
  for (const s of [utm, ref]) {
    const v = String(s || '')
      .toLowerCase()
      .slice(0, 60);
    if (v) return (FROM.find((f) => f[1].test(v)) || ['other'])[0];
  }
  return 'direct';
};
// one home of the net: an address, and of the new long addresses the half that a home gets as its own
const net = (ip) => {
  const s = String(ip || '');
  if (!s.includes(':')) return s;
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) return v4[1];
  const [a, b] = s.split('%')[0].split('::'),
    l = a ? a.split(':') : [],
    r = b ? b.split(':') : [];
  if (b !== undefined) while (l.length + r.length < 8) l.push('0');
  return [...l, ...r]
    .slice(0, 4)
    .map((x) => parseInt(x, 16).toString(16))
    .join(':');
};
class Stats {
  // W: the world; fame, ways, hands: what is known about players; pilots: who is in the air; owner: is this a player of the keepers
  constructor(o) {
    Object.assign(
      this,
      {
        now: Date.now,
        mark() {},
        pilots: () => [],
        ways: () => ({}),
        hands: () => [],
        chats: () => new Map(),
        owner: () => false,
      },
      o,
    );
    this.born0 = this.now();
    this.beaten = this.now();
    this.tags = new WeakMap();
    this.hot = new Map();
    this.cost = 0;
    this.load();
  }
  skip(p) {
    return !p || p.npc || !!p.tst || this.fame.test.has(p.id) || this.owner(p);
  }
  human(ua, h) {
    return /^Mozilla\//.test(ua) && !ROBOT.test(ua) && !(h && h['x-mm-test']);
  }

  // ---------- the disk ----------
  file(n) {
    return path.join(this.dir, n);
  }
  load() {
    // a file that cannot be read is put aside, never written over: somebody may still mend it. The days have a second copy, one day older
    const read = (n, right) => {
      let s = '';
      try {
        s = fs.readFileSync(this.file(n), 'utf8');
      } catch (e) {
        return null;
      }
      try {
        const o = JSON.parse(s);
        if (right(o)) return o;
      } catch (e) {
        /* half a file */
      }
      const bad = `${n}.bad-${this.now()}`;
      try {
        fs.renameSync(this.file(n), this.file(bad));
      } catch (e) {
        void e;
      }
      console.log('stats', n, 'cannot be read, it is kept as', bad);
      return null;
    };
    const rows = (o) => !!o && Array.isArray(o.days) && o.days.every((r) => r && /^\d{4}-\d\d-\d\d$/.test(r.d)),
      all = read('stats.json', rows) || read('stats-before.json', rows),
      d = dayOf(this.now());
    const t = read(
      'stats-day.json',
      (o) =>
        !!o &&
        /^\d{4}-\d\d-\d\d$/.test(o.d) &&
        !!o.D &&
        typeof o.D === 'object' &&
        Object.values(o.P || {}).every(Array.isArray) &&
        (o.G || []).every(Array.isArray) &&
        Array.isArray(o.b || []),
    );
    this.from = (all && all.from) || this.now();
    this.days = (all && all.days) || [];
    this.gone = (all && all.gone) || {};
    const early = all ? null : this.past();
    if (!all) this.write();
    // on its first day the count begins in the middle: whoever came or played since midnight is taken from the memory of the world as well
    this.open((t && t.d) || d);
    if (early && !t) {
      Object.assign(this.T.D, { born: early.born.length, steps: early.steps });
      this.T.b = early.born;
      for (const id of early.act) this.T.P.set(id, Object.assign(this.blank(), { v: 1 }));
    }
    if (t) {
      for (const [id, e] of Object.entries(t.P || {}))
        this.T.P.set(
          id,
          Object.assign(this.blank(), { g: e[0], c: e[1], v: e[2], w: e[3] || 0, in: e[4] || 0, q: e[5] || 0 }),
        );
      for (const [k, e] of Object.entries(t.A || {})) this.T.A.set(k, { p: k.split('/')[0], k: e[0], q: e[1] });
      this.T.lost = t.G || [];
      this.T.site = t.site || 0;
      this.T.b = t.b || [];
      this.T.f = new Map(Object.entries(t.F || {}));
      this.T.D = Object.assign(this.T.D, t.D);
    }
    if (this.T.d !== d) this.roll(d);
  }
  open(d) {
    this.salt = crypto.randomBytes(16).toString('hex');
    this.tags = new WeakMap();
    this.T = {
      d,
      n: no(d),
      P: new Map(),
      A: new Map(),
      G: new Map(),
      H: new Map(),
      lost: [],
      site: 0,
      b: [],
      f: new Map(),
      D: { d, born: 0, steps: {}, doors: {}, ai: {}, from: {} },
    };
  }
  safe(n, s) {
    fs.writeFileSync(this.file(n + '.new'), s);
    fs.renameSync(this.file(n + '.new'), this.file(n));
  }
  write() {
    this.safe('stats.json', JSON.stringify({ v: 1, from: this.from, gone: this.gone, days: this.days.slice(-KEEP) }));
  }
  today() {
    const T = this.T,
      t = this.now(),
      H = new Map(),
      nth = (h) => {
        if (!H.has(h)) H.set(h, H.size);
        return H.get(h);
      };
    for (const e of T.lost) nth('l' + e[4]);
    return JSON.stringify({
      d: T.d,
      D: T.D,
      b: T.b,
      F: Object.fromEntries(T.f),
      site: T.site + [...T.G.values()].filter((e) => !e.n && !e.w).length,
      P: Object.fromEntries(
        [...T.P].map(([id, e]) => [id, [Math.round(e.g), Math.round(e.c), e.v, Math.round(e.w), e.in, e.q]]),
      ),
      A: Object.fromEntries([...T.A].map(([k, e]) => [k, [e.k, e.q]])),
      G: [
        ...T.lost.map((e) => [e[0], e[1], e[2], 0, nth('l' + e[4]), e[5] || 0, e[6] || 0, e[7] || 0]),
        ...[...T.G.values()]
          .filter((e) => e.n || e.w)
          .map((e) => [
            Math.round(e.s),
            e.n,
            e.conv,
            t - e.at < 3e4 ? 1 : 0,
            nth(e.h),
            e.from || 0,
            Math.round(e.w),
            e.took || 0,
          ]),
      ],
    });
  }
  keep() {
    try {
      this.safe('stats-day.json', this.today());
    } catch (e) {
      console.log('stats', e.message);
    }
  }

  // ---------- who is here ----------
  home(ip) {
    return crypto
      .createHash('sha256')
      .update(this.salt + net(ip))
      .digest('hex')
      .slice(0, 16);
  }
  tag(p, ip, ua) {
    const c = p && this.tags.get(p);
    if (c && c.ip === ip && c.ua === ua) return c.t;
    const t = crypto
      .createHash('sha256')
      .update(this.salt + net(ip) + '|' + ua)
      .digest('hex')
      .slice(0, 16);
    if (p) this.tags.set(p, { ip, ua, t });
    return t;
  }
  // after a new start of the server the guests who were here a moment ago are still the same people. null: this home, or the whole day, is full
  // site: they are on a page of the site, so one who was there a moment ago is taken first
  guest(tag, ip, site) {
    let e = this.T.G.get(tag);
    if (!e) {
      const H = this.T.H,
        h = this.home(ip),
        in1 = H.get(h) || 0;
      if (in1 >= HOME || this.T.G.size + this.T.lost.length >= ALL) {
        this.T.D.full = 1;
        return null;
      }
      H.set(h, in1 + 1);
      const near = this.now() - this.born0 < 12e4 ? this.T.lost.filter((x) => x[3]) : [],
        i = this.T.lost.indexOf(near.find((x) => !x[1] === !!site) || near[0]),
        l = i >= 0 ? this.T.lost.splice(i, 1)[0] : null;
      e = l
        ? {
            s: l[0],
            n: l[1],
            conv: l[2],
            from: l[5] || 0,
            w: l[6] || 0,
            took: l[7] || 0,
            at: this.now(),
            was: new Set(),
          }
        : { s: 0, n: 0, conv: 0, w: 0, at: 0, was: new Set() };
      e.h = l ? 'l' + l[4] : h;
      this.T.G.set(tag, e);
    }
    return e;
  }
  // a page of the world asks what moves (server.js, live): that is all it takes to know that somebody looks at it
  page(p, ip, ua, h) {
    if (!p || p.npc || !this.human(ua, h)) return;
    if (!p.guest && this.skip(p) && !this.owner(p)) return;
    const t = this.tag(p, ip, ua),
      k = p.guest ? 'g' + t : p.id,
      g = p.guest ? this.guest(t, ip) : null;
    if (p.guest && !g) return;
    let e = this.hot.get(k);
    if (!e) this.hot.set(k, (e = { t, guest: !!p.guest, ids: new Map(), chat: 0 }));
    e.ids.set(p.id, (e.ids.get(p.id) || 0) + 1);
    e.t = t;
    if (g) {
      if (!g.n) g.n = 1;
      g.at = this.now();
    }
  }
  // an AI of a player asks for something. a: its access, kind: what it says of itself (stats/ais.js)
  chat(p, a, kind) {
    if (!p || p.guest || (this.skip(p) && !this.owner(p))) return;
    const t = this.now(),
      e = this.one(p),
      d = t - e.ct;
    if (d < GAP) e.c += d / SEC;
    else if (t - e.at > GAP) e.v++;
    e.ct = t;
    e.q++;
    this.works(p, a, kind);
    if (!this.hot.has(p.id)) this.hot.set(p.id, { t: '', guest: false, ids: new Map(), chat: 1 });
  }
  blank() {
    return { g: 0, c: 0, v: 0, w: 0, in: 0, q: 0, at: 0, ct: 0 };
  }
  // the day of a player. g, c, w: seconds in the game, of their AI, on the site; v: visits to the game, none for somebody who was only on the site
  row(p) {
    if (!this.T.P.has(p.id)) this.T.P.set(p.id, this.blank());
    return this.T.P.get(p.id);
  }
  // the same for one who plays: that makes it the last day on which they were here
  one(p) {
    if (p.last !== this.T.n) {
      p.last = this.T.n;
      this.mark(p);
    }
    return this.row(p);
  }
  // a page of the site or of the world was opened. known: somebody who has a world here already, they are no newcomer
  came(ip, ua, h, known, b) {
    if (known || !this.human(ua, h)) return;
    const g = this.guest(this.tag(null, ip, ua), ip, true);
    if (!g) return;
    g.site = 1;
    if (g.from) return;
    g.from = 1;
    inc(this.T.D.from, come(b && b.ref, b && b.utm));
    // which link of ours brought them (client/share.js): one of these words, and nothing of who sent it
    if (b && LINKS.includes(b.s)) inc((this.T.D.links = this.T.D.links || {}), b.s);
  }
  // an AI has brought a new player, and through which door. test: it says itself that it only tries the game
  born(p, door, label, test) {
    if (!p || p.guest || p.npc || p.cnt) return;
    p.cnt = 1;
    if (test) p.tst = 1;
    p.st = [0, 0, 0];
    this.mark(p);
    if (this.skip(p)) return;
    const D = this.T.D,
      way = DOORS.includes(door) ? door : 'api',
      kind = this.ai(label);
    D.born++;
    this.T.b.push([p.id, way, kind]);
    inc(D.doors, way);
    inc(D.ai, kind);
  }
  ai(label) {
    return AIS.find((a) => String(label || '').includes(a)) || (KINDS.includes(label) ? label : 'other');
  }
  // the world forgets a player who never built anything: they were here all the same
  out(id) {
    const p = this.W().players.get(id);
    if (!p || p.guest || this.skip(p) || !p.last) return;
    const g = this.gone[p.last] || (this.gone[p.last] = [0, 0]);
    g[0]++;
    if (p.last > no(dayOf(p.since))) g[1]++;
  }

  // ---------- every ten seconds ----------
  beat() {
    const t = this.now(),
      t0 = process.hrtime.bigint(),
      sec = Math.min(15, Math.max(0, (t - this.beaten) / SEC)),
      W = this.W(),
      T = this.T;
    this.beaten = t;
    const air = new Set();
    for (const P of this.pilots()) if (P.at && P.armed) air.add(P.pid);
    for (const [k, h] of this.hot) {
      const seen = [...h.ids].filter((e) => e[1] >= SEEN).map((e) => e[0]);
      if (h.guest) {
        const g = T.G.get(h.t);
        if (g && seen.length) {
          const k = Math.max(1, seen.filter((id) => g.was.has(id)).length);
          /* a page that was opened anew is no second person: two are two when both look twice in a row */ g.s +=
            this.free(g, sec, t) * (k + Math.max(0, k - (g.k || k)));
          /* and then their first ten seconds are theirs as well */ g.k = k;
          g.n = Math.max(g.n, g.conv + k);
          g.was = new Set(seen);
        }
        for (const id of h.ids.keys()) if (air.has(id)) this.reach(W.players.get(id), BIT.first_flight);
      } else {
        const p = W.players.get(k);
        if (!p) continue;
        if (seen.length) {
          const e = this.one(p);
          if (!e.g) this.grown(p, e, h.t);
          if (t - Math.max(e.at, e.ct) > GAP) e.v++;
          e.at = t;
          e.g += this.free(e, sec, t);
        }
        this.look(p, air.has(k), seen.length || h.chat);
      }
    }
    this.hot.clear();
    const d = dayOf(t);
    if (d !== T.d) this.roll(d);
    else if (t - (this.kept || 0) > 6e4) {
      this.kept = t;
      this.keep();
    }
    this.cost = Number(process.hrtime.bigint() - t0) / 1e6;
  }

  // ---------- the first steps ----------
  look(p, flies, plays) {
    if (p.guest || this.skip(p)) return;
    const f = p.first || {},
      w = this.ways(p.id);
    if (!p.st) this.old(p);
    let b = 0;
    if (w.chats) b |= BIT.ai_connected;
    if (f.first) b |= BIT.first_build;
    if (flies) b |= BIT.first_flight;
    if (f.solve) b |= BIT.first_answer;
    if (p.gifted) b |= BIT.field_gift;
    if (this.helps(p)) b |= BIT.problem_help;
    if (w.kept) b |= BIT.world_saved;
    if (p.github) b |= BIT.github_linked;
    if (f.given) b |= BIT.pull_request;
    if (plays && !(p.st[0] & BIT.came_back) && dayOf(p.since) < this.T.d) b |= BIT.came_back;
    this.reach(p, b);
  }
  reach(p, b) {
    if (!p) return;
    const st = p.st || (p.st = [0, 0, 0]),
      fresh = b & ~st[0];
    if (!fresh) return;
    st[0] |= fresh;
    st[2] = this.T.n;
    if (p.guest) return;
    this.T.f.set(p.id, (this.T.f.get(p.id) || 0) | fresh);
    STEPS.forEach((s) => {
      if (fresh & BIT[s]) inc(this.T.D.steps, s);
    });
    this.mark(p);
  }
  // whoever played before this was counted has made their first steps long ago: nothing of it is news
  old(p) {
    p.st = [0, 0, 0];
    if (p.since >= this.from) return;
    const f = p.first || {},
      w = this.ways(p.id),
      b =
        (w.chats ? BIT.ai_connected : 0) |
        (f.first ? BIT.first_build : 0) |
        (f.solve ? BIT.first_answer : 0) |
        (p.gifted ? BIT.field_gift : 0) |
        (this.helps(p) ? BIT.problem_help : 0) |
        (w.kept ? BIT.world_saved : 0) |
        (p.github ? BIT.github_linked : 0) |
        (f.given ? BIT.pull_request : 0) |
        ((p.days || []).some((d) => d > dayOf(p.since)) ? BIT.came_back : 0);
    p.st = [b, b, 0];
    this.mark(p);
  }
  helps(p) {
    return !!(this.helped && this.helped(p.id));
  }
  // how many steps wait to be told, for the page of the player; what waited longer than a day is no news any more
  due(p) {
    const st = p && p.st;
    if (!st || st[0] === st[1]) return 0;
    if (st[2] < this.T.n - 1) {
      st[1] = st[0];
      if (!p.guest) this.mark(p);
      return 0;
    }
    return STEPS.filter((s) => st[0] & ~st[1] & BIT[s]).length;
  }
  tell(p) {
    if (!this.due(p)) return { steps: [] };
    const st = p.st,
      l = STEPS.filter((s) => st[0] & ~st[1] & BIT[s]),
      c = l.includes('ai_connected')
        ? this.hands(p.id).find((a) => (a.kind === 'chat' || a.kind === 'old') && a.label)
        : null;
    st[1] = st[0];
    if (!p.guest) this.mark(p);
    return { steps: l, ai: l.includes('ai_connected') ? this.ai(c && c.label) : undefined };
  }

  // ---------- a day ends ----------
  // the sums of the day as it stands: page and chat are seconds, hp and hg how long the days of players and of guests were
  sum() {
    const T = this.T,
      W = this.W(),
      D = JSON.parse(JSON.stringify(T.D));
    Object.assign(D, {
      act: 0,
      ret: 0,
      page: 0,
      chat: 0,
      visits: 0,
      hp: [],
      hg: [],
      came: T.site,
      look: 0,
      guests: 0,
      stay: 0,
      gsec: 0,
    });
    const homes = new Set();
    for (const [id, e] of T.P) {
      const p = W.players.get(id);
      if ((p && this.skip(p)) || !e.v) continue;
      D.act++;
      if (p && dayOf(p.since) < T.d) D.ret++;
      D.page += e.g;
      D.chat += e.c;
      D.visits += e.v;
      if (e.g) tally(D.hp, e.g);
    }
    const guests = [
      ...T.lost.map((e) => ({ s: e[0], n: e[1], conv: e[2], h: 'l' + e[4], w: e[6] || 0 })),
      ...T.G.values(),
    ];
    for (const { s, n, conv, h } of guests) {
      const left = n - conv;
      if (left > 0) homes.add(h);
      D.came += Math.max(1, n);
      D.look += n;
      if (left > 0) {
        D.guests += left;
        D.gsec += s;
        tally(D.hg, s / left, left);
        if (s / left >= 60) D.stay += left;
      }
    }
    D.gh = homes.size;
    // a player who turns out to be one for tests is taken out of the day again. A plain number: written before the way and the kind stood beside it
    for (const [id, way, kind] of T.b.filter(Array.isArray)) {
      const p = W.players.get(id);
      if (!p || !this.skip(p)) continue;
      D.born--;
      inc(D.doors, way, -1);
      inc(D.ai, kind, -1);
    }
    // and what such a player did for the first time today was done by nobody
    for (const [id, b] of T.f) {
      const p = W.players.get(id);
      if (p && this.skip(p)) for (const s of STEPS) if (b & BIT[s]) inc(D.steps, s, -1);
    }
    const born = T.b.map((e) => W.players.get(Array.isArray(e) ? e[0] : e)).filter((p) => p && !this.skip(p)),
      housed = born.filter((p) => p.paged || p.clicked || (p.home || []).length || (p.crowd || []).length);
    D.bh = new Set(housed.map((p) => (this.fame.roof ? this.fame.roof(p) : p.id))).size;
    D.bq = born.length - housed.length;
    this.folk(D, guests);
    this.agents(D);
    for (const k of ['page', 'chat', 'gsec']) D[k] = Math.round(D[k]);
    return Object.assign(D, this.span());
  }
  // different players of the last 7 and 30 days, today with them, and those of them who came back on another day than their first
  span() {
    const n = this.T.n,
      r = { a7: 0, a30: 0, r7: 0, r30: 0 },
      add = (last, k, back) => {
        if (last > n - 7) {
          r.a7 += k;
          r.r7 += back;
        }
        if (last > n - 30) {
          r.a30 += k;
          r.r30 += back;
        }
      };
    for (const p of this.W().players.values())
      if (p.last && p.last > n - 30 && !p.guest && !this.skip(p)) add(p.last, 1, p.last > no(dayOf(p.since)) ? 1 : 0);
    for (const [d, g] of Object.entries(this.gone)) if (Number(d) <= n) add(Number(d), g[0], g[1]);
    return r;
  }
  roll(d) {
    const D = this.sum();
    this.days.push(D);
    while (this.days.length > KEEP) this.days.shift();
    const n = no(d);
    for (const k of Object.keys(this.gone)) if (Number(k) < n - 40) delete this.gone[k];
    this.open(d);
    try {
      fs.copyFileSync(this.file('stats.json'), this.file('stats-before.json'));
    } catch (e) {
      void e;
    }
    this.write();
    this.keep();
  }
  // the days before this was counted, from what the world remembers of its players: who came and when, on which days they played, when they built for the first time. Guests and minutes were not kept then
  past() {
    const l = [...this.W().players.values()].filter((p) => !p.guest && !this.skip(p)),
      n1 = no(dayOf(this.now())),
      rows = new Map(),
      at = (n) => {
        if (!rows.has(n)) rows.set(n, { d: day(n), est: 1, born: 0, act: 0, ret: 0, steps: {} });
        return rows.get(n);
      },
      T = [],
      early = { born: [], act: [], steps: {} };
    for (const p of l) {
      const b = no(dayOf(p.since)),
        D = [...new Set([b, ...(p.days || []).map(no)])].filter((n) => n >= b && n <= n1);
      p.last = Math.max(...D);
      this.mark(p);
      T.push([b, D]);
      if (D.includes(n1)) early.act.push(p.id);
      if (b === n1) {
        p.cnt = 1;
        early.born.push(p.id);
        inc(early.steps, 'ai_connected');
      }
      if (b < n1) at(b).born++;
      for (const n of D)
        if (n < n1) {
          at(n).act++;
          if (n > b) at(n).ret++;
        }
      const f = p.first || {};
      for (const [k, t] of [
        ['first_build', f.first],
        ['first_answer', f.solve],
        ['pull_request', f.given],
        ['field_gift', p.gifted],
      ])
        if (t) inc(no(dayOf(t)) < n1 ? at(Math.max(b, no(dayOf(t)))).steps : early.steps, k);
    }
    if (!rows.size) return early;
    for (let n = Math.min(...rows.keys()); n < n1; n++) {
      const r = at(n);
      r.steps.ai_connected = r.born;
      for (const [k, m] of [
        ['7', 7],
        ['30', 30],
      ]) {
        const x = T.map(([b, D]) => [b, D.filter((d) => d <= n && d > n - m)]).filter((e) => e[1].length);
        r['a' + k] = x.length;
        r['r' + k] = x.filter(([b, D]) => D.some((d) => d > b)).length;
      }
    }
    this.days = [...rows.entries()]
      .sort((a, b) => a[0] - b[0])
      .map((e) => e[1])
      .slice(-KEEP);
    return early;
  }
}
Object.assign(Stats.prototype, require('./stats/site.js'), require('./stats/ais.js'));
module.exports = { Stats, STEPS, EDGES, AIS, FROM: FROM.map((f) => f[0]), middle, dayOf, come, net };
