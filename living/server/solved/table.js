// Who is good at solving: the same deeds that Fame counts for its sides "Thinker" and "Helper", looked at from the problems and not from the player, so that
// they can be counted for a month, for all time and for one field. Never hours, tokens, coins, or how many things somebody made. A deed counts only when
// somebody of ANOTHER house confirmed it. It is stricter than Fame where a table tempts more: in one problem a house has at most PRIZE.steps results that held, each
// step once, none for a step that a helper has added themselves (prizes.js, team); two who confirm each other count half; and all that players say whom
// nobody trusted knows (fame.js) is together worth one step. Thanks count nothing here.
'use strict';
const { L } = require('../laws.js'),
  { WORTH, JOB, YOUNG, WEEK, month } = require('./terms.js');
const STEPS = L.PRIZE.steps;

const Table = {
  // all deeds of one problem of players: [{ p who, k, at, by who confirmed it, n worth, area }]
  deeds(r) {
    const P = this.P(),
      s = P.state(r),
      Z = P.prizes,
      near = (a, b) => this.o.near(a, b),
      out = [];
    if (['hidden', 'gone', 'back'].includes(s.state) || !s.card) return out;
    const houses = [],
      put = (p, k, at, by, n) => p && by.length && out.push({ p, k, at, by, n, area: 'people', ref: s.id }),
      others = (l, ...not) => l.map((c) => c.p).filter((q) => q && !not.some((x) => x && near(x, q))),
      x = this.mine.get(r.id),
      end = s.state === 'solved' && s.results.find((e) => e.n === s.end.res);
    for (const e of s.results.filter((e) => e.mark === 'checked' && e.kind !== 'failed').sort((a, b) => a.at - b.at)) {
      const t = s.steps.find((q) => q.n === e.s);
      if ((s.by && !s.card.found && near(s.by, e.p)) || (Z && Z.side(s, t))) continue;
      let h = houses.find((q) => near(q.p, e.p));
      if (!h) houses.push((h = { p: e.p, s: new Set() }));
      if (h.s.has(e.s) || h.s.size >= STEPS) continue;
      const yes = e.checks.filter((c) => c.same),
        by = others(yes, e.p);
      if (!by.length) continue;
      h.s.add(e.s);
      put(e.p, 'held', Math.min(...yes.map((c) => c.at)), by, WORTH.held);
    }
    for (const e of s.results)
      for (const c of e.checks)
        if (c.right) {
          const l = e.checks.filter((q) => q.p !== c.p && q.same === c.same);
          if (end === e) l.push({ p: s.end.p });
          put(c.p, 'right', c.at, others(l, c.p, e.p), WORTH.right);
        }
    if (end && (!s.by || s.card.found || !near(s.by, end.p)) && (!x || x.grade !== 'no')) {
      put(
        end.p,
        'end',
        s.end.at,
        others([s.end, ...end.checks.filter((c) => c.same)], end.p),
        WORTH.end[x ? x.size : 1],
      );
      for (const e of (x && x.me.who) || []) put(end.p, 'too', e.at, [e.p], WORTH.too);
    }
    if (s.card.found && ['open', 'solved'].includes(s.state) && s.by)
      put(s.by, 'found', Math.max(s.at, ...s.ayes.map((e) => e.at || 0)), others(s.ayes, s.by), WORTH.found);
    return out;
  },
  // what a keeper has confirmed: answers that nobody had, tasks that were taken in; and the parts of long work that another house got too
  kept_() {
    const out = [],
      K = this.o.works();
    for (const x of this.rows())
      if (x.kind === 'record')
        out.push({ p: x.by[0].p, k: 'end', at: x.at, sure: 1, n: WORTH.end[4], area: x.area, ref: x.ref, fresh: 1 });
      else if (x.kind === 'world' && x.by[0].p)
        out.push({
          p: x.by[0].p,
          k: 'end',
          at: x.at,
          sure: 1,
          n: JOB[(K.jobs.get(x.ref) || {}).size || 0],
          area: x.area,
          ref: x.ref,
        });
    for (const ref of K.marks.keys())
      for (const m of K.parts_(ref)) {
        const l = K.voices(m).filter((e) => e.same);
        out.push({
          p: m.p,
          k: 'part',
          at: l[0].at,
          by: l.map((e) => e.p),
          n: WORTH.part,
          area: (K.jobs.get(ref) || {}).field,
          ref,
        });
      }
    return out;
  },
  collect() {
    const P = this.P();
    this.rows();
    for (const id of this.counted ? this.dirty : P.all.keys()) {
      const r = P.all.get(id),
        l = r ? this.deeds(r) : [];
      if (l.length) this.done.set(id, l);
      else this.done.delete(id);
    }
    this.dirty.clear();
    this.counted = true;
    return [...[...this.done.values()].flat(), ...this.kept_()];
  },
  // the table made of the deeds l, the best first. Whoever does not want to stand in it is not in it, also not for the others
  rank(l) {
    const W = this.o.W(),
      F = this.o.fame,
      M = new Map(),
      // who confirmed whom: for two who only do it for each other
      told = new Set();
    for (const d of l) for (const q of d.by || []) told.add(q + '>' + d.p);
    for (const d of l) {
      const p = W.players.get(d.p);
      if (!p || !F.real(p) || p.notable) continue;
      if (!M.has(d.p))
        M.set(d.p, { p, sure: 0, young: 0, n: { end: 0, held: 0, right: 0, found: 0, part: 0, too: 0, fresh: 0 } });
      const e = M.get(d.p);
      let w = d.sure ? 1 : 0;
      // of whom only an AI was here no house is known: it can be the second account of the other one
      const by = (d.by || []).filter((q) => this.o.placed(q) && this.o.placed(d.p));
      for (const q of by) w = Math.max(w, F.weight(W.players.get(q), p) * (told.has(d.p + '>' + q) ? 0.5 : 1));
      if (!w) continue;
      if (d.sure || by.some((q) => F.trusted.has(q))) e.sure += w * d.n;
      else e.young += w * d.n;
      e.n[d.k]++;
      if (d.fresh) e.n.fresh++;
    }
    return [...M.values()]
      .map((e) => ({ ...e, score: Math.round(10 * (e.sure + Math.min(YOUNG, e.young))) / 10 }))
      .filter((e) => e.score > 0)
      .sort((a, b) => b.score - a.score || a.p.since - b.p.since);
  },
  // the tables are made anew at most once a minute, and only when somebody asks
  tables() {
    const now = this.o.now();
    if (this.made && now - this.made.at < 60000) return this.made;
    const l = this.collect(),
      m = month(now),
      mon = this.rank(l.filter((d) => month(d.at) === m)),
      out = { at: now, month: m, mon, all: this.rank(l), area: new Map(), deeds: l };
    out.fresh = mon.filter((e) => month(e.p.since) === m);
    return (this.made = out);
  },
  // one of them: month, all, new, or a field
  table(kind) {
    const t = this.tables();
    if (kind === 'all') return t.all;
    if (kind === 'new') return t.fresh;
    if (!kind || kind === 'month') return t.mon;
    if (!t.area.has(kind)) t.area.set(kind, this.rank(t.deeds.filter((d) => d.area === kind)));
    return t.area.get(kind);
  },
  line_(e, i) {
    return {
      no: i + 1,
      ...this.who({ p: e.p.id }),
      score: e.score,
      did: Object.fromEntries(Object.entries(e.n).filter((x) => x[1])),
    };
  },
  top(kind, n = 10) {
    return this.table(kind)
      .slice(0, n)
      .map((e, i) => this.line_(e, i));
  },
  // where somebody stands this month, who is just above them, and how much brings them past. Nobody hears that they are the last
  place(p) {
    const l = this.table('month'),
      i = l.findIndex((e) => e.p === p),
      up = i < 0 ? l[l.length - 1] : [...l.slice(0, i)].reverse().find((e) => e.score > l[i].score),
      mine = i < 0 ? 0 : l[i].score;
    return {
      off: p.notable ? 1 : undefined,
      no: i < 0 ? undefined : i + 1,
      score: mine,
      above: up && !p.notable ? { ...this.who({ p: up.p.id }), score: up.score } : undefined,
      need: up && !p.notable ? Math.floor(up.score - mine) + 1 : undefined,
    };
  },
  // Somebody has passed a player: told as good news about the other one, at most once a week, and only to those who were here this week
  passed() {
    const now = this.o.now(),
      l = this.table('month'),
      m = month(now),
      at = new Map(l.map((e, i) => [e.p.id, i]));
    let n = 0;
    l.forEach((e, i) => {
      const p = e.p,
        was = p.behind && p.behind.m === m ? p.behind.p : '',
        next = l[i + 1] ? l[i + 1].p.id : '';
      if (was && at.has(was) && at.get(was) < i && l[at.get(was)].score > e.score) {
        const q = this.o.W().players.get(was);
        if (now - (p.passedAt || 0) >= WEEK && now - (p.act || 0) < WEEK && !this.o.near(was, p.id)) {
          p.passedAt = now;
          const d = [...this.tables().deeds].filter((x) => x.p === was).sort((a, b) => b.at - a.at)[0] || {};
          this.o.W().folk.inbox(p, 'passed', { who: q.name, id: d.ref, what: (this.get(d.ref) || {}).title || '' });
          n++;
        }
      }
      if (was !== next || (p.behind || {}).m !== m) {
        p.behind = { m, p: next };
        this.o.mark(p);
      }
    });
    return n;
  },
};

module.exports = { Table };
