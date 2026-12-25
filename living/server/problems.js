// Problems of people: somebody brings a trouble from their life, work or science, others help to solve it, all of them through their own AI.
// Every deed (brought, looked at, taken, sent, checked, solved) is one row of its own in the save, 'r:12:3', and never changes; what a
// problem is right now is read out of its rows each time (state). So a deed that is taken back leaves no trace in the rest, and an older
// server keeps the rows without understanding them. No names in the rows, only the numbers of players: whoever leaves for good becomes
// "a player who left", and their problem stays for the others.
// The text of a player reaches the AI of another one, which can run programs: so it is cleaned and refused here (nasty), and every page
// for a chat says before and after it that it is data (frame). Nothing that players wrote is ever run by the game.
'use strict';
const fs = require('fs'),
  path = require('path'),
  { q, cut, nasty, link, plain } = require('./problems/clean.js'),
  { opened, foundAt, spoken, readCard, readWords, tongue, SHAPE } = require('./problems/card.js'),
  { NOTES, DAY, JUDGE, KIND, FIRST, SIZE, HOLD, STILL, SLEEP } = require('./problems/terms.js'),
  { DATA, day, Page } = require('./problems/page.js'),
  { State } = require('./problems/state.js'),
  { Deeds } = require('./problems/deeds.js');

class Problems {
  // o: db the store, W() the world, act(id of a player, deed) the diary of the player (bin.js), home(a, b) two players who come from one
  // address, hand() the numbers of the keepers, tell(id, letter, deed), changed(r, e) something new stands in a problem, limit, dir where the
  // files lie, base the address of the game, now
  constructor(o) {
    Object.assign(
      this,
      {
        now: Date.now,
        known: () => [],
        limit: () => true,
        act: () => ({ n: 0 }),
        home: () => false,
        judges: (s, looks) => looks,
        mayFind: () => '',
        shut: () => '',
        hint: () => '',
        hand: () => new Set(),
        tell: () => {},
        changed: () => {},
        onChecked: () => {},
        onSolved: () => {},
        onRight: () => {},
        files: () => undefined,
        full: () => '',
        dir: '',
        base: '',
      },
      o,
    );
    this.all = new Map();
    this.of = new Map();
    this.nid = 1;
    this.wants = new Map();
    this.touched = new Map();
    this.keep = {};
    this.kept = '';
  }

  // ---------- the rows ----------
  load() {
    for (const k of this.db.keys('r:')) {
      const v = this.db.get(k),
        [, a, b] = k.split(':');
      if (!v) continue;
      const id = 'r' + Number(a);
      if (b === undefined) {
        this.all.set(id, Object.assign({}, v, { id, ev: [] }));
        this.nid = Math.max(this.nid, Number(a) + 1);
      }
    }
    for (const k of this.db.keys('r:')) {
      const [, a, b] = k.split(':'),
        r = this.all.get('r' + Number(a));
      if (b === undefined || !r) continue;
      const e = this.db.get(k);
      if (e && e.k) r.ev.push(e);
    }
    for (const r of this.all.values()) {
      r.ev.sort((a, b) => a.n - b.n);
      for (const e of r.ev) this.index(r, e);
    }
    const h = this.db.get('problems');
    if (h) {
      this.nid = Math.max(this.nid, h.nid || 1);
      for (const [k, v] of h.wants || []) this.wants.set(k, v);
    }
    this.hands();
  }
  index(r, e) {
    if (e.p) {
      if (!this.of.has(e.p)) this.of.set(e.p, new Set());
      this.of.get(e.p).add(r.id);
    }
  }
  head() {
    this.db.put('problems', 0, () => JSON.stringify({ nid: this.nid, wants: [...this.wants] }));
  }
  save(r, e) {
    const n = Number(r.id.slice(1));
    if (!e)
      this.db.put('r:' + n, n, () => {
        const o = Object.assign({}, r);
        delete o.ev;
        return JSON.stringify(o);
      });
    else this.db.put(`r:${n}:${e.n}`, n, () => (r.ev.includes(e) ? JSON.stringify(e) : null));
  }
  add(r, k, pid, by, o) {
    const e = Object.assign(
      { n: r.ev.reduce((m, x) => Math.max(m, x.n), 0) + 1, k, p: pid, by: by || '', at: this.now() },
      o,
    );
    r.ev.push(e);
    this.save(r, e);
    this.index(r, e);
    if (pid) {
      const a = this.act(pid, { by: e.by, why: 'problem', r: r.id, e: e.n, did: e.did || k, name: this.title(r) });
      e.d = a && a.n;
    }
    this.changed(r, e);
    this.tidings(r, e);
    return e;
  }
  // The moments other parts of the game wait for, each told once and never again, also when it is taken back and done anew:
  //   onChecked(player, problem, step, { result, kind, by })            a result of this player was tried by somebody else and held
  //   onSolved(player, problem, step, { result, by, checked, part })    the problem is solved by a result of this player to that step
  //   onRight(player, problem, step, { result, same, by })              somebody else confirmed what this player found when they tried a result
  // player, by: ids; problem: 'r12'; checked: the ids of all whose results held, part: everybody who took part, [{ p, did }]. A mistake in there stops nothing here
  tidings(r, e) {
    if (!['check', 'solved'].includes(e.k)) return;
    const s = this.state(r),
      tell = (f, ...a) => {
        try {
          this[f](...a);
        } catch (x) {
          console.log('problem', f, r.id, x.message);
        }
      };
    for (const x of s.results)
      if (['checked', 'known'].includes(x.mark)) {
        const y = r.ev.find((a) => a.n === x.n);
        if (y.told) continue;
        y.told = 1;
        this.save(r, y);
        tell('onChecked', x.p, r.id, x.s, { result: x.n, kind: x.kind, by: e.p });
      }
    if (s.state === 'solved' && !r.told) {
      const x = s.results.find((a) => a.n === s.end.res);
      r.told = 1;
      this.save(r);
      tell('onSolved', x.p, r.id, x.s, {
        result: x.n,
        by: e.p,
        checked: [...new Set(s.results.filter((a) => a.mark === 'checked').map((a) => a.p))],
        part: this.part(s),
      });
    }
    // a check is right when another one found the same, or when the problem was solved with a result that held in it
    for (const x of s.results)
      for (const c of x.checks) {
        if (c.right || c.same !== ['checked', 'known'].includes(x.mark) || !x.mark) continue;
        const other = x.checks.find((a) => a.p !== c.p && a.same === c.same && !this.near(a.p, c.p)),
          by = other
            ? other.p
            : c.same && s.state === 'solved' && s.end.res === x.n && !this.near(s.end.p, c.p)
              ? s.end.p
              : '';
        if (!by) continue;
        const y = r.ev.find((a) => a.n === c.n);
        y.right = 1;
        this.save(r, y);
        tell('onRight', c.p, r.id, x.s, { result: x.n, same: c.same, by });
      }
  }
  title(r) {
    const e =
      [...r.ev]
        .reverse()
        .find(
          (x) =>
            !x.off &&
            x.card &&
            x.card.title &&
            (x.k !== 'later' || r.ev.some((y) => y.k === 'opened' && y.of === x.of)),
        ) || r.ev.find((x) => x.card);
    return e ? e.card.title : r.id;
  }
  get(id) {
    return this.all.get(/^\d+$/.test(id) ? 'r' + id : String(id || ''));
  }
  who(pid, at) {
    const p = this.W().players.get(pid);
    return p && !(p.since > at) ? p : null;
  }
  name(pid, at) {
    const p = this.who(pid, at);
    return p ? q(p.name) : 'a player who left';
  }
  near(a, b) {
    return a === b || this.home(a, b);
  }
  // the list that the keepers write by hand: { "r12": { "do": "hide" | "show" | "open" | "back" | "close" | "wipe" | "class" | "pay" | "nopay", "why": "", "at": "2026-12-24" } } (the last three: prizes.js)
  // open: a new card stands with the others at once, and a problem that was solved is open again (reopen)
  hands() {
    const l = [path.join(__dirname, 'problems.json')];
    if (this.dir) l.push(path.join(this.dir, 'problems.json'));
    const seen = l
      .map((f) => {
        try {
          return String(fs.statSync(f).mtimeMs);
        } catch (e) {
          return '';
        }
      })
      .join();
    if (seen === this.kept) return false;
    const first = !this.kept;
    this.kept = seen;
    const was = JSON.stringify(this.keep);
    this.keep = {};
    for (const f of l)
      try {
        Object.assign(this.keep, JSON.parse(fs.readFileSync(f, 'utf8')));
      } catch (e) {
        if (e.code !== 'ENOENT') console.log('problems.json', e.message);
      }
    const old = JSON.parse(was);
    for (const r of this.all.values())
      if (JSON.stringify(old[r.id]) !== JSON.stringify(this.keep[r.id])) {
        if ((this.keep[r.id] || {}).do === 'wipe') this.wipe(r);
        this.reopen(r, first);
        this.changed(r, null);
        this.asks(r);
      }
    return true;
  }
  // a keeper asked for other words: the one who brought it hears why, once
  asks(r) {
    const K = this.keep[r.id] || {},
      s = this.state(r);
    if (K.do !== 'back' || s.state !== 'back' || !s.finder || r.heard === K.at) return;
    r.heard = K.at;
    this.save(r);
    this.tell(s.finder, { what: 'back', id: r.id, title: s.card.title, who: 'a keeper of the game', text: s.why });
  }
  // A keeper opens a solved problem again: that "solved" counts no more, and what was said after it counts from now on like everything else. It stands in a row of its own, so
  // it stays so when the list says something else one day. first: the list is read for the first time, so nobody knows whether an "open" without a mark is older than the solution
  reopen(r, first) {
    const K = this.keep[r.id],
      m = opened(K),
      gone = new Set(r.ev.filter((x) => x.k === 'opened').map((x) => x.of)),
      e = r.ev.filter((x) => x.k === 'solved' && !x.known && !gone.has(x.n)).pop();
    if (!m || !e || e.open === m || (!e.team && first && !(Date.parse(K.at) > e.at))) return;
    if (r.land && !r.land.n) {
      delete r.land;
      this.save(r);
    }
    this.add(r, 'opened', '', '', { of: e.n });
  }
  // Is there land that waits for the word of a keeper, once this problem is solved? From the moment of "solved" until that word nothing changes any more, neither the state nor the shares
  land(r) {
    return !!(r && this.prizes && !r.land && this.prizes.size(r));
  }
  // a result to this step brings no part of the land: a helper has added it, and the problem is worth land
  side(s, x) {
    return !!(this.prizes && this.prizes.size(s) && this.prizes.side(s, x));
  }
  frozen(s) {
    return s.state === 'solved' && this.land(this.get(s.id));
  }
  // what somebody says meanwhile (did: result, check, still, change) is kept as a note for the keeper, with all that it needs to count if the keeper opens the problem again
  later(p, r, s, by, did, o) {
    const l = r.ev.filter((e) => e.k === 'later' && !e.off && e.p === p.id && e.of === s.end.n),
      sum = (e) => JSON.stringify([e.did, e.res, e.same, e.a, e.text, e.how, e.card]),
      twin = l.find((e) => sum(e) === sum(Object.assign({ did }, o)));
    if (twin) return { r, e: twin, s, later: 1 };
    if (l.length >= NOTES && did !== 'still')
      return {
        error: `It is solved, and ${NOTES} notes of theirs lie with the keeper of the game already. The keeper reads them before any land is given; that is enough.`,
      };
    return { r, e: this.add(r, 'later', p.id, by, Object.assign({ did, of: s.end.n }, o)), s: this.state(r), later: 1 };
  }
  // those notes for the keeper, the oldest first; what somebody took back in their diary is one too
  notes(r, n) {
    return r.ev
      .filter((e) => (e.k === 'later' && !e.off && e.of === n) || (e.off && e.held === n))
      .map((e) =>
        e.k === 'later'
          ? {
              p: e.p,
              at: e.at,
              did: e.did,
              res: e.res,
              same: e.same,
              kind: e.kind,
              s: e.s,
              a: e.a,
              text: e.text || e.how || e.why || (e.card ? e.what : '') || '',
            }
          : { p: e.p, at: e.at, did: 'back', was: e.k, res: e.k === 'check' ? e.res : e.n, text: '' },
      );
  }
  // the title and one step in every language that the card has: for the line at the top and the letters of the page. { ru: { title, what } } or undefined
  said(s, n) {
    const o = {};
    for (const [k, t] of Object.entries((s.card || {}).words || {})) {
      const x = n > 0 && t.steps && t.steps[n - 1],
        e = {};
      if (t.title) e.title = t.title;
      if (x && x.what) e.what = x.what;
      if (e.title || e.what) o[k] = e;
    }
    return Object.keys(o).length ? o : undefined;
  }
  wipe(r) {
    const n = Number(r.id.slice(1));
    for (const e of r.ev) this.db.del(`r:${n}:${e.n}`);
    r.ev = [];
    r.wiped = 1;
    this.save(r);
  }
  // the steps somebody has in hand, one of each problem, the one touched last first; held: that one, or the one of this problem
  holds(pid) {
    const l = [];
    for (const id of this.of.get(pid) || []) {
      const s = this.state(this.all.get(id)),
        x = s.steps.find((t) => t.taken && t.taken.p === pid);
      if (x && !['gone', 'hidden', 'closed', 'solved', 'known'].includes(s.state))
        l.push({ s, x, at: Math.max(x.taken.at, this.touched.get(pid + id) || 0) });
    }
    return l.sort((a, b) => b.at - a.at);
  }
  held(pid, id) {
    const l = this.holds(pid);
    return (id ? l.find((h) => h.s.id === id) : l[0]) || null;
  }

  // ---------- lists ----------
  mine(pid) {
    return [...(this.of.get(pid) || [])]
      .map((id) => this.all.get(id))
      .filter((r) => r.ev.some((e) => e.k === 'brought' && !e.off && e.p === pid))
      .map((r) => this.state(r))
      .filter((s) => s.finder === pid && s.state !== 'gone');
  }
  // did this player ever do something for a problem? Then they are not forgotten like somebody who only looked in
  took(pid) {
    return [...(this.of.get(pid) || [])].some((id) => this.all.get(id).ev.some((e) => e.p === pid && !e.off));
  }
  live() {
    return [...this.all.values()]
      .map((r) => this.state(r))
      .filter((s) => ['new', 'open', 'back', 'sleeping', 'solved'].includes(s.state));
  }
  // open ones first, those that wait for a look after them, then what is solved; inside by how few help and how long ago something came
  sorted(pid) {
    const rank = { open: 0, new: 1, back: 2, sleeping: 3, solved: 4 };
    return this.live()
      .filter((s) => s.state !== 'back' || s.finder === pid)
      .sort((a, b) => rank[a.state] - rank[b.state] || a.working.length - b.working.length || b.since - a.since);
  }
  // somebody came through the link of a problem, or pressed "Take it" before their AI was there. who: a player or 'i:' and the hash of an invitation
  want(who, id) {
    const r = this.get(id);
    if (!r || ['gone', 'hidden', 'closed'].includes(this.state(r).state))
      return { error: 'there is no such problem', code: 404 };
    this.wants.delete(who);
    this.wants.set(who, { id: r.id, at: this.now() });
    while (this.wants.size > 5000) this.wants.delete(this.wants.keys().next().value);
    this.head();
    return { ok: true, id: r.id };
  }
  wanted(who) {
    const v = this.wants.get(who);
    if (!v) return null;
    const r = v.at + 7 * DAY > this.now() && this.get(v.id),
      s = r && this.state(r);
    if (!s || ['gone', 'hidden', 'closed'].includes(s.state)) {
      this.wants.delete(who);
      this.head();
      return null;
    }
    return s;
  }
  move(from, to) {
    const v = this.wants.get(from);
    if (!v) return;
    this.wants.delete(from);
    this.wants.set(to, v);
    this.head();
  }
  // chosen on the page within the last half hour: it is what they came for
  fresh(who) {
    const v = this.wants.get(who);
    return !!v && this.now() - v.at < 18e5 && !!this.wanted(who);
  }
  unwant(who) {
    if (this.wants.delete(who)) this.head();
  }
}
for (const o of [State, Deeds, Page]) for (const k of Object.getOwnPropertyNames(o)) Problems.prototype[k] = o[k];
module.exports = {
  Problems,
  foundAt,
  spoken,
  cut,
  nasty,
  link,
  plain,
  readCard,
  readWords,
  tongue,
  JUDGE,
  KIND,
  FIRST,
  SIZE,
  HOLD,
  STILL,
  SLEEP,
  DATA,
  SHAPE,
  day,
};
