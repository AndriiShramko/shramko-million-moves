// Everything that was solved here, in one list: the problems that players brought (problems.js), the open problems of the world that somebody closed
// (jobs.js), and the answers that are better than all known ones, once a keeper has confirmed them (prizes.js). Nothing is stored here: a row is read out of
// what is there already and kept until that changes. Names are looked up when a row is shown, so whoever leaves or takes another name is gone from it at once.
'use strict';
const { cut } = require('../jobs.js'),
  { QUARTERS, SIZE, FLOORS, PAGE } = require('./terms.js'),
  { graded, same } = require('./grade.js');
const HOW = {
  count: 'a program counted it, and one more player got the same',
  asker: 'the one who had the trouble tried it',
  repeat: 'others got the same',
  official: 'the place that decides about it says so',
};
const good = (x) => ['checked', 'known'].includes(x.mark) && !['half', 'failed'].includes(x.kind);

const List = {
  // a problem of players has changed (problems.js, changed)
  touch(id) {
    this.stale.add(id);
    this.old = true;
  },
  // ---------- the rows ----------
  // one floor for every step that is done, by whom: at most so many, the first ones
  person(r) {
    const s = this.P().state(r);
    if (s.state !== 'solved' || !s.end) return null;
    const Z = this.P().prizes,
      n = Z ? Z.size(r) : 0,
      x = s.results.find((e) => e.n === s.end.res) || {},
      floors = s.steps
        .map((e) => [e, s.results.find((y) => y.s === e.n && good(y))])
        .filter((e) => e[1])
        .map(([e, y]) => ({ n: e.n, what: e.what, p: y.p, at: y.at }));
    return {
      ref: s.id,
      kind: 'people',
      area: 'people',
      title: s.card.title,
      words: s.card.words,
      wrong: s.card.wrong,
      helped: s.end.text || x.text || '',
      whose: s.card.who,
      size: n >= 16 ? SIZE.big : n >= 8 ? SIZE.middle : SIZE.small,
      at: s.end.at,
      from: { p: s.by, at: s.at },
      found: s.card.found ? { host: s.card.found.host, url: s.card.found.url } : undefined,
      floors,
      by: this.P()
        .part(s)
        .map((e) => ({ ...e, at: s.end.at, end: e.p === x.p ? 1 : undefined })),
      how: HOW[s.card.by] || HOW.repeat,
      judge: s.card.by,
      tried: (x.checks || []).filter((c) => c.same).map((c) => ({ p: c.p, at: c.at })),
      grade: graded(r, s),
      me: same(r, s, this.o),
      links: [s.end.link, ...(x.links || [])].filter(Boolean).map((l) => l.url || l),
      git: this.P().files(s.id, x.n),
    };
  },
  // an open problem of the world that is closed in the list of tasks
  world(j) {
    const parts = this.o.works().parts_(j.ref);
    return {
      ref: j.ref,
      kind: 'world',
      area: QUARTERS.includes(j.field) ? j.field : 'people',
      title: j.title,
      words: j.said,
      wrong: j.what,
      helped: j.why || '',
      whose: j.who,
      size: [SIZE.small, SIZE.small, SIZE.middle, SIZE.big][j.size || 0],
      at: Date.parse(j.when) || 0,
      floors: [...parts.map((m) => ({ p: m.p, at: m.at })), { p: j.player, name: j.by, at: 0 }],
      by: [{ p: j.player, name: j.by, at: 0, did: ['sent'], end: 1 }],
      how: 'a keeper of the game has read it, and it is written down with its sources',
      tried: [],
      links: (j.source || []).slice(0, 3),
      issue: j.issue || undefined,
    };
  },
  // an answer that nobody in the world had, confirmed by a keeper
  record(p, k, e) {
    const Z = this.P().prizes,
      [id, size] = Z.split(k);
    if (!id) return null;
    const T = this.o.TASKS[id],
      j = this.o.works().jobs.get('task/' + id) || {},
      parts = this.o
        .works()
        .parts_('task/' + id)
        .filter((m) => (e.shared || {})[m.p]);
    return {
      ref: 'task/' + k,
      kind: 'record',
      area: QUARTERS.includes(j.field) ? j.field : 'maths',
      title: `${T.title} (${size})`,
      words: undefined,
      wrong: j.what || T.title,
      helped: 'An answer that is better than all that were known.',
      size: SIZE.fresh,
      at: e.paidat || e.at,
      floors: [...parts.map((m) => ({ p: m.p, at: m.at })), { p: p.id, at: e.at }],
      by: [{ p: p.id, at: e.at, did: ['sent'], end: 1 }, ...parts.map((m) => ({ p: m.p, at: m.at, did: ['worked'] }))],
      how: 'the arithmetic of the game counted it, a keeper counted it again with a second program and looked whether it was published before',
      tried: [],
      links: [].concat(j.source || []).slice(0, 3),
      issue: j.issue || undefined,
    };
  },
  // the newest first. Only what has changed is read anew
  rows() {
    const now = this.o.now(),
      P = this.P();
    if (!this.old && now - this.read < 60000) return this.all;
    for (const id of this.first ? this.stale : P.all.keys()) {
      const r = P.all.get(id),
        x = r && this.person(r);
      if (x) this.mine.set(id, x);
      else this.mine.delete(id);
    }
    this.stale.clear();
    this.first = true;
    const l = [...this.mine.values()];
    for (const j of this.o.works().finished()) if (j.kind !== 'game' && /^job\//.test(j.ref)) l.push(this.world(j));
    for (const p of this.o.W().players.values())
      for (const [k, e] of Object.entries(p.won || {}))
        if (e.c && e.ok === 'pay') {
          const x = this.record(p, k, e);
          if (x) l.push(x);
        }
    this.old = false;
    this.read = now;
    this.all = l.sort((a, b) => b.at - a.at || (a.ref < b.ref ? -1 : 1));
    this.by = new Map(this.all.map((x) => [x.ref, x]));
    return this.all;
  },
  get(ref) {
    this.rows();
    return this.by.get(/^\d+$/.test(ref) ? 'r' + ref : String(ref || '')) || null;
  },
  areas() {
    const n = Object.fromEntries(QUARTERS.map((k) => [k, 0]));
    for (const x of this.rows()) n[x.area]++;
    return n;
  },
  // ---------- as others may see it ----------
  // a person: the name they chose, and the GitHub name when they gave one. Nothing else
  who(e) {
    const p = e.p && (e.at ? this.P().who(e.p, e.at) : this.o.W().players.get(e.p));
    if (!p || p.guest) return e.name ? { name: String(e.name).slice(0, 40) } : null;
    return { id: p.id, name: p.name, github: (p.github || '').split('+').pop() || undefined };
  },
  // a row of the list
  brief(x) {
    const t = {};
    for (const [k, w] of Object.entries(x.words || {})) if (w && w.title) t[k] = w.title;
    return {
      ref: x.ref,
      kind: x.kind,
      area: x.area,
      size: x.size,
      title: x.title,
      titles: Object.keys(t).length ? t : undefined,
      at: new Date(x.at).toISOString().slice(0, 10),
      by: [...new Set(x.floors.map((f) => (this.who(f) || {}).name).filter(Boolean))].slice(0, FLOORS),
      floors: x.floors.length,
      grade: x.grade || undefined,
      too: (x.me && x.me.too) || undefined,
    };
  },
  card(x) {
    const names = (l) =>
      l.map((e) => ({ ...this.who(e), did: e.did, end: e.end, n: e.n, what: e.what })).filter((e) => e.name);
    return {
      ...this.brief(x),
      wrong: cut(x.wrong, 500),
      helped: cut(x.helped, 500),
      whose: x.whose,
      words: x.words,
      from: x.from ? this.who(x.from) || undefined : undefined,
      found: x.found,
      floors: names(x.floors).slice(0, 12),
      who: names(x.by).slice(0, 40),
      judge: x.judge,
      how: x.how,
      tried: names(x.tried).slice(0, 12),
      same: (x.me && x.me.same) || undefined,
      links: x.links.filter((l) => /^https:\/\//.test(l)).slice(0, 5),
      git: x.git,
      issue: x.issue,
      page: `${this.o.base}/world/?solved=${x.ref}`,
    };
  },
  // o: { area, find, from, n }
  open(o = {}) {
    const f = String(o.find || '')
        .toLowerCase()
        .slice(0, 40),
      l = this.rows().filter(
        (x) =>
          (!o.area || x.area === o.area) &&
          (!f ||
            [x.title, ...Object.values(x.words || {}).map((w) => (w && w.title) || '')]
              .join(' ')
              .toLowerCase()
              .includes(f)),
      ),
      from = Math.max(0, Math.floor(Number(o.from) || 0)),
      n = Math.max(1, Math.min(PAGE, Math.floor(Number(o.n) || 20)));
    return {
      all: this.rows().length,
      areas: this.areas(),
      found: l.length,
      list: l.slice(from, from + n).map((x) => this.brief(x)),
      next: from + n < l.length ? from + n : undefined,
    };
  },
};

module.exports = { List };
