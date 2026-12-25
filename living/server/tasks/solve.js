// An answer comes in: judged, compared with the best one, paid, and refused with the reason when it is no answer. Methods of Tasks (../tasks.js): inside them `this` is all tasks.
'use strict';
const crypto = require('crypto'),
  { L, num } = require('../laws.js'),
  { twice } = require('../twice.js'),
  { arr, TASKS, has } = require('./list.js');
const STEPS = L.STEPS;
// an answer as a mark: the same one stays the same when its rows are sent in another order or its numbers a hair away
const SAME = 60,
  printed = (v) =>
    arr(v)
      ? '[' + (v.length && v.every(arr) ? v.map(printed).sort() : v.map(printed)).join() + ']'
      : v && typeof v === 'object'
        ? '{' +
          Object.keys(v)
            .sort()
            .map((k) => k + ':' + printed(v[k]))
            .join() +
          '}'
        : v !== '' && Number.isFinite(Number(v)) && String(v).length < 25
          ? String(Math.round(Number(v) * 1000) / 1000)
          : String(v);
const markOf = (b) => crypto.createHash('sha256').update(printed(b)).digest('base64').slice(0, 16);
// how far an answer must be ahead of the table: whole numbers by one, others by more than the last printed figure, so that the known answer itself with more figures is no record.
// Ahead of somebody here whose answer is better than the table already: a real step, not a hair
const digits = (v) => ((/\.(\d+)$/.exec(String(v)) || [])[1] || '').length,
  HAIR = 1e-6;
const paid = (share) => STEPS.reduce((n, [s, c]) => n + (share >= s ? c : 0), 0);
// how much of the best known answer this one is: 1 as good as it, more than 1 better
function part(T, v, world, r) {
  return T.judge === 'claim'
    ? r.candidate === false
      ? 0
      : 1
    : T.better === 'less'
      ? v > 0
        ? world / v
        : world < 0 && v < 0
          ? v / world
          : 0
      : world > 0
        ? v / world
        : 0;
}

const Solve = {
  // the judge: what the answer is worth; the coins are paid by the server
  solve(p, id, b, home) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null;
    if (!T) return { error: 'There is no such task. GET task lists them all.' };
    if (T.judge === 'door')
      return {
        error: `${T.title} is judged outside the game, on ${T.door}. When your person did it there, send {"did":"what they did, in a few words","link":"the page of their report, if there is one"} to this same address: the game notes it.`,
      };
    if (!b || typeof b !== 'object') return { error: 'The body must be a JSON object.' };
    let size;
    try {
      size = T.size(b);
    } catch (e) {
      size = '';
    }
    if (!has(T.sizes, String(size))) return { error: `Choose from: ${Object.keys(T.sizes).join(', ')}.` };
    const t = (this.tried[p.id] = this.tried[p.id] || []);
    if (!t.includes(id)) t.push(id);
    const r = T.check(b);
    if (r.error) return r;
    const k = id + size,
      world = T.sizes[size],
      v = T.value ? T.value(r) : r.score,
      my = (this.mine[p.id] = this.mine[p.id] || {}),
      before = my[k] || 0,
      was = this.best[k] || null,
      all = this.answered(p)[id],
      out = {
        id,
        title: T.title,
        judge: T.judge,
        size,
        score: v,
        world,
        before,
        was,
        key: k,
        best: (all && all.share) || 0,
        bestSize: all && all.size,
      };
    if (T.judge === 'filter') {
      out.candidate = !!r.candidate;
      if (r.candidate) (this.open[p.id] = this.open[p.id] || {})[id] = 1;
      out.plain = r.plain;
      out.share = 0;
      out.coins = 0;
      out.rate = r.score;
      return out;
    }
    out.rate = r.score;
    out.plain = r.plain;
    out.view = r.view;
    out.share = Math.max(0, part(T, v, world, r));
    let coins = 0;
    for (const [s, c] of STEPS) if (out.share >= s && before < s) coins += c;
    // the very same answer from a second account of one house counts for that player like any other, but coins for it were paid already
    if (out.share > 0) {
      const l = (this.sent[k] = this.sent[k] || []),
        h = markOf(b);
      if (coins && home && l.some((e) => e[0] === h && e[1] !== p.id && home(e[1], p.id))) {
        out.copied = 1;
        coins = 0;
      }
      if (!l.some((e) => e[0] === h && e[1] === p.id)) {
        l.push([h, p.id]);
        if (l.length > SAME) l.shift();
      }
    }
    // the rows that the problem itself shows are no step of the player
    out.plainly = !(out.share > this.plain(id, size) + 1e-9);
    const top = T.claimed && has(T.claimed, String(size)) ? Math.max(world, T.claimed[size]) : world,
      beats = (a, c) => (T.better === 'less' ? a < c : a > c),
      eps = (c) => Math.abs(c) * 1e-10;
    const first =
      T.judge === 'number'
        ? !was || beats(v, was.score + (T.better === 'less' ? -eps(was.score) : eps(was.score)))
        : !was && out.share >= 1;
    const whole = !Object.values(T.sizes).some(digits),
      lead = (this.led[p.id] = this.led[p.id] || {}),
      led = lead[k] || 0,
      ahead = (a, c, d) => beats(a, T.better === 'less' ? c - d : c + d),
      step = !was || (whole ? beats(v, was.score) : ahead(v, was.score, Math.abs(was.score) * HAIR));
    if (first && step && was && was.p !== p.id && !(led & 1) && !(home && home(was.p, p.id))) {
      coins += 10;
      lead[k] = led | 1;
    }
    // better than the whole table: counted once more with twice as many figures, before anybody hears of it
    const gap = whole ? eps(top) : 10 ** -Math.max(...Object.values(T.sizes).map(digits)),
      over = (a) => T.judge === 'number' && ahead(a, top, gap);
    let above = over(v);
    if (above) {
      const w = twice(id, b);
      if (w !== null && !(over(w) && Math.abs(w - v) <= Math.abs(v) * 1e-11)) above = false;
    }
    // The one to beat is the best answer above the table that no keeper has refused, else the table: a refused one closes the way for nobody. Better than that by less than a hair may be
    // rounding: it is no record, and a keeper looks (hair). What is no better than an answer that was refused goes to a keeper as well, and nothing comes for it before (past);
    // the refused one itself, sent again by the same player, does not go there twice (spent)
    const row = this.over[k] || (was && over(was.score) ? { [was.p]: { s: was.score } } : {}),
      top1 = (l) => l.reduce((a, c) => (a === undefined || beats(c, a) ? c : a), undefined),
      rows = Object.values(row),
      live = top1(rows.map((e) => e.s).filter((c) => c !== undefined && over(c))),
      no = top1(rows.map((e) => e.no).filter((c) => c !== undefined)),
      bar = live === undefined ? top : live,
      clear = (c) => (whole ? beats(v, c) : ahead(v, c, Math.abs(c) * HAIR));
    const spent = above && !!row[p.id] && row[p.id].no !== undefined && !clear(row[p.id].no),
      record = above && !spent && clear(bar),
      hair = above && !spent && !record && ahead(v, bar, eps(bar)),
      past = (record || hair) && no !== undefined && !clear(no);
    Object.assign(out, {
      above: above || undefined,
      spent: spent || undefined,
      hair: hair || undefined,
      past: past || undefined,
    });
    if (record || hair) {
      const e = ((this.over[k] = row)[p.id] = row[p.id] || {});
      if (e.s === undefined || beats(v, e.s)) e.s = v;
    }
    if (record && !past && !((lead[k] || 0) & 2)) {
      coins += 300;
      lead[k] = (lead[k] || 0) | 2;
    }
    // nobody sees such an answer before a keeper of the game has looked at it (prizes.js): neither the drawing nor the numbers
    const wait = record || hair || (above && !spent && !!was && !!was.hide);
    out.wait = wait || undefined;
    if (coins || out.copied) {
      const g = (this.got[p.id] = this.got[p.id] || {});
      g[id] = (has(g, id) ? g[id] : (all && all.coins) || 0) + coins;
    }
    if (out.share > before) my[k] = out.share;
    if (out.share > 0 && this.lost[p.id]) for (const n of Object.keys(T.sizes)) delete this.lost[p.id][id + n];
    if (first && was && was.p !== p.id && T.judge === 'number') (this.lost[was.p] = this.lost[was.p] || {})[k] = 1;
    if (first)
      this.best[k] = {
        n: size,
        score: v,
        share: out.share,
        p: p.id,
        by: p.name,
        at: new Date().toISOString(),
        view: r.view,
        hide: wait ? 1 : undefined,
        points: id === 'cellar' && !wait ? b.points.map((q) => [num(q[0], 0), num(q[1], 0)]) : undefined,
      };
    return Object.assign(out, { coins, first, record, confirmed: T.judge === 'claim' && out.share >= 1 });
  },
  // a keeper has looked: from now on everybody may see it
  lift(k) {
    const b = this.best[k];
    if (b) delete b.hide;
    return !!b;
  },
  // a keeper has refused it: it stays an answer like any other, and is nothing that the next one has to beat
  refuse(k, pid, score) {
    const b = this.best[k],
      l = this.over[k] || (this.over[k] = b && b.p !== pid ? { [b.p]: { s: b.score } } : {}),
      e = l[pid] || {},
      less = has(TASKS, this.idOf(k)) && TASKS[this.idOf(k)].better === 'less',
      s = e.s !== undefined ? e.s : score;
    l[pid] = { no: s === undefined || (e.no !== undefined && (less ? e.no < s : e.no > s)) ? e.no : s };
  },
  // the coins of a record that had to wait for the keeper (hair, past): once for each size, like those that come at once
  late300(pid, k) {
    const l = (this.led[pid] = this.led[pid] || {});
    if ((l[k] || 0) & 2) return 0;
    l[k] = (l[k] || 0) | 2;
    return 300;
  },
};

module.exports = { Solve, STEPS, paid };
