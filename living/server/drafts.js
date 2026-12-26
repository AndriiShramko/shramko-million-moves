// "My drafts": a move that was refused is not lost. It lies here with the reason, at most two weeks, and is taken up again with make?draft=3, as it is or
// repaired. Rows a:PLAYER:NUMBER of the save hold the code; in the memory is only a note of each. Drafts share the ceiling of all text of their player
// (stock.js) and stand behind what is built: when there is no room, the oldest goes.
// Beside them stands what an AI says is still missing of a wish (make with left). Both are what next begins with: the talk broke off, another AI goes on (stopped).
'use strict';
const { text } = require('./laws.js'),
  { q, ago, some } = require('./say.js');
const DAY = 864e5,
  AGE = 14 * DAY,
  MOST = 10, // drafts of one player
  EACH = 124000, // signs of code; the door takes no more either (doors/http.js)
  ALL = 2e7; // bytes of all players together
// the name a move gives itself, read out of code that may not run
const nameIn = (code) => text((/\bname\s*:\s*(['"`])([^\n]{1,60}?)\1/.exec(code) || [])[2] || '', 60);
const low = (s) =>
    String(s || '')
      .trim()
      .toLowerCase(),
  bare = (code) =>
    String(code || '')
      .replace(/\r\n/g, '\n')
      .trim();

class Drafts {
  // stock: what the text of all moves weighs
  constructor({ db, stock, now = Date.now }) {
    this.db = db;
    this.stock = stock;
    this.now = now;
    this.of = new Map(); // player -> notes { n, at, name, why, size, replace }, the oldest first
    this.all = 0;
  }
  load() {
    for (const k of this.db.keys('a:')) {
      const e = this.db.get(k);
      if (e) this.add(k.split(':')[1], e, this.db.at.get(k).l);
    }
    for (const l of this.of.values()) l.sort((a, b) => a.n - b.n);
    return this;
  }
  add(pid, { n, at, name, why, replace }, size) {
    if (!this.of.has(pid)) this.of.set(pid, []);
    this.of.get(pid).push({ n, at, name, why, replace, size });
    this.all += size;
  }
  list(pid) {
    return this.of.get(pid) || [];
  }
  // the whole draft. It may still be on its way to the disk
  get(pid, id) {
    const e = this.list(pid).find((d) => d.n === Number(String(id).replace(/^d/, '')));
    if (!e) return null;
    const k = `a:${pid}:${e.n}`;
    for (const l of [this.db.todo, this.db.batch]) if (l && l.has(k)) return JSON.parse(l.get(k)[1]());
    return this.db.get(k);
  }
  drop(pid, n) {
    const l = this.list(pid),
      i = l.findIndex((e) => e.n === n);
    if (i < 0) return false;
    this.all -= l[i].size;
    l.splice(i, 1);
    if (!l.length) this.of.delete(pid);
    this.db.del(`a:${pid}:${n}`);
    return true;
  }
  // is there room for so many bytes more beside what this player has built
  fits(pid, size) {
    const mine = this.list(pid).reduce((n, e) => n + e.size, size);
    return this.all + size <= ALL && !this.stock.refuse(pid, mine, null, 0);
  }
  // the shelf of all is full: whoever has the most on it loses their oldest, so nobody who fills it takes a draft away from somebody else
  thin(pid, size) {
    const mine = this.list(pid).reduce((n, e) => n + e.size, size);
    while (this.all + size > ALL) {
      let most = '',
        n = mine;
      for (const [q, l] of this.of) {
        const sum = q === pid ? 0 : l.reduce((k, e) => k + e.size, 0);
        if (sum > n) [most, n] = [q, sum];
      }
      if (!most) return;
      this.drop(most, this.list(most)[0].n);
    }
  }
  // o: { code, why, w, by, words, replace, in, field, cut, tints }. The number of the draft, or 0 when there is no room for it
  keep(pid, o) {
    const code = bare(o.code);
    if (!code || code.length > EACH) return 0;
    const twin = this.list(pid).find(
        (e) => (o.replace && e.replace === o.replace) || (this.get(pid, e.n) || {}).code === code,
      ),
      n = twin ? twin.n : 1 + this.list(pid).reduce((m, e) => Math.max(m, e.n), 0),
      row = Object.assign({}, o, { n, at: this.now(), name: nameIn(code), why: text(o.why, 400), code }),
      s = JSON.stringify(row),
      size = Buffer.byteLength(s);
    if (twin) this.drop(pid, n);
    this.thin(pid, size);
    while (this.list(pid).length >= MOST || (this.list(pid).length && !this.fits(pid, size)))
      this.drop(pid, this.list(pid)[0].n);
    if (!this.fits(pid, size)) return 0;
    this.add(pid, row, size);
    this.list(pid).sort((a, b) => a.n - b.n);
    this.db.put(`a:${pid}:${n}`, n, () => (this.list(pid).some((e) => e.n === n) ? s : null));
    return n;
  }
  // something was built: the draft it came from is done, and so is one that wanted the same
  built(pid, { draft, replace, name, code }) {
    for (const e of [...this.list(pid)])
      if (
        `d${e.n}` === draft ||
        (replace && e.replace === replace) ||
        (name && low(e.name) === low(name)) ||
        (this.get(pid, e.n) || {}).code === bare(code)
      )
        this.drop(pid, e.n);
    while (this.list(pid).length && !this.fits(pid, 0)) this.drop(pid, this.list(pid)[0].n);
  }
  forget(pid) {
    for (const e of [...this.list(pid)]) this.drop(pid, e.n);
  }
  sweep() {
    for (const [pid, l] of [...this.of]) for (const e of [...l]) if (e.at + AGE <= this.now()) this.drop(pid, e.n);
  }

  // ---------- words for the chat ----------
  // what stands under a refusal
  said(n) {
    return n
      ? `\nNothing is lost: it lies in the drafts of your person as d${n}. Repair it and send it with draft ${n} (POST make?draft=${n}); with an empty code it is tried again as it is.`
      : '\nThere was no room to keep it as a draft, so keep the code yourself.';
  }
  row(e) {
    return `d${e.n} ${q(e.name || 'without a name')}, refused ${ago(e.at)}: ${q(text(e.why, 160))}`;
  }
  page(p) {
    const l = this.list(p.id);
    if (!l.length) return '';
    return `\n\nDRAFTS: ${some(l.length, 'move')} that could not be built, kept for two weeks:\n${l.map((e) => '- ' + this.row(e)).join('\n')}\nThe code of one: GET bin/d1 (bin with draft 1). Built again, repaired or as it is: POST make?draft=1. Thrown away: POST remove/d1.`;
  }
  code(p, id) {
    const d = this.get(p.id, id);
    return d
      ? `// draft d${d.n}, refused: ${text(d.why, 400).replace(/[\r\n\u2028\u2029]/g, ' ')}\n${d.code}`
      : 'NOT DONE. There is no such draft. GET bin lists them.';
  }
  // the beginning of next, or ''
  stopped(p) {
    const out = [],
      w = p.left && this.now() - p.left.at < AGE ? p.left : null,
      l = this.list(p.id);
    if (w)
      out.push(
        `- of a wish this is still missing (${ago(w.at)}): ${q(w.text)}. Is it built by now, or not wanted any more? next with done takes it off (GET next?done=1).`,
      );
    for (const e of l.slice(-2).reverse())
      out.push(
        `- ${this.row(e)}. bin with draft ${e.n} gives its code, make with draft ${e.n} builds it, remove d${e.n} forgets it.`,
      );
    return out.length
      ? `YOU STOPPED HERE. Say it to your person in half a sentence, and go on with it when they want that:\n${out.join('\n')}\n\n`
      : '';
  }
}
module.exports = { Drafts, AGE, MOST };
