// The rows of a problem one after another, and what they add up to: steps, results, who helped, which result holds. Nothing is decided here (state.js).
'use strict';
const { HOLD } = require('./terms.js'),
  { bare } = require('./clean.js'),
  { changed } = require('./card.js');

// s: the state that is being built, ev: the rows that stand. Gives what the end is decided from
function replay(s, ev) {
  let since = 0,
    reports = new Map(),
    done = null,
    rest = 0,
    solved = null,
    known = null;
  const help = (e) => {
    if (e.p && e.p !== s.by && !s.helpers.some((h) => h.p === e.p)) s.helpers.push({ p: e.p, at: e.at });
  };
  for (const e of ev) {
    if (!['asked', 'report', 'stake', 'later', 'grade'].includes(e.k)) {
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
  return { since, reports, done, rest, solved, known };
}
// which result was got by others too, which step is done, who is at one now
function marks(s, now) {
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
}

module.exports = { replay, marks };
