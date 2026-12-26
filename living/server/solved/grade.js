// How good a solution was says the one who had the trouble: it helped, partly, not at all. Others who have the same trouble say "me too", and later "it
// helped me too". There are no stars from strangers. What somebody says is a row of the problem ("grade"), and saying it again takes the place of it.
'use strict';
const { GRADES } = require('./terms.js');
const last = (r, vs) => {
  const m = new Map();
  for (const e of r.ev) if (e.k === 'grade' && !e.off && vs.includes(e.v)) m.set(e.p, e);
  return m;
};
// 'yes', 'part', 'no' or ''. The one who brought it and said "solved" themselves has said that it helped
function graded(r, s) {
  const e = s.by && last(r, Object.keys(GRADES)).get(s.by);
  return e && e.at >= s.end.at ? e.v : s.end.p === s.by ? 'yes' : '';
}
// how many others have the trouble, and how many of them it helped. One voice of a house, nobody of the house that solved or brought it, and nobody whose house the game does
// not know. o: near(a, b), placed(id)
function same(r, s, o) {
  const m = last(r, ['same', 'too', 'none']),
    end = s.end && s.results.find((x) => x.n === s.end.res),
    not = [s.by, end && end.p].filter(Boolean),
    l = [];
  for (const e of m.values())
    if (e.v !== 'none' && o.placed(e.p) && ![...not, ...l.map((x) => x.p)].some((p) => o.near(p, e.p))) l.push(e);
  const too = l.filter((e) => e.v === 'too');
  return { same: l.length, too: too.length, who: too.map((e) => ({ p: e.p, at: e.at })) };
}

const Grade = {
  // what: yes, part, no from the one who brought it; same, too, none from others. Gives { error } or { x, first: they said it for the first time }
  say_(p, id, what) {
    const P = this.P(),
      r = P.get(id),
      s = r && P.state(r),
      no = (error) => ({ error });
    if (!s || ['gone', 'hidden'].includes(s.state))
      return no('There is no such problem. GET solved lists what was solved.');
    const own = s.by === p.id;
    if (GRADES[what] && !own)
      return no(
        'Only the one who had the trouble says whether it helped. Their person has the same trouble? "same", and when it helped them, "too".',
      );
    if (!GRADES[what] && own)
      return no('It is the trouble of your person: they say "yes", "part" or "no", when it is solved.');
    if (what !== 'same' && what !== 'none' && s.state !== 'solved')
      return no('It is not solved yet. Whoever has the same trouble says "same".');
    const was = last(r, own ? Object.keys(GRADES) : ['same', 'too', 'none']).get(p.id);
    if (was && was.v === what) return { x: this.get(r.id), s, r };
    if (!this.o.limit('grade', p.id, 20, 86400)) return no('20 a day are enough. Tomorrow again.');
    const e = {
      n: r.ev.reduce((m, x) => Math.max(m, x.n), 0) + 1,
      k: 'grade',
      p: p.id,
      by: '',
      at: this.o.now(),
      v: what,
    };
    r.ev.push(e);
    P.save(r, e);
    P.index(r, e);
    P.changed(r, null);
    this.touch(r.id);
    if (['yes', 'too'].includes(what)) this.thanks(p, s);
    return { x: this.get(r.id), s, r, first: !was };
  },
  // it helped somebody: from now on they can say thanks for it to the one who solved it (kind.js)
  thanks(p, s) {
    const x = s.results.find((e) => e.n === (s.end || {}).res),
      by = x && this.P().who(x.p, x.at);
    if (by && !this.o.near(by.id, p.id)) this.o.deed(p, by, s.card.title);
  },
};

module.exports = { Grade, graded, same };
