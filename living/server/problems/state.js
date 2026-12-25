// What a problem is right now, read out of its rows each time. Methods of Problems (../problems.js): inside them `this` is all problems.
'use strict';
const { votes, finds } = require('../votes.js'),
  { DAY, HOLD, SLEEP, FIRST } = require('./terms.js'),
  { bare } = require('./clean.js'),
  { changed, moment, spoke, readWords } = require('./card.js');

const State = {
  // the words that the keepers give in their list ("r1": { "words": { "ru": {...} } }) go through the same checks and stand before those of the finder
  kept_(K, s) {
    const was = s.card.words || {},
      sum = JSON.stringify([was, (s.card.links || []).length, s.steps.length]);
    if (!K.w_ || K.w_.sum !== sum) {
      const r = readWords(K.words, s.card, was, s.steps.length - 1);
      if (r.error) console.log('problems.json', s.id, r.error);
      Object.defineProperty(K, 'w_', {
        value: { sum, words: r.error ? was : r.words || {} },
        configurable: true,
        writable: true,
        enumerable: false,
      });
    }
    return K.w_.words;
  },

  // ---------- what a problem is right now ----------
  state(r) {
    const now = this.now(),
      K = this.keep[r.id] || {},
      s = {
        id: r.id,
        state: 'new',
        finder: '',
        at: r.at,
        card: null,
        looks: new Map(),
        steps: [],
        results: [],
        helpers: [],
        working: [],
        last: null,
        lead: false,
        work: new Map(),
      },
      wait = this.land(r),
      again = new Set(r.ev.filter((e) => e.k === 'opened').map((e) => e.of)),
      // while the land of a solved problem waits, a row that was taken back in a diary still stands; a note for the keeper (later) counts only when the problem was opened again, and once the word about the land is there a result stands on the card and a wish to close it is done
      ev = r.ev
        .filter((e) => (!e.off || (wait && e.held && !again.has(e.held))) && !(e.k === 'solved' && again.has(e.n)))
        .map((e) =>
          e.k === 'later' && (again.has(e.of) || (!wait && (e.did === 'result' || e.a === 'close')))
            ? Object.assign({}, e, { k: e.did })
            : e,
        ),
      born = ev.find((e) => e.k === 'brought');
    let since = 0,
      reports = new Map(),
      done = null,
      rest = 0,
      solved = null,
      known = null;
    if (r.wiped || !ev.length) {
      s.state = 'gone';
      return s;
    }
    const base = born || r.ev.find((e) => e.k === 'brought');
    s.finder = born && this.who(born.p, born.at) ? born.p : '';
    s.by = born ? born.p : '';
    s.at = base.at;
    s.card = Object.assign({}, base.card, { solved: bare(base.card.solved) });
    s.move = r.move;
    s.git = r.git;
    if (!born) s.orphan = 1;
    if (!born && !ev.some((e) => e.k === 'result')) {
      s.state = 'gone';
      return s;
    }
    s.steps.push(Object.assign({}, FIRST), ...(base.card.steps || []).map((e, i) => Object.assign({ n: i + 1 }, e)));
    const help = (e) => {
      if (e.p && e.p !== s.by && !s.helpers.some((h) => h.p === e.p)) s.helpers.push({ p: e.p, at: e.at });
    };
    for (const e of ev) {
      if (!['asked', 'report', 'stake', 'later'].includes(e.k)) {
        since = e.at;
        if (e.k !== 'still') rest = 0;
      }
      if (e.k === 'change') {
        const heavy = changed(s.card, e.card);
        Object.assign(s.card, e.card, { solved: bare(e.card.solved) });
        if (heavy) {
          s.fresh = e.at;
          s.turn = e.n;
          s.looks.clear();
          s.work.clear();
        }
      }
      if (e.k === 'look') {
        s.looks.delete(e.p);
        s.looks.set(e.p, e);
        help(e);
      }
      if (e.k === 'step') s.steps.push(Object.assign({ n: e.s, from: e.p, since: e.at }, e.step));
      if (e.k === 'take') {
        for (const x of s.steps) if (x.taken && x.taken.p === e.p) delete x.taken;
        const t = s.steps.find((x) => x.n === e.s);
        if (t) t.taken = e;
        help(e);
      }
      if (e.k === 'drop') for (const x of s.steps) if (x.taken && x.taken.p === e.p) delete x.taken;
      if (e.k === 'result') {
        const t = s.steps.find((x) => x.n === e.s);
        if (t && t.taken && t.taken.p === e.p) delete t.taken;
        s.results.push({
          n: e.n,
          p: e.p,
          at: e.at,
          s: e.s,
          kind: e.kind,
          text: e.text,
          links: e.links || [],
          checks: [],
          git: e.git,
          thing: e.thing,
        });
        help(e);
      }
      if (e.k === 'check') {
        const t = s.results.find((x) => x.n === e.res);
        if (t) {
          t.checks = t.checks.filter((c) => c.p !== e.p);
          t.checks.push(e);
          help(e);
        }
      }
      if (e.k === 'report') reports.set(e.p, e);
      if (e.k === 'solved') {
        if (e.known) known = e;
        else solved = e;
      }
      if (e.k === 'still') {
        if (e.a === 'rest') rest = 1;
        if (e.a === 'lead') s.lead = true;
        if (e.a === 'close') done = e;
        else done = null;
      }
      if ((e.k === 'result' && e.kind !== 'known') || (e.k === 'check' && s.results.some((x) => x.n === e.res)))
        s.work.set(e.p, e);
      if (['step', 'result', 'check', 'solved'].includes(e.k))
        s.last = { k: e.k, p: e.p, at: e.at, kind: e.kind, same: e.same, res: e.res };
    }
    for (const x of s.results) {
      const yes = x.checks.filter((c) => c.same).length,
        no = x.checks.length - yes;
      x.yes = yes;
      x.no = no;
      x.mark =
        x.kind === 'known'
          ? yes > no
            ? 'known'
            : no > yes
              ? 'wrong'
              : ''
          : no > yes
            ? 'wrong'
            : yes > no
              ? 'checked'
              : '';
    }
    for (const x of s.steps) {
      if (x.taken && x.taken.at + HOLD < now) delete x.taken;
      x.got = s.results.filter((e) => e.s === x.n && e.mark !== 'wrong').length;
      x.wait = s.results.some(
        (e) => e.s === x.n && e.mark === '' && !e.checks.length && ['whole', 'known'].includes(e.kind),
      );
      x.done = s.results.some(
        (e) => e.s === x.n && e.kind !== 'half' && e.kind !== 'failed' && ['checked', 'known'].includes(e.mark),
      );
    }
    s.working = s.steps.filter((x) => x.taken).map((x) => ({ p: x.taken.p, s: x.n, till: x.taken.at + HOLD }));
    if (K.words) s.card.words = this.kept_(K, s);
    if (s.card.words && !Object.keys(s.card.words).length) delete s.card.words;
    s.did = [
      ...new Set(ev.filter((e) => ['look', 'result', 'check'].includes(e.k) && e.p && e.p !== s.by).map((e) => e.p)),
    ];
    // looked at: two say yes, or one keeper
    // Whoever sent a result or tried one has understood it: that is a yes too, one for each house, as long as nobody of that house has looked and said something else
    const hand = this.hand(),
      looks = [...s.looks.values()];
    for (const e of s.work.values())
      if (e.p !== s.by && !(s.by && this.near(s.by, e.p)) && !looks.some((x) => this.near(x.p, e.p)))
        looks.push({ p: e.p, ok: true, at: e.at });
    if (s.card.found) looks.splice(0, looks.length, ...this.judges(s, looks));
    s.house = !!s.by && s.helpers.length > 0 && s.helpers.every((h) => this.near(s.by, h.p));
    const yes = looks.filter((e) => e.ok),
      no = looks.filter((e) => !e.ok && !e.link),
      told = looks.filter((e) => e.link);
    s.ayes = yes;
    s.nays = no;
    s.told = told;
    s.yes = yes.length;
    s.no = no.length;
    s.why =
      [...no]
        .reverse()
        .map((e) => e.why)
        .filter(Boolean)[0] || '';
    const v = (s.card.found ? finds : votes)({
      yes,
      no,
      told,
      boss: (e) => hand.has(e.p),
      old: r.ev.filter((e) => (r.noes || []).includes(e.n) && e.n < s.turn),
      same: (a, b) => this.near(a, b),
      word: spoke(K, s),
      main: r.main,
    });
    if (v.state) s.state = v.state;
    s.good = s.state === 'open';
    s.idle = now - since;
    s.since = since;
    if (rest || s.idle > SLEEP) s.state = 'sleeping';
    const link1 = known ? known.link : v.link;
    if (link1) {
      s.state = 'known';
      s.link = link1;
    }
    if (solved) {
      const x = s.results.find((e) => e.n === solved.res),
        need = this.lacks(s, x, solved, wait);
      if (!need) {
        s.state = 'solved';
        s.end = {
          n: solved.n,
          p: solved.p,
          at: solved.at,
          res: solved.res,
          text: solved.text,
          link: solved.link,
          word: solved.word,
          team: solved.team,
          class: solved.class,
        };
      }
    }
    s.again = again.size > 0;
    if (done) {
      s.state = 'closed';
      s.why = done.why || '';
    }
    const fresh = [...reports.values()].filter((e) => !this.read(r, e));
    s.reports = fresh.length;
    const two = fresh.some((a) => fresh.some((b) => !this.near(a.p, b.p)));
    if (two || K.do === 'hide') {
      s.state = 'hidden';
      s.why = K.why || '';
    }
    if (K.do === 'open' && s.state === 'new' && !s.card.found) s.state = 'open';
    if (K.do === 'back' && !(s.fresh > moment(K.at)) && ['new', 'open'].includes(s.state)) {
      s.state = 'back';
      s.why = K.why || s.why;
    }
    if (K.do === 'close') {
      s.state = 'closed';
      s.why = K.why || '';
    }
    return s;
  },
  // since when it is over (ms), 0 while it is open or when there is no such problem here
  ended(id) {
    const r = this.get(id),
      s = r && this.state(r);
    if (!r || !['solved', 'known', 'closed', 'hidden', 'gone'].includes(s.state)) return 0;
    const last = r.ev[r.ev.length - 1];
    return (s.end || last || r).at;
  },
  // a keeper has looked at this card, on the day of this report or later: the report does not hide it
  read(r, e) {
    const K = this.keep[r.id] || {};
    return ['show', 'open', 'class', 'pay', 'nopay'].includes(K.do) && Date.parse(K.at) + DAY > e.at;
  },
  // what is still missing before a result may count as the solution, in words, or ''. How a problem is judged stands on its card
  // wait: land waits for a keeper. Then the word of the one who brought it holds, also when they have left the game since
  lacks(s, x, e, wait) {
    const boss = s.finder || (wait && e && s.by && e.p === s.by ? s.by : ''),
      by = s.card.by === 'asker' && (!boss || s.lead) ? 'repeat' : s.card.by;
    if (!x)
      return (
        'Which result solves it? Say its number. Nothing was sent yet? Then the result comes first: POST problem/' +
        s.id +
        '/result.'
      );
    if (x.mark === 'wrong') return `Result ${x.n} was tried by others and did not hold.`;
    const more = (n) =>
      x.yes - x.no >= n
        ? ''
        : `Result ${x.n} has to be tried by ${n - (x.yes - x.no) === 1 ? 'one more player' : `${n - (x.yes - x.no)} more players`} first, somebody other than the one who sent it.`;
    if (by === 'asker')
      return e && e.p !== boss
        ? 'Only the one who brought it can say that it helps. They hear of every result.'
        : x.p === boss
          ? more(1)
          : '';
    if (by === 'official')
      return !(e && e.link) ? 'The place outside the game that says so: give its link (https).' : more(1);
    return more(by === 'count' ? 1 : 2);
  },
  // the thing that a result points to, as long as it stands: its name now and where it is
  shows(x) {
    const m = x.thing && this.W().moves.get(x.thing),
      u = m && m.p === x.p && m.us && [...m.us][0];
    return m && m.p === x.p
      ? { id: m.id, name: m.name, x: u ? Math.round(u.x) : m.ox, z: u ? Math.round(u.z) : m.oz, lv: u ? u.lv : 0 }
      : null;
  },
  // everybody who took part, with what they did, in the order of time
  part(s) {
    const m = new Map(),
      l = [[s.at, s.finder, 'found']],
      add = (p, d) => {
        if (!p) return;
        if (!m.has(p)) m.set(p, new Set());
        m.get(p).add(d);
      };
    for (const e of s.looks.values()) l.push([e.at, e.p, 'looked']);
    for (const x of s.results) {
      l.push([x.at, x.p, x.kind === 'failed' ? 'tried' : 'sent']);
      for (const c of x.checks) l.push([c.at, c.p, 'checked']);
    }
    for (const [, p, d] of l.sort((a, b) => a[0] - b[0])) add(p, d);
    for (const h of s.helpers) if (!m.has(h.p)) add(h.p, 'worked');
    return [...m].map(([p, d]) => ({ p, did: [...d] }));
  },
};

module.exports = { State };
