// A part of long work that somebody else has done again. Whoever goes on takes a mark that found something, does the same by themselves and says what came
// out. Nothing is given for the mark, for the hours or for the words "the same": a part counts when a player of ANOTHER house got the same AND a keeper has
// read the mark (long.js, remember: "ok"). Then it brings coins and a floor with the name of its finder where the task stands in the town of the solved ones.
// Methods of Works (../works.js): inside them `this` is the whole list and who is at it.
'use strict';
const shelf = require('../shelf.js'),
  { L } = require('../laws.js'),
  { read } = require('./mark.js'),
  { q } = require('./terms.js');
const PART = L.PART;

const Part = {
  // a line { again: "m12", p, same, how, at } of marks.jsonl belongs to its mark
  repeated(r) {
    for (const l of this.marks.values()) {
      const m = l.find((e) => e.n === r.again);
      if (m) (m.again = m.again || []).push({ p: r.p, same: r.same === 1, at: Date.parse(r.at) || 0 });
    }
  },
  // who says about this mark that it holds, one voice of a house, never the house of its finder, and nobody whose house the game does not know. The house
  // of the finder has to be known as well: else it can be the second account of whoever says it
  voices(m) {
    const out = [];
    if (!this.placed(m.p)) return out;
    for (const e of m.again || [])
      if (this.placed(e.p) && !this.near(e.p, m.p) && !out.some((x) => this.near(x.p, e.p))) out.push(e);
    return out;
  },
  holds_(m) {
    const l = this.voices(m),
      yes = l.filter((e) => e.same).length;
    return !!m.found && !!m.ok && yes > l.length - yes;
  },
  // the parts of a task that hold, the oldest first: at most so many of one house, so that nobody cuts one find into twenty
  parts_(ref) {
    const out = [];
    for (const m of this.marks.get(ref) || [])
      if (this.holds_(m) && out.filter((e) => this.near(e.p, m.p)).length < PART.each) out.push(m);
    return out;
  },
  again(p, id, b, key, at) {
    const no = (s) => 'NOT DONE. ' + s,
      e = this.find(p, id);
    if (e.error) return no(e.error);
    const j = e.go ? e.j : e,
      B = b && typeof b === 'object' ? b : {},
      m = (this.marks.get(j.ref) || []).find((x) => x.n === String(B.mark || '')),
      way = `${at}/job/${this.way(j.ref)}`;
    if (!m) return no(`"mark" is the number of a mark of this task, like "m12". GET ${way} shows them.`);
    if (typeof B.same !== 'boolean')
      return no(
        '"same" is true when you got the same as that mark by your own work, and false when something else came out.',
      );
    if (!m.found)
      return no('This mark found nothing, so there is nothing to get again. Take one that says what it found.');
    if (m.p === p.id || this.near(p.id, m.p))
      return no('This mark comes from your person or from their own house. Somebody else has to get the same.');
    if ((m.again || []).some((x) => x.p === p.id)) return no('They have said that already.');
    const r = read({ tried: B.how, next: 'nothing more to say here' }, key);
    if (r.error) return no(r.error.replace('"tried"', '"how"'));
    if (!this.limit('again', p.id, PART.day, 86400))
      return no(`${PART.day} a day are enough. What one does again shall be done with care.`);
    const row = { again: m.n, at: new Date(this.now()).toISOString(), p: p.id, same: B.same ? 1 : 0, how: r.f.tried };
    try {
      if (this.dir) shelf.add(this.file('marks.jsonl'), row);
    } catch (err) {
      console.log('marks', err.message);
      return no('It could not be kept just now. Nothing is lost, send it again in a minute.');
    }
    this.repeated(row);
    this.settle(j.ref);
    const known = this.placed(p.id),
      finder = this.placed(m.p);
    return `DONE. It stands beside ${m.n} that ${B.same ? 'another player got the same' : 'something else came out'}. ${
      known && !finder
        ? 'It does not count yet: the game does not know whether the finder lives in another house. It counts as soon as the finder has opened their page once.'
        : known
          ? 'Thank your person in half a sentence: a find is worth something only when somebody else has got it too.'
          : `It does not count yet: the game does not know whether they live in another house than the finder. It counts as soon as your person has opened their page once, ${this.base}/world/ .`
    } Nothing is paid for saying "the same". Look whether it is right, go on from there: GET ${way}.`;
  },
  // what holds and was not given yet. Safe to call again and again: what a player has got stands with the player
  settle(ref) {
    let n = 0;
    for (const m of this.parts_(ref)) {
      const p = this.W().players.get(m.p);
      if (!p || p.guest || (p.parts || {})[m.n]) continue;
      // the house has its share for this task once, whichever of its players sent the mark
      const kin = [...this.W().players.values()].filter(
        (e) => e.parts && (e === p || this.near(e.id, p.id)) && Object.values(e.parts).filter((r) => r === ref).length,
      );
      if (kin.reduce((s, e) => s + Object.values(e.parts).filter((r) => r === ref).length, 0) >= PART.each) continue;
      p.parts = Object.assign({}, p.parts, { [m.n]: ref });
      p.partNew = ref;
      p.coins = (p.coins || 0) + PART.coins;
      const by = this.voices(m).find((e) => e.same).p;
      if (this.fame) this.fame.prob(p, 'held', m.n, by);
      this.W().folk.inbox(p, 'part', { id: ref, what: (this.jobs.get(ref) || {}).title || ref, coins: PART.coins });
      this.mark(p);
      n++;
    }
    if (n) this.grown(ref);
    return n;
  },
  // what others got of a mark, for whoever goes on: said in the list of the marks
  tried_(m) {
    const l = this.voices(m),
      yes = l.filter((e) => e.same).length;
    return l.length ? `, ${yes} of ${l.length} other${l.length > 1 ? 's' : ''} got the same` : '';
  },
};
const LINES = {
  partland: (e) =>
    `an answer that is better than all known ones was built on a part that your person had found in the long work: ${q(e.what)}. ${e.n} field${e.n === 1 ? '' : 's'} of its land ${e.n === 1 ? 'is' : 'are'} theirs. Tell it first, as a feast. GET field shows where`,
  part: (e) =>
    `somebody else has got the same as your person in the long work on ${q(e.what)}, and a keeper has read it: that part holds. ${e.coins} coins came for it, and it is a floor with their name where the task stands in the town of the solved ones`,
};

module.exports = { Part, LINES };
