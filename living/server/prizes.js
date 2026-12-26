// What a world gets for work on real problems. Known answers bring a few fields, an answer that nobody had brings a whole land, and how much depends on the
// problem, never on how many answers somebody sends. Land from work belongs to the one who did it: it can not be bought, sold, given away or collected with a
// second account.
//
// EASY: the first real step (fields.js, step), good answers to four different problems, results that held on problems of three people, finds that came alive (found-prize.js),
// and small problems (SMALL, below).
// Together with the bought ones never more than PRIZE.plain; what finds no room waits (plain).
// NEW, 8, 16 or 32 fields for an answer better than all known ones (tasks.js, prize: what it is for each size, and why). One field comes at once, the others when a
// keeper of the game has looked: is it right by a second program, and was it published before? The keeper writes that by hand into prizes.json in the data folder:
//   { "p12/labs303": { "do": "pay" | "no", "class": 2, "why": "one friendly sentence", "at": "2026-12-24" } }      class: only when it is another one than tasks.js says
// A size that was paid before is paid once more only with "again": 1 beside the "pay", for a really different way. Without it the finder has the field at once and the name on the board.
// Who waits stands in prizes-waiting.json beside it, the answers themselves in records.jsonl and candidates.jsonl.
// TOGETHER, 8 or 16 fields for all who helped with a problem of a player. Before it is solved a keeper says in problems.json what it is worth, and everybody reads it:
//   { "r12": { "do": "class", "class": "small" | "middle" | "big", "why": "" } }
// SMALL is not shared: its 2 fields go to the one whose result solved it, so whoever solves never has less than whoever found it. They count among those without anything new.
// That brings nothing yet. When it is solved it stands in prizes-waiting.json with all that a keeper needs to see whether the work is real, and only a word written AFTER that counts:
//   { "r12": { "do": "pay", "class": "big", "not": ["p5"], "why": "" } }      not: whom to leave out        { "r12": { "do": "nopay", "why": "one friendly sentence" } }
// The shares are written down at the moment of "solved" (problems.js). From then on until the word of the keeper nothing changes them: what somebody says is a note for the keeper, who pays,
// says no, or opens the problem again: { "r12": { "do": "open", "class": "big", "why": "" } }
//
// ON THE DISK everything stands with the player: p.won = { four, folk, labs303: { c, n, got, wait, ok, early, seen }, r12: { n, got, all } }. n: the fields that are due, got: those that were
// given. An older server keeps it and does nothing with it; a field from work is a gift for it.
'use strict';
const fs = require('fs'),
  path = require('path'),
  { L, text } = require('./laws.js'),
  { spoken } = require('./problems/card.js'),
  { isFind } = require('./found-file.js'),
  { join } = require('./join.js'),
  { PartPrize } = require('./part-prize.js'),
  R = L.PRIZE,
  LAND = [0, R.better, R.years, R.science],
  TEAM = { small: R.small, middle: R.middle, big: R.big };
// what everybody reads about it, the same everywhere: the page of the land, the rules, the card of the own world (w_rule in client/lang)
const SAY =
  'Your world grows from work on real problems. One good answer brings a field as a gift, and coins buy up to three more. Whoever finds what nobody had found gets a whole land.';
const some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  IF = 'if it is better than all known ones';
// what a better answer to this size brings: { c, n, why }, or null when nobody can find a better one, or when it is judged elsewhere
const prizeOf = (T, size) => {
  for (const [c, sizes, why] of (T && T.prize) || []) if (sizes.includes(String(size))) return { c, n: LAND[c], why };
  return null;
};
// all that the sizes of one problem bring, the smallest first
const lands = (T) => [...new Set(((T && T.prize) || []).map((e) => LAND[e[0]]))].sort((a, b) => a - b);
// half a sentence for every offer: "8 fields, if it is better than all known ones"
const half = (T) => {
  const l = lands(T);
  return l.length ? `${l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l[l.length - 1]}` : l[0]} fields, ${IF}` : '';
};
// n fields in whole ones, by what each has done: the biggest rest gets the next one, and nobody is left out as long as there are enough
const portions = (l, n) => {
  const sum = l.reduce((s, e) => s + e[1], 0),
    out = l.map(([p, w], i) => {
      const x = sum ? (n * w) / sum : 0;
      return { p, i, n: Math.floor(x + 1e-9), rest: x - Math.floor(x + 1e-9) };
    });
  let left = n - out.reduce((s, e) => s + e.n, 0);
  for (const e of [...out].sort((a, b) => (a.n ? 1 : 0) - (b.n ? 1 : 0) || b.rest - a.rest || a.i - b.i))
    if (left > 0) {
      e.n++;
      left--;
    }
  return new Map(out.map((e) => [e.p, e.n]));
};

// a small problem is not shared: all of it goes to the one whose result solved it
const solo = (n) => n > 0 && n <= R.small;
const whose = (n) => (solo(n) ? 'for the one whose result solved it' : 'for all who helped, together');
// land that is due and finds no room (plain)
const WAITS =
  'The land for it waits until there is room: without solving something new a world has a few fields and no more. It is not lost';
// a problem of a player that many have solved together. l: [[player, different steps, 1 when their result solved it]]: that one gets half, rounded up, and all when nobody else helped
const shares = (l, n) => {
  const first = l.find((e) => e[2]),
    rest = l.filter((e) => !e[2]),
    half = !first ? 0 : rest.length && !solo(n) ? Math.ceil(n / 2) : n,
    m = portions(rest, n - half);
  return first ? new Map([[first[0], half], ...m]) : m;
};

// has this person ever opened the page of the game themself (fame.js, same)? Of whom only an AI was here no house is known, so nobody can say who lives with whom
const housed = (p) => !!(p && p.paged > 1);

// Is this a field that came without anything new? Bought, a gift, for easy work, for a small problem, or for a record that no keeper has confirmed. f: a field, or what grow() is asked for
const EASY = ['four', 'folk', 'alive'];
const plain = (p, f) => {
  const e = f.work && (p.won || {})[f.work];
  return !f.work || EASY.includes(f.work) || !!(e && (e.small || (e.c && e.ok !== 'pay')));
};
const found = (s) => !!(s && s.card && s.card.found);

class Prizes {
  // o: { W(), TASKS, tasks(), finds(), P() the problems of people, near(a, b) one person or one house, mark(p), told(p, f, quiet) what the chat hears about a field, dir, build(c) puts up a stone }
  constructor(o) {
    Object.assign(this, o);
    this.seen = '';
    this.said = '';
    this.told1 = new Set();
    /* the keys that the log has named */ this.built =
      new Map(); /* the stones in the village: whose, and with which name */
  }
  won(p) {
    return p.won || (p.won = {});
  }
  person(p) {
    return p && !p.guest && !p.npc;
  }
  // ---------- the fields that are due ----------
  give(p) {
    const out = [];
    if (!this.person(p) || !p.won) return out;
    for (const [k, e] of Object.entries(p.won))
      while ((e.got || 0) < (e.n || 0)) {
        const f = this.W().grow(p, { work: k });
        if (!f) break;
        e.got = (e.got || 0) + 1;
        out.push(f);
      }
    if (out.length) this.mark(p);
    return out;
  }
  // the fields as the chat hears it: the first one with its place, the others by number
  heard(p, l, short) {
    const t = l.length ? this.told(p, l[0], true).replace(/\n+/g, ' ') : '';
    return short && l.length
      ? `It is field ${l[0].no}, empty: GET field.`
      : t
        ? t +
          (l.length > 1
            ? ` And ${some(l.length - 1, 'field')} more: ${l
                .slice(1)
                .map((f) => f.no)
                .join(', ')}. GET field shows them all.`
            : '')
        : '';
  }
  // ---------- the easy ones ----------
  // good answers to four different problems: another size of the same one is the same problem
  four(p) {
    const t = this.tasks(),
      my = t.mine[p.id] || {};
    let n = 0;
    for (const [id, T] of Object.entries(this.TASKS))
      if (Object.keys(T.sizes || {}).some((s) => (my[id + s] || 0) >= R.near && my[id + s] > t.plain(id, s) + 1e-9))
        n++;
    return n;
  }
  // people whose problems this player has helped with: a result of theirs held, and no two of them live in one house, nor in the house of the player
  folk(p) {
    const P = this.P(),
      l = [];
    if (!P) return 0;
    for (const r of P.all.values()) {
      const s = P.state(r);
      if (
        s.by &&
        !this.near(s.by, p.id) &&
        s.results.some((x) => x.p === p.id && x.mark === 'checked') &&
        !l.some((q) => this.near(q, s.by))
      )
        l.push(s.by);
    }
    return l.length;
  }
  easy(p) {
    if (!this.person(p)) return '';
    const w = p.won || {},
      out = [];
    if (!w.four && this.four(p) >= R.known) out.push(['four', `good answers to ${R.known} different problems`]);
    if (!w.folk && this.folk(p) >= R.helped) out.push(['folk', `results that held for ${R.helped} people`]);
    return out
      .map(([k, why]) => {
        this.won(p)[k] = { n: 1, got: 0, at: this.W().now() };
        const l = this.give(p);
        return l.length ? `\n${this.heard(p, l)} It is theirs for ${why}. Tell them with joy.` : '';
      })
      .join('');
  }
  // ---------- better than all known ones ----------
  // r: what tasks.solve gave, for a record or a candidate. What the chat says about the prize, exactly
  saw(p, r) {
    const z = prizeOf(this.TASKS[r.id], r.size),
      W = this.W();
    if (!z || !(r.record || r.hair || r.candidate) || !this.person(p)) return '';
    const k = r.key || r.id + r.size,
      w = this.won(p),
      had = w[k];
    // a house has one of them for each size, unless a keeper has said no to the first one; the field at once comes once for a house, whatever a keeper says
    const kin = [...W.players.values()].filter((q) => q.id !== p.id && q.won && q.won[k] && this.near(q.id, p.id));
    if (!had && kin.some((q) => q.won[k].ok !== 'no'))
      return '\nThe land for this one belongs to somebody of the same house, who was first. Say it kindly; the answer counts all the same.';
    const e = had || (w[k] = { c: z.c, n: 0, got: 0, at: W.now(), seen: this.mark1(p.id + '/' + k) });
    e.wait = 1;
    e.last = W.now();
    e.score = r.score;
    e.hair = r.hair ? 1 : undefined;
    e.due = r.hair || r.past ? 1 : undefined;
    if (had && had.ok === 'pay') {
      this.mark(p);
      this.list();
      return '\nThey have the land for this one already: a still better answer counts and keeps their name on top, and it brings no second land.';
    }
    // one field at once, but only one that no keeper has looked at yet: else ten records that are none would be ten fields
    const open = Object.values(w).some((x) => x !== e && x.early && x.ok !== 'pay'),
      early = r.record && !r.past && !open && !e.early && !kin.some((q) => q.won[k].early);
    if (early) {
      e.early = 1;
      e.n = Math.max(e.n, R.early);
    }
    const l = this.give(p);
    this.mark(p);
    this.list();
    if (r.hair)
      return `\nTELL THEM EXACTLY THIS: it is better by a hair, and a keeper of the game looks whether that is more than rounding. When it is, and it is nowhere published, their world gets ${some(z.n, 'field')} for it. Promise no day. Until then others see how good it is, never the answer itself.`;
    return `\nTELL THEM EXACTLY THIS, with joy: ${r.candidate ? 'it reads like German, and nobody has read this message before.' : 'by the arithmetic of the game it is better than all known answers.'} ${l.length ? 'One field is theirs at once. ' : ''}Now a keeper of the game looks: is it right by a second program, and is it nowhere published? When that holds, their world gets ${some(z.n, 'field')}${l.length ? ' in all' : ''} for it. Promise no day. Until then others see how good it is, never the answer itself.${l.length ? ' ' + this.heard(p, l, true) : ''}`;
  }
  mark1(k) {
    return JSON.stringify((this.kept || {})[k] || null);
  }
  // ---------- the word of the keeper ----------
  read() {
    if (!this.dir) return false;
    const f = path.join(this.dir, 'prizes.json');
    let t = '';
    try {
      t = String(fs.statSync(f).mtimeMs);
    } catch (e) {
      t = 'none';
    }
    if (t === this.seen) return false;
    this.seen = t;
    if (t === 'none') {
      this.kept = {};
      return true;
    }
    try {
      const l = JSON.parse(fs.readFileSync(f, 'utf8'));
      this.kept = l && typeof l === 'object' && !Array.isArray(l) ? l : {};
    } catch (e) {
      console.log('prizes.json', e.message);
      return false;
    }
    return true;
  }
  // everything that the file says and that was not done yet. Safe to do again and again
  // One size, one land: of all that wait for the same problem and size only the best one is paid, however many hold the parts of one search. So every "no" comes first, then the best
  // answer of each size; the others hear kindly that a still better one was found, and keep what they have. A later "pay" for that size needs a better answer than the paid one, and "again": 1 beside it:
  // else one find, sent in slices from the worst to the best, would be paid for every slice
  apply() {
    const l = [],
      done = new Map();
    let n = 0;
    for (const [key, o] of Object.entries(this.kept || {})) {
      const [pid, k] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)],
        p = this.W().players.get(pid),
        e = p && p.won && Object.prototype.hasOwnProperty.call(p.won, k) ? p.won[k] : null,
        s = JSON.stringify(o);
      if (!e || !e.c || e.seen === s || !o || !['pay', 'no'].includes(o.do)) continue;
      const [id, size] = this.split(k);
      if (id) l.push({ key, k, p, e, o, s, id, size, no: o.do === 'no' ? 1 : 0 });
    }
    for (const { key, k, p, e, o, s, id, size } of l.sort(
      (a, b) => b.no - a.no || (a.k === b.k ? this.order(a.id, a.e, b.e) : 0),
    )) {
      const T = this.TASKS[id],
        what = `${T.title} (${size})`,
        why = text(o.why, 200),
        rest = this.rivals(p, k);
      if (o.do === 'pay' && e.ok !== 'pay') {
        const x = rest.find(([, q]) => q.ok !== 'pay' && q.wait && this.order(id, q, e) < 0),
          y = rest.find(
            ([, q]) =>
              q.ok === 'pay' && this.order(id, { score: q.paidfor === undefined ? q.score : q.paidfor, at: 0 }, e) < 0,
          );
        if (y) {
          console.log('PRIZE NOT PAID', key, 'one that is at least as good was paid before:', `${y[0].id}/${k}`);
          e.seen = s;
          n++;
          done.set(k, [id, size]);
          this.beaten(p, k, e, what, id);
          continue;
        }
        if (x) {
          console.log('PRIZE NOT PAID', key, 'a better one waits, it needs a word first:', `${x[0].id}/${k}`);
          continue;
        }
        const z = o.again ? null : rest.find(([, q]) => q.ok === 'pay');
        if (z) {
          console.log(
            'PRIZE NOT PAID',
            key,
            `this size was paid before, to ${z[0].id}${z[1].paidat ? ` on ${new Date(z[1].paidat).toISOString().slice(0, 10)}` : ''}. A really different way? Then write "again": 1 beside the "pay"`,
          );
          e.seen = s;
          n++;
          done.set(k, [id, size]);
          this.once(p, k, e, what, id, why);
          continue;
        }
      }
      e.seen = s;
      delete e.wait;
      n++;
      done.set(k, [id, size]);
      if (o.do === 'pay') {
        const c = [1, 2, 3].includes(o.class) ? o.class : e.c,
          was = e.ok === 'pay' ? e.n : -1;
        e.ok = 'pay';
        e.c = Math.max(e.c && e.paid ? e.c : 0, c);
        e.paid = 1;
        e.paidfor = e.score;
        e.paidat = this.W().now();
        e.n = Math.max(e.n, this.parted(p, k, e, o, LAND[e.c], what)); /* part-prize.js */
        e.why = why;
        const l = this.give(p),
          coins = e.due ? this.tasks().late300(p.id, k) : 0;
        delete e.due;
        p.coins += coins;
        if (coins && this.keep) this.keep();
        if (l.length || was < 0)
          this.W().folk.inbox(p, 'prize', {
            what,
            task: id,
            n: l.length,
            all: e.n,
            nos: l.map((f) => f.no),
            coins: coins || undefined,
            why,
          });
        if (e.c === 3 && this.build) this.stone(p, k, e, what);
        for (const [q, x] of rest)
          if (x.wait && x.ok !== 'pay' && this.order(id, e, x) < 0) this.beaten(q, k, x, what, id);
      } else {
        if (e.ok !== 'pay') {
          e.ok = 'no';
          if (this.tasks().refuse) this.tasks().refuse(k, p.id, e.score);
          if (this.keep) this.keep();
        }
        e.why = why;
        this.W().folk.inbox(p, 'prizeno', { what, task: id, why });
      }
      this.mark(p);
    }
    for (const [k, [id, size]] of done) {
      const b = this.tasks().best[k],
        by = b && this.W().players.get(b.p);
      if (b && !(by && by.won && by.won[k] && by.won[k].wait)) this.tasks().lift(k);
      if (this.finds())
        for (const q of this.W().players.values())
          if (!(q.won && q.won[k] && q.won[k].wait)) this.finds().free(q, id, size);
    }
    if (n) this.list();
    return n;
  }
  // which of two answers to one size comes first: the better one, of two that are equally good the one that was here before
  order(id, a, b) {
    const less = this.TASKS[id].better === 'less',
      d = less ? a.score - b.score : b.score - a.score;
    return d || (a.last || a.at || 0) - (b.last || b.at || 0);
  }
  // the others who have, or had, an answer to this size that is better than all known ones
  rivals(p, k) {
    return [...this.W().players.values()]
      .filter((q) => q !== p && q.won && Object.hasOwn(q.won, k) && q.won[k].c)
      .map((q) => [q, q.won[k]]);
  }
  // somebody else found a still better one, and the land went there. The field that came at once stays
  beaten(p, k, e, what, id) {
    if (e.ok === 'late' && !e.wait) return;
    delete e.wait;
    e.ok = 'late';
    this.W().folk.inbox(p, 'prizelate', { what, task: id, has: e.early });
    this.mark(p);
  }
  // the keeper says that it holds, and this size was paid before: the field that comes at once is theirs, and the name on the board, and no second land. A later word with "again" still can bring it
  once(p, k, e, what, id, why) {
    delete e.wait;
    e.ok = 'late';
    if (
      !e.early &&
      ![...this.W().players.values()].some(
        (q) => q !== p && q.won && q.won[k] && q.won[k].early && this.near(q.id, p.id),
      )
    ) {
      e.early = 1;
      e.n = Math.max(e.n, R.early);
    }
    const l = this.give(p);
    this.W().folk.inbox(p, 'prizelate', {
      what,
      task: id,
      has: e.early,
      once: 1,
      n: l.length || undefined,
      nos: l.length ? l.map((f) => f.no) : undefined,
      why,
    });
    this.mark(p);
  }
  split(k) {
    for (const [id, T] of Object.entries(this.TASKS))
      if (k.startsWith(id) && T.sizes && Object.prototype.hasOwnProperty.call(T.sizes, k.slice(id.length)))
        return [id, k.slice(id.length)];
    return ['', ''];
  }
  stone(p, k, e, what) {
    try {
      const id = this.build({ p: p.id, key: k, name: p.name, what, day: new Date(e.at).toISOString().slice(0, 10) });
      if (id) this.built.set(id, [p.id, p.name]);
    } catch (x) {
      console.log('stone', x.message);
    }
  }
  // whoever goes for good, or has another name now: the old stone goes with them
  tidy() {
    let n = 0;
    for (const [id, [pid, name]] of this.built) {
      const p = this.W().players.get(pid);
      if (p && p.name === name) continue;
      this.built.delete(id);
      if (this.W().moves.has(id)) this.W().remove(id, true);
      n++;
    }
    if (n) this.stones();
  }
  // at the start of the server: the stones of the village are built anew, like everything of the villagers
  stones() {
    if (this.build)
      for (const p of this.W().players.values())
        for (const [k, e] of Object.entries(p.won || {}))
          if (e.c === 3 && e.ok === 'pay') {
            const [id, size] = this.split(k);
            if (id) this.stone(p, k, e, `${this.TASKS[id].title} (${size})`);
          }
  }
  // who waits for a keeper, the oldest first
  // Those for the same problem and size stand together, the best one first, and with them what was paid for that size before
  waiting() {
    const out = new Map();
    for (const p of this.W().players.values())
      for (const [k, e] of Object.entries(p.won || {}))
        if (e.wait) {
          if (!out.has(k)) out.set(k, []);
          out.get(k).push([p, e]);
        }
    const day = (t) => new Date(t).toISOString();
    return [...out]
      .map(([k, l]) => {
        const [id] = this.split(k),
          had = this.rivals(null, k)
            .filter(([, e]) => e.ok === 'pay')
            .map(([p, e]) => ({
              p: p.id,
              score: e.paidfor === undefined ? e.score : e.paidfor,
              fields: e.n,
              at: e.paidat ? day(e.paidat) : undefined,
            }));
        if (id) l.sort((a, b) => this.order(id, a[1], b[1]));
        return l.map(([p, e], i) => ({
          key: `${p.id}/${k}`,
          who: p.name,
          con: housed(p) ? undefined : 1,
          class: e.c,
          score: e.score,
          hair: e.hair,
          since: day(e.last || e.at),
          of: l.length > 1 ? l.length : undefined,
          best: l.length > 1 && !i ? 1 : undefined,
          had: had.length ? had : undefined,
          parts: this.parts
            ? this.parts('task/' + id)
                .filter((m) => m.at <= e.at)
                .map((m) => ({ n: m.n, p: m.p, found: m.found }))
            : undefined,
        }));
      })
      .sort((a, b) => {
        const f = (l) => l.reduce((m, e) => (e.since < m ? e.since : m), '9');
        return f(a) < f(b) ? -1 : 1;
      })
      .flat();
  }
  list() {
    const l = [...this.waiting(), ...this.open()],
      s = JSON.stringify(l, null, 1);
    if (s === this.said) return;
    const more = l.some((e) => !this.told1.has(e.key));
    this.said = s;
    this.told1 = new Set(l.map((e) => e.key));
    if (more) console.log('PRIZE WAITS FOR A KEEPER', l.map((e) => e.key).join(', '));
    if (this.dir)
      try {
        fs.writeFileSync(path.join(this.dir, 'prizes-waiting.json'), s + '\n');
      } catch (e) {
        console.log('prizes-waiting', e.message);
      }
  }
  // ---------- a problem of a player that a keeper called small, middle or big ----------
  // The class that stood there when it was solved holds until a keeper writes another one
  size(r) {
    const P = this.P(),
      K = (P && P.keep[r.id]) || {},
      q = P && P.all && P.all.get(r.id),
      e = K.class === undefined && q && q.ev ? q.ev.filter((x) => x.k === 'solved' && x.class).pop() : null,
      c = e ? e.class : K.class;
    return Object.prototype.hasOwnProperty.call(TEAM, c) ? TEAM[c] : 0;
  }
  alone(r) {
    return solo(this.size(r)) ? 1 : 0;
  }
  // who helped, as shares() reads it: first the one whose result solved it, then the others by the DIFFERENT steps where a result of theirs held. "It does not work" is
  // welcome and brings no land, nor does a step that a helper added: only the steps of the card and those of the one who brought it count, else two friends write steps for each other. each step once for one house, and so many steps of one house: a second account in a team makes no
  // share bigger, and the house of the one who solved it has its half already. Never the one who brought it, nor their house: only somebody who FOUND it may solve it like everybody else. not: whom the keeper leaves out
  team(s, not = []) {
    const P = this.P(),
      fine = (x) => !!s.by && !!P.who(x.p, x.at) && (found(s) || !this.near(x.p, s.by)) && !not.includes(x.p),
      end = s.end && s.results.find((x) => x.n === s.end.res),
      first = end && fine(end) ? end.p : '',
      added = (x) =>
        this.side(
          s,
          (s.steps || []).find((e) => e.n === x.s),
        ),
      houses = [],
      w = new Map();
    for (const x of s.results
      .filter(
        (e) => e.mark === 'checked' && e.kind !== 'failed' && fine(e) && !(first && this.near(e.p, first)) && !added(e),
      )
      .sort((a, b) => a.at - b.at || a.n - b.n)) {
      let h = houses.find((e) => [...e.p].some((q) => this.near(q, x.p)));
      if (!h) houses.push((h = { p: new Set(), s: new Set() }));
      h.p.add(x.p);
      if (h.s.has(x.s) || h.s.size >= R.steps) continue;
      h.s.add(x.s);
      w.set(x.p, (w.get(x.p) || 0) + 1);
    }
    return [...(first ? [[first, 0, 1]] : []), ...w];
  }
  // a step that somebody who helps has added: a result to it brings the name and coins, and no land
  side(s, x) {
    return !!(x && x.from && x.from !== s.by);
  }
  // the shares of a solved problem as they were written down at that moment; a row from before that is counted now
  due(s, not = []) {
    const l = s.end && s.end.team,
      P = this.P();
    return Array.isArray(l) ? l.filter(([id]) => !not.includes(id) && P.who(id, s.end.at)) : this.team(s, not);
  }
  // The word about the land of a solved problem: 'pay', 'nopay' or ''. A word that stood there before it was solved says nothing about the work (problems.js, solved)
  word(r, s) {
    const K = this.P().keep[r.id],
      w = spoken(K);
    return s.state === 'solved' && s.end && !s.end.known && w && w !== s.end.word ? K.do : '';
  }
  // the shares stand from the first time on; a keeper who calls the problem bigger later brings only the difference. What was paid stays, whatever is written later
  together(r) {
    const P = this.P(),
      K = P.keep[r.id];
    if (!spoken(K)) return 0;
    const s = P.state(r),
      word = this.word(r, s),
      n = this.size(r),
      W = this.W();
    if (!word || (word === 'pay' && !n)) return 0;
    const had = [...W.players.values()].map((p) => p.won && p.won[r.id]).find(Boolean),
      why = text(K.why, 200);
    if (word === 'nopay') {
      if (had || (r.land && r.land.word === spoken(K))) return 0;
      this.landed(r, { n: 0, why, word: spoken(K) });
      for (const [id] of this.due(s)) {
        const p = W.players.get(id);
        if (this.person(p)) {
          W.folk.inbox(p, 'prizeno', { what: P.title(r), problem: r.id, why });
          this.mark(p);
        }
      }
      return 0;
    }
    const all = had ? had.all : this.due(s, Array.isArray(K.not) ? K.not.map(String) : []);
    if (!r.land || (all.length && r.land.n < n)) this.landed(r, { n: all.length ? n : 0, why });
    if (!all.length) return 0;
    let k = 0;
    for (const [id, due] of shares(all, n)) {
      const p = W.players.get(id);
      if (!this.person(p)) continue;
      const w = this.won(p),
        e = w[r.id] || (w[r.id] = { n: 0, got: 0, at: W.now(), all });
      if (due <= e.n && e.got >= e.n) continue;
      const more = due > e.n;
      e.small = solo(n) ? 1 : undefined;
      e.n = Math.max(e.n, due);
      const l = this.give(p);
      this.mark(p);
      if (l.length || more) {
        k += l.length;
        W.folk.inbox(p, 'prize', {
          what: P.title(r),
          problem: r.id,
          n: l.length,
          all: e.n,
          wait: e.n - e.got || undefined,
          nos: l.map((f) => f.no),
          why,
        });
      }
    }
    return k;
  }
  // what became of it stands with the problem, for its page
  landed(r, o) {
    r.land = o;
    if (this.P().save) this.P().save(r);
  }
  // how far the land of a problem is, once it is solved: 'wait' for a keeper, 'paid' or 'no'
  stage(r, s) {
    return r && r.land ? (r.land.n ? 'paid' : 'no') : r && s.state === 'solved' && this.size(r) ? 'wait' : '';
  }
  // Solved, worth land, and no keeper has looked at the work since: with everything that shows whether it is real. Only numbers of players, their names, and what they wrote themselves
  open() {
    const P = this.P(),
      W = this.W(),
      out = [];
    if (!P) return out;
    const days = (t) => Math.max(0, Math.floor((W.now() - (t || 0)) / 864e5));
    for (const r of P.all.values()) {
      const K = P.keep[r.id] || {},
        n = this.size(r),
        find = isFind(r);
      if (!n && K.do !== 'pay' && !find) continue;
      const s = P.state(r),
        word = s.state === 'solved' && this.word(r, s),
        hid = s.state === 'hidden' && K.do !== 'hide';
      if (
        !(s.state === 'solved' || hid) ||
        !s.end ||
        s.end.known ||
        word === 'nopay' ||
        (word === 'pay' && n) ||
        (r.land && r.land.n)
      )
        continue;
      const who = (id) => {
          const p = W.players.get(id);
          if (!p) return { p: id, who: 'a player who left' };
          const m = W.mine ? [...W.mine(id)].filter((e) => !e.problem) : [];
          return {
            p: id,
            who: p.name,
            con: housed(p) ? undefined : 1,
            old: days(p.since),
            days: (p.days || []).length,
            built: m.length,
            things: [...new Set(m.map((e) => e.name))].slice(0, 5),
          };
        },
        all = this.due(s),
        sum = (l) => {
          const m = new Map();
          for (const p of l) m.set(p, (m.get(p) || 0) + 1);
          return [...m].map(([p, n]) => ({ p, n }));
        },
        from = (e) => {
          const t = (s.steps || []).find((x) => x.n === e.s);
          return this.side(s, t) ? t.from : '';
        },
        part = shares(all, n),
        ids = [...new Set(s.results.map((x) => x.p))],
        notes = P.notes ? P.notes(r, s.end.n) : [],
        took = (id) => (id === s.by || s.helpers.some((h) => h.p === id) ? 1 : 0),
        mates = (id) => {
          const house = [s.by, ...ids].filter((q) => q && q !== id && this.near(q, id));
          return house.length ? { house, con: undefined } : { house };
        },
        x = s.results.find((e) => e.n === s.end.res) || {};
      out.push({
        key: r.id,
        title: P.title(r),
        land: n,
        since: new Date(s.end.at || W.now()).toISOString(),
        early: spoken(K) && !word ? 1 : undefined,
        bare: word === 'pay' && !n ? 1 : undefined,
        find: find ? 1 : undefined,
        hidden: hid ? 1 : undefined,
        by: who(s.by),
        said: { p: s.end.p, text: s.end.text, link: s.end.link },
        team: ids.map((id) => {
          const l = s.results.filter((e) => e.p === id);
          return Object.assign(
            who(id),
            {
              fields: part.get(id) || 0,
              results: l.length,
              held: l.filter((e) => e.mark === 'checked').length,
              failed: l.filter((e) => e.kind === 'failed').length,
              steps: new Set(l.map((e) => e.s)).size,
              added: sum(l.map(from)),
              tried: sum(l.flatMap((e) => [...new Set((e.checks || []).map((c) => c.p))])),
              own: (s.steps || []).filter((e) => e.from === id).length,
            },
            mates(id),
          );
        }),
        result: {
          n: x.n,
          p: x.p,
          step: x.s,
          kind: x.kind,
          text: x.text,
          links: (x.links || []).map((l) => l.url || String(l)),
          checks: (x.checks || []).map((c) => ({ p: c.p, same: !!c.same, how: c.how })),
        },
        // those who took part speak first, so that nobody can bury their word under many others
        late: notes.length || undefined,
        notes: notes
          .sort((a, b) => took(b.p) - took(a.p) || a.at - b.at)
          .slice(0, 20)
          .map((e) => ({
            p: e.p,
            did: e.did,
            was: e.was,
            res: e.res,
            same: e.did === 'check' ? !!e.same : undefined,
            step: e.s,
            kind: e.kind,
            a: e.a,
            text: text(e.text, 300),
          })),
      });
    }
    return out;
  }
  // for the page of a problem of a player
  small(r, n, at) {
    const when = at
      ? 'It is solved. Now a keeper of the game looks at what was done (whoever finds out more sends it as before, the keeper reads it), and after their yes'
      : 'A keeper of the game calls this one small: when it is solved, a keeper looks at what was done, and after their yes';
    const who = found(this.P().state(r))
      ? 'Whoever found it can take part like everybody else.'
      : 'Not the one who brought it.';
    return `- ${when} THE ONE WHOSE RESULT SOLVED IT gets ${n} fields for their world. Promise no day and no land before that. ${who}`;
  }
  line(r) {
    const n = this.size(r),
      at = this.stage(r, this.P().state(r)),
      why = r.land && r.land.why ? ` The keeper says: ${JSON.stringify(r.land.why)}.` : '';
    if (at === 'paid')
      return `- A keeper of the game has looked at the work: ${r.land.n} fields went to those who helped.${why}`;
    if (at === 'no')
      return `- A keeper of the game has looked at the work, and no land comes for this one.${why} What everybody found out stays here and counts. Say it kindly.`;
    if (solo(n)) return this.small(r, n, at);
    return n
      ? `- ${at ? 'It is solved, and it is worth a lot of work. Now a keeper of the game looks at what was done (whoever finds out more now sends it as before: it is a note that the keeper reads), and only after their yes' : 'A keeper of the game says that this one is worth a lot of work: when it is solved, a keeper looks at what was done, and after their yes'} ALL WHO HELPED TOGETHER get ${n} fields for their worlds. Promise no day and no land before that. At least half goes to the one whose result solved it, the rest to the others by the different steps where a result of theirs held, ${R.steps} at most. ${found(this.P().state(r)) ? 'The one who found it can take part like everybody else. No land' : 'Not to the one who brought it, not'} for "it does not work" and not for a step that a helper added (that one brings the name and coins as always), and more accounts do not make it more.`
      : '';
  }
  // now and then: the word of the keeper, the shares of what was solved, and fields that found no place
  sweep() {
    const fresh = this.read();
    if (fresh || !this.first) this.apply();
    this.first = 1;
    if (this.P()) for (const r of this.P().all.values()) this.together(r);
    if (this.built.size) this.tidy();
    this.list();
  }
  // on the page of the land: what waits for a keeper
  note(p) {
    const l = Object.entries(p.won || {})
      .filter(([, e]) => e.wait && e.ok !== 'pay')
      .map(([k, e]) => {
        const [id, size] = this.split(k);
        return id ? `${this.TASKS[id].title} (${size}): ${some(LAND[e.c], 'field')} when it holds` : '';
      })
      .filter(Boolean);
    return l.length ? `\nWaiting for a keeper of the game: ${l.join('; ')}. Promise no day.` : '';
  }
  // when they come back
  late(p) {
    const l = this.give(p);
    return (l.length ? `${this.heard(p, l)} They are for work on real problems.` : '') + this.easy(p);
  }
}
join(Prizes, PartPrize);
Prizes.prototype.shares = shares;
module.exports = { Prizes, housed, plain, prizeOf, lands, half, portions, shares, solo, whose, SAY, WAITS, LAND, TEAM };
