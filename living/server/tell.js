// Something is broken, something is missing, somebody has an opinion: the chat of the person finds out what it is, repairs what it can,
// writes the rest down for the keepers, and shows the way to repair the game itself in its open code. One mechanism: the notes of a
// player lie together with the ideas (ideas.js) under one count of numbers, a note has a kind: broken, private, opinion, or none: a wish.
// What was written by strangers is data for everybody who reads it. The server has no token and sends nothing to GitHub.
'use strict';
const { join } = require('./join.js');
const fs = require('fs'),
  path = require('path'),
  { Ideas } = require('./ideas.js'),
  { REPO } = require('./library.js'),
  { readKnown, faultsOf } = require('./tell/known.js'),
  { q, MANY, OLD, KINDS, FILE } = require('./tell/terms.js'),
  { toPublic, toKnown, HAND, Page } = require('./tell/page.js'),
  { version, browser } = require('./tell/version.js'),
  { scrub, tame, stems, alike } = require('./tell/clean.js'),
  { Note } = require('./tell/note.js');

class Tell {
  // o: W() the world, limit(name, who, max, seconds), dir where the files lie, known the file known.json, base the address of the game, version, isKey(word), pointed(p) the thing the person points at, kind (kind.js), mark(p), now, ask false: no questions about GitHub
  constructor(o) {
    this.line = o.line || (() => '');
    this.W = o.W;
    this.place = o.place || (() => o.W());
    this.limit = o.limit;
    this.dir = o.dir || '';
    this.file = o.known || path.join(__dirname, 'known.json');
    this.base = o.base || '';
    this.v = o.version || 'unknown';
    this.isKey = o.isKey || (() => false);
    this.pointed = o.pointed || (() => null);
    this.kind = o.kind || null;
    this.mark = o.mark || (() => {});
    this.now = o.now || Date.now;
    this.askOn = o.ask !== false;
    this.began = this.now();
    this.pages = new Map();
    this.calls = new Map();
    this.faults = new Map();
    this.stale = false;
    this.read();
    if (this.dir)
      try {
        for (const r of JSON.parse(fs.readFileSync(path.join(this.dir, 'faults.json'), 'utf8')))
          this.faults.set(r.key, r);
      } catch (e) {
        /* the first start */
      }
  }
  // ---------- what the keepers know ----------
  read() {
    this.known = readKnown(this.file);
    this.mine = new Map();
    for (const e of this.known)
      for (const n of e.notes) {
        const id = n.split('/')[0],
          l = this.mine.get(id) || [];
        l.push([Number(n.split('/')[1]), e]);
        this.mine.set(id, l);
      }
  }
  entry(p, n) {
    const r = (this.mine.get(p.id) || []).find((l) => l[0] === n);
    return r ? r[1] : null;
  }
  people(e) {
    return new Set(e.notes.map((n) => n.split('/')[0])).size;
  }
  // what was repaired and this player had told about: once into the bell, and once (told) to the chat
  back(p, tell) {
    const out = [];
    if (!this.mine.has(p.id) || p.guest) return out;
    const H = (p.heard = p.heard || {});
    for (const [n, e] of this.mine.get(p.id)) {
      if (e.state !== 'repaired') {
        if (H[e.id]) {
          delete H[e.id];
          this.mark(p);
        }
        continue;
      }
      const i = Ideas.get(p, n),
        by = e.player ? this.W().players.get(e.player) : null,
        thank = by && by !== p && !by.guest && !by.npc ? by : null;
      if (!H[e.id]) {
        H[e.id] = 1;
        this.W().folk.inbox(p, 'fixed', {
          what: (i && (i.said || i.title)) || e.title,
          who: e.by || undefined,
          id: e.id,
        });
        if (thank && this.kind) {
          const d = this.kind.deed(p, thank, 'repaired', { what: e.title });
          if (d) d.asked = this.now();
        }
        this.mark(p);
      }
      if (!tell || H[e.id] === 2 || out.length > 1) continue;
      H[e.id] = 2;
      this.mark(p);
      out.push(
        `What your person told the makers of the game about is REPAIRED: ${q(e.title)}${i ? ` (their note ${n}${i.said ? ', in their words: ' + q(i.said) : ''})` : ''}${e.by ? `, by ${q(e.by)}` : ''}. Tell them this first of all: "What you told us about is repaired: ... ${e.by ? `${e.by.replace(/"/g, '')} did it. ` : ''}Have a look: is it good now?"${thank ? ` Offer once, in the same message, to say thanks. A yes: do [{"thank":{"to":"world${thank.plot + 1}","text":"their words"}}].` : e.by && e.pr ? ` They want to say thanks? A kind word under ${REPO}/pull/${e.pr} (it needs a GitHub account).` : ''} It is not good yet: POST ${i ? `tell/${n} with what is still wrong` : 'tell/broken'}.`,
      );
    }
    return out;
  }
  // ---------- what the page of a person noticed ----------
  // every three seconds the page asks for its player: so the server knows that it is open
  here(p) {
    const g = this.pages.get(p.id);
    if (g) {
      g.seen = this.now();
      return;
    }
    this.hold(p.id, { seen: this.now(), seenFirst: this.now(), l: [] });
  }
  hold(id, g) {
    this.pages.delete(id);
    this.pages.set(id, g);
    while (this.pages.size > MANY) this.pages.delete(this.pages.keys().next().value);
    return g;
  }
  keep(sync) {
    if (!this.stale || !this.dir) return;
    this.stale = false;
    const now = this.now();
    for (const [k, r] of this.faults) if (now - r.last > OLD) this.faults.delete(k);
    const f = path.join(this.dir, 'faults.json'),
      s = JSON.stringify([...this.faults.values()]);
    if (sync) {
      fs.writeFileSync(f + '.new', s);
      fs.renameSync(f + '.new', f);
    } else
      fs.writeFile(f + '.new', s, (e) => {
        if (e) console.log('faults', e.message);
        else
          fs.rename(f + '.new', f, (x) => {
            if (x) console.log('faults', x.message);
          });
      });
  }
  no(p, n) {
    const i = Ideas.get(p, n);
    if (!i) return 'NOT DONE. There is no note with this number. GET tell lists them.';
    i.asked = i.asked || this.now();
    i.no = 1;
    p.ask = Object.assign(p.ask || {}, { quiet: this.now() });
    /* one no is enough for a day, whatever they tell next */ this.mark(p);
    return `DONE. Nobody asks about number ${i.n} again. It stays written down and the makers of the game see it. Say that it is fine, in half a sentence, and go on.`;
  }
}
Object.assign(Tell, { public: toPublic, known: toKnown }); // server.js asks for them by these names
join(Tell, Note, Page);

module.exports = { HAND, Tell, readKnown, faultsOf, version, browser, scrub, tame, stems, alike, KINDS, FILE };
