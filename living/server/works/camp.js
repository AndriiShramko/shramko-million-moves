// The work camp: while the AI of somebody is at long work, a small camp stands in their own world. A lamp burns, a mast carries a rung for every mark, gold
// for one that found something, and a sign says how long it goes on. It is drawn from the marks alone, by an ordinary move that the game writes; no word of a
// mark stands on it, because no keeper has read them. Two days without a mark, or the last one said "stop": the lamp is out. Two weeks later the camp is gone.
'use strict';
const { spot, lines } = require('../board.js'),
  { hash } = require('./hand.js');
const DAY = 864e5,
  LIT = 2 * DAY,
  GONE = 14 * DAY,
  ROUND = 6e5,
  RUNGS = 24;
const WOOD = '#7a5634',
  DARK = '#4a3524',
  PAPER = '#fff8e6',
  INK = '#2b2d42',
  CLOTH = '#d9793f',
  STONE = '#8d8a84';
// v: { title, day, marks, finds, lit }
function look(v) {
  const l = [
      // the shaft with its frame
      [2.6, 0, 0, 2.6, 0.35, 2.6, STONE],
      [2.6, 0.3, 0, 1.9, 0.08, 1.9, '#17181f'],
      ...[-1.1, 1.1].flatMap((x) => [-1.1, 1.1].map((z) => [2.6 + x, 0, z, 0.2, 3.4, 0.2, WOOD])),
      [2.6, 3.4, 0, 2.8, 0.2, 2.8, DARK],
      [2.6, 3.6, 0, 0.9, 0.9, 0.24, STONE, v.lit ? 'spin' : ''],
      [2.6, 0.4, 0, 0.08, 3, 0.08, '#d8c9a0'],
      // the earth that came out of it, more with every mark
      ...Array.from({ length: Math.min(5, Math.ceil(v.marks / 4)) }, (_, i) => [
        2.6 - i * 0.12,
        i * 0.34,
        -2.6,
        2.9 - i * 0.5,
        0.36,
        1.7 - i * 0.26,
        i % 2 ? '#8a6a48' : '#7a5a38',
      ]),
      // the tent
      [-3, 0, -1.4, 2.8, 0.5, 2.6, CLOTH],
      [-3, 0.5, -1.4, 2.1, 0.5, 2.6, CLOTH],
      [-3, 1, -1.4, 1.3, 0.5, 2.6, CLOTH],
      [-3, 1.5, -1.4, 0.5, 0.36, 2.7, '#b8602c'],
      [-3, 0, -0.08, 0.8, 1.1, 0.06, '#3a2a20'],
      // the fire place with its lamp on a pole
      [0, 0, 0.3, 0.16, 2.6, 0.16, DARK],
      [0.3, 2.5, 0.3, 0.7, 0.12, 0.12, DARK],
      [0.55, 1.95, 0.3, 0.44, 0.55, 0.44, v.lit ? '#ffd34d' : '#5b5b63', v.lit ? 'glow' : ''],
      // the sign
      [-1.9, 0, 1.6, 0.2, 2.6, 0.2, DARK],
      [1.9, 0, 1.6, 0.2, 2.6, 0.2, DARK],
      [0, 0.7, 1.6, 4.6, 2.2, 0.16, WOOD],
      [0, 0.8, 1.7, 4.4, 2, 0.05, PAPER],
    ],
    t = lines(v.title, 26, 2),
    words = [
      ...t.map((s) => [s, INK]),
      [`DAY ${v.day} OF WORK`, '#7a5634'],
      [`${v.marks} TRIED, ${v.finds} FOUND`, '#7a5634'],
      v.lit ? ['THE WORK GOES ON', '#1f7a6d'] : ['WHO GOES ON WITH IT?', '#b0563a'],
    ],
    h = 1.9 / words.length;
  words.forEach(([s, c], i) => l.push([0, 2.72 - (i + 1) * h, 1.75, 4.2, h - 0.06, 0.03, c, 'words', s]));
  const n = Math.min(RUNGS, v.marks);
  l.push([4.6, 0, 0.6, 0.14, 1 + n * 0.26, 0.14, DARK]);
  for (let i = 0; i < n; i++)
    l.push([4.6, 0.7 + i * 0.26, 0.6, 0.9, 0.12, 0.2, i < Math.round((v.finds / v.marks) * n) ? '#ffd34d' : '#c7b48a']);
  return l;
}
function camp(v, at) {
  const J = JSON.stringify,
    name = 'Work camp: ' + String(v.title).slice(0, 46);
  return `({
  // The game keeps this camp as long as somebody works, and nobody changes it by hand.
  name: ${J(name.slice(0, 58))},
  things: { workcamp: { name: ${J(name.slice(0, 40))}, at: ${J([at[0], at[1]])}, tr: ${J(v.tr || {})}, look: ${J(look(v))} } },
})`;
}

class Camps {
  // o: W() the world, works (works.js), mark(p) the player has changed, made(p, move), now
  constructor(o) {
    Object.assign(this, { now: Date.now, mark: () => {}, made: () => {} }, o);
    this.round = 0;
  }
  // what the marks of this player for this task say, or null when no camp stands for them any more
  view(p, ref) {
    const l = (this.works.marks.get(ref) || []).filter((m) => m.p === p.id),
      j = this.works.jobs.get(ref),
      last = l[l.length - 1],
      now = this.now();
    if (!j || !last || now - last.at > GONE || j.state !== 'open') return null;
    return {
      title: j.title,
      tr: Object.fromEntries(
        Object.entries(j.said || {})
          .filter((e) => e[1].title)
          .map(([k, t]) => [k, t.title]),
      ),
      day: Math.floor((last.at - l[0].at) / DAY) + 1,
      marks: l.length,
      finds: l.filter((m) => m.found).length,
      lit: !last.stop && now - last.at < LIT,
    };
  }
  // a mark has just come. What the player changed or took away stays as they want it, for this task
  marked(p, ref) {
    const c = p.camp;
    if (c && c.ref !== ref) {
      this.clear(p);
      delete p.camp;
    }
    return this.draw(p, ref);
  }
  clear(p) {
    const m = p.camp && this.W().moves.get(p.camp.m);
    if (m && hash(m.code) === p.camp.code) this.W().remove(m.id, true);
  }
  draw(p, ref) {
    const W = this.W(),
      c = p.camp,
      m = c && W.moves.get(c.m);
    if (c && (!m || hash(m.code) !== c.code)) return false;
    const v = this.view(p, ref);
    if (!v) {
      if (c) {
        this.clear(p);
        delete p.camp;
        this.mark(p);
      }
      return !!c;
    }
    const at = c ? c.at : spot(W, p),
      code = camp(v, at);
    if (c && hash(code) === c.code) return false;
    const o = m
      ? { id: m.id, ord: m.ord, at: m.at, given: m.given, words: m.words, quiet: true, built: true }
      : { words: '' };
    if (m) W.remove(m.id, true);
    const r = W.make(p, code, o);
    if (r.error) {
      console.log('camp', p.id, r.error);
      if (m) W.make(p, m.code, o);
      return false;
    }
    p.camp = { ref, m: r.move.id, code: hash(r.move.code), at };
    if (!m) this.made(p, r.move);
    this.mark(p);
    return true;
  }
  // now and then: a lamp goes out, an old camp goes away
  sweep() {
    if (this.now() - this.round < ROUND) return;
    this.round = this.now();
    for (const p of this.W().players.values()) if (p.camp) this.draw(p, p.camp.ref);
  }
  // which task a camp on the screen belongs to
  of(u) {
    const p = u && this.W().players.get(u.p);
    return p && p.camp && p.camp.m === u.m ? p.camp.ref : '';
  }
}

module.exports = { Camps, look, LIT, GONE };
