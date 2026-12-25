// The way of a problem that a player found somewhere: from the card to a file in the open repository, without a keeper doing the work.
//   look   two players of two other houses look at it, only those count whose house the game knows
//   ready  both say yes: the finder brings it in, one file in a pull request from their own account (found-file.js)
//   main   a keeper took the file into the main line, from there the world knows it (main())
//   back   something is missing: it lies with the finder, with the reason, and can be sent anew
// What never got a number, because the program refused it, stays with the finder as a draft. Nothing that somebody worked on is lost.
// The laws of a problem itself (steps, results, who judges) are in problems.js, the sentences for a chat in desk.js.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const F = require('./found-file.js');
const { REPO } = require('./library.js');
const { hint, shut } = require('./found-words.js');

const DAY = 864e5;
const WAIT = 2; // so many of one player wait for a look at a time
const ROW = 3; // so many refused one after the other, and there is a pause
const PAUSE = 7 * DAY;
const HOUSES = 3; // so many houses have to have said no
const DRAFTS = 5;
const DRAFT = 8000; // letters of one draft
const MANY = 5000; // files that are read from the main line at most
const SAID = 160; // letters of a look that a keeper reads
const QUICK = 5 * 60e3; // nobody opens the page and thinks about it so fast
const FITS = 6000; // a longer address does not open on GitHub

class FoundWay {
  // o: P() the problems, W() the world, placed(id) does the game know the house of this player, hand() the numbers of the keepers,
  // dir the folder problems/ beside the game, file what the reader of the main line writes (api/finds.py), clean(s) takes keys out of a text,
  // mark(p) this player changed, now
  constructor(o) {
    const none = { placed: () => true, hand: () => new Set(), clean: (s) => s, mark: () => {}, now: Date.now };
    Object.assign(this, none, { dir: '', file: '' }, o);
    this.prize = null; // what a find brings (found-prize.js)
    this.merged = new Map();
    this.shipped = this.lying();
    this.seen = null;
    this.read();
  }

  // ---------- who may look ----------
  // Of all looks at a find these count: a keeper; or one for each house, never the house of the finder, and only a house that the game knows.
  // As long as nobody knows where the finder lives, nobody can say who lives elsewhere: then only a keeper counts. It is asked anew every
  // time: two players who turn out to live together later are one house from then on
  judges(s, looks) {
    const P = this.P(),
      hand = this.hand(),
      out = [];
    const strange = !!s.finder && !this.placed(s.finder);
    for (const e of looks) {
      if (!hand.has(e.p)) {
        if (strange || !(e.house || this.placed(e.p))) continue;
        if (s.by && P.near(s.by, e.p)) continue;
        if (out.some((x) => P.near(x.p, e.p))) continue;
      }
      out.push(e);
    }
    return out;
  }

  // ---------- where a find stands ----------
  stage(s) {
    if (!s || !s.card || !s.card.found) return '';
    if (this.merged.has(s.id)) return 'main';
    if (s.state === 'open' || (s.state === 'sleeping' && s.good)) return 'ready';
    if (s.state === 'new' || s.state === 'sleeping') return 'look';
    return s.state === 'back' ? 'back' : 'over';
  }
  // nothing is changed behind the back of those who said yes. Its words are in the main line: then they stay, in every language. Two have said
  // yes: another language or the own sentence is new to them, so the finder says first that the looks may begin anew. Gives the reason, or ''
  shut(s, o) {
    const at = this.stage(s),
      sent = Object.keys(o || {}).filter((k) => k !== 'anew');
    if (at === 'main') return shut.main(s);
    const extra = sent.length > 0 && sent.every((k) => k === 'words' || k === 'own');
    return at === 'ready' && extra && o.anew !== true ? shut.ready(s) : '';
  }
  hint(s, at) {
    return hint(this.stage(s), s, at);
  }
  // was this look one that the find waited for? a: what Problems.look gave
  waits(a) {
    return a.was === 'new' && !a.e.off;
  }
  // for the check on GitHub and the keeper, who know no key and ask with the number and the code that stand in the file
  // (GET /api/world/found?id=r12&code=...). yours: is it the code of this find? The code itself is never told. sum: the words and who found
  // them, as the game wrote the file, said: what those wrote whose look counts, own and tongues: what else the page of the game shows and is
  // not in the file, doubts: what a person should think about. No name in it
  fact(id, code) {
    const r = this.P().get(id),
      s = r && this.P().state(r),
      stage = this.stage(s);
    if (!stage) return null;
    const g = r.gift,
      said = s.ayes.map((e) => this.clean(String(e.why || '')).slice(0, SAID));
    return {
      id: r.id,
      stage,
      ready: stage === 'ready' || stage === 'main',
      looks: s.yes,
      yours: !!g && g.code === code,
      sum: g ? F.sum(s.card, { id: s.finder, name: g.name }) : '',
      said,
      own: s.card.own || '',
      tongues: Object.keys(s.card.words || {}),
      doubts: this.doubts(r, s, s.ayes),
    };
  }
  // nothing of it is forbidden, all of it is how somebody would do it who says yes to their own find
  doubts(r, s, yes) {
    const W = this.W(),
      P = this.P(),
      out = [],
      brought = r.ev.find((e) => e.k === 'brought'),
      l = this.verdicts(s.finder);
    const young = yes.filter((e) => {
      const p = W.players.get(e.p);
      return !p || e.at - (p.since || 0) < DAY;
    }).length;
    const back = yes.filter(
      (e) =>
        (P.of.get(e.p) || new Set()).size &&
        [...P.of.get(e.p)].some((x) => {
          const t = P.state(P.all.get(x));
          return t.by === e.p && t.looks.has(s.finder);
        }),
    ).length;
    if (young) out.push(`${young} of those who said yes ${young > 1 ? 'were' : 'was'} new in the game on that day`);
    if (brought && yes.some((e) => e.at - brought.at < QUICK)) out.push('a yes came within five minutes');
    if (back) out.push('the finder has looked at a find of theirs too');
    if (yes.some((e) => !e.why)) out.push('a yes came without a word');
    if (l.length && !l[0].ok) out.push('the last one of this finder was not taken');
    if (s.told.length)
      out.push(
        `${says(s.told.length)} it is solved already, on ${[...new Set(s.told.map((e) => e.link.host))].join(' and ')}`,
      );
    if (s.nays.length) out.push(`${says(s.nays.length)} no: ${this.clean(s.why).slice(0, SAID)}`);
    const pairs = this.pairs(s, yes);
    if (pairs > 1) out.push(`the same two said yes together to ${pairs} finds`);
    return out;
  }
  // to how many finds of this player the same two (or more) said yes together, this one counted
  pairs(s, yes) {
    const P = this.P(),
      who = yes.map((e) => e.p);
    if (who.length < 2) return 0;
    return [...(P.of.get(s.finder) || [])].filter((id) => {
      const t = P.state(P.all.get(id));
      return (
        t.card && t.card.found && t.finder === s.finder && who.filter((p) => t.ayes.some((e) => e.p === p)).length > 1
      );
    }).length;
  }

  // ---------- how many at a time ----------
  // every find of this player that others judged, the last word first: { r, at, ok }. Also those that were taken back afterwards
  verdicts(pid) {
    const P = this.P(),
      out = [];
    for (const id of P.of.get(pid) || []) {
      const r = P.all.get(id),
        e = r.ev.find((x) => x.k === 'brought');
      if (!e || e.p !== pid || !e.card.found || !(r.yes || r.no)) continue;
      out.push({ r, at: Math.max(r.yes || 0, r.no || 0), ok: (r.yes || 0) >= (r.no || 0) });
    }
    return out.sort((a, b) => b.at - a.at);
  }
  // was it a keeper who sent them back, or at least three houses? Two people who say no to everything hold up nobody
  fair(row) {
    const P = this.P(),
      hand = this.hand(),
      who = [];
    for (const { r } of row) {
      if ((P.keep[r.id] || {}).do === 'back') return true;
      for (const e of r.ev) {
        if (!(r.noes || []).includes(e.n)) continue;
        if (hand.has(e.p)) return true;
        if (!who.some((p) => P.near(p, e.p))) who.push(e.p);
      }
    }
    return who.length >= HOUSES;
  }
  // until when this player rests from finding: three in a row were not taken. 0: no pause
  rests(pid) {
    const l = this.verdicts(pid),
      good = l.findIndex((v) => v.ok),
      row = good < 0 ? l : l.slice(0, good);
    if (row.length < ROW || !this.fair(row)) return 0;
    const till = l[0].at + PAUSE;
    return till > this.now() ? till : 0;
  }
  // may this player bring another one? The reason in words, or ''
  full(pid) {
    const day = (t) => new Date(t).toISOString().slice(0, 10),
      rests = this.rests(pid);
    if (rests)
      return `The last three that they found were not taken, so finding rests until ${day(rests)}. Everything else goes on: a step on one of the open ones helps just as much, and shows what a good one looks like.`;
    const wait = this.P()
      .mine(pid)
      .filter((s) => ['look', 'back'].includes(this.stage(s)));
    if (wait.length < WAIT) return '';
    const names = wait.map((s) => `${s.id} ${JSON.stringify(s.card.title)}`).join(', ');
    return `Two that they found wait already: ${names}. When others have looked at them, the next one is welcome. A first small step on one of them helps more now.`;
  }
  // something happened at a problem (Problems, changed)
  changed(r) {
    this.judged(r);
    if (this.prize) this.prize.settle(r);
  }
  // was it judged just now?
  judged(r) {
    // the look of somebody who leaves the game later goes on to count
    for (const e of r.ev)
      if (e.k === 'look' && !e.house && this.placed(e.p)) {
        e.house = 1;
        this.P().save(r, e);
      }
    const s = this.P().state(r),
      word = !s.card || !s.card.found ? '' : s.state === 'back' ? 'no' : this.stage(s) === 'ready' ? 'yes' : '';
    if (r.word === word || (!word && !r.word)) return;
    r.word = word;
    if (word) r[word] = this.now();
    // whose no it was: they hear it when the finder mends the words (found-prize.js), and do not send it back alone once more (votes.js)
    if (word === 'no') r.noes = [...new Set([...(r.noes || []), ...s.nays.map((e) => e.n)])];
    this.P().save(r);
  }

  // ---------- drafts: what the program refused ----------
  drafts(p) {
    return p.drafts || [];
  }
  // o: what was sent, why: what is wrong with it. Gives the draft or null (nothing in it, or no room: then the answer says so)
  keep(p, o, why) {
    const card = Object.assign({}, o);
    delete card.draft;
    const raw = this.clean(JSON.stringify(card));
    if (raw.length < 30 || raw.length > DRAFT) return null;
    let clean;
    try {
      clean = JSON.parse(raw);
    } catch (e) {
      return null;
    }
    const l = this.drafts(p),
      old = l.find((d) => d.n === Number(o.draft)) || l.find((d) => same(d.card, clean));
    if (!old && l.length >= DRAFTS) return null;
    const n = old ? old.n : l.reduce((m, d) => Math.max(m, d.n), 0) + 1,
      d = { n, at: this.now(), why: String(why).slice(0, 600), card: clean };
    p.drafts = [d, ...l.filter((x) => x !== old)];
    this.mark(p);
    return d;
  }
  // a card that goes on from a draft: what lies there, and over it what was sent now
  resume(p, o) {
    const d = o && o.draft !== undefined && this.drafts(p).find((x) => x.n === Number(o.draft));
    if (!d) return o;
    return Object.assign({}, d.card, o);
  }
  drop(p, n) {
    const l = this.drafts(p),
      rest = l.filter((d) => d.n !== Number(n));
    if (rest.length === l.length) return false;
    p.drafts = rest.length ? rest : undefined;
    this.mark(p);
    return true;
  }

  // ---------- the file for GitHub ----------
  // the same shape as the gift of a card or a result (folder.js), so that the page with the steps and the commands know it
  gift(p, s) {
    const at = `${F.FOLDER}/${s.id}.json`,
      { code, name } = this.signed(p, s.id),
      file = F.write(s.id, s.card, { id: p.id, name, mark: code });
    const bare = `${REPO}/new/main?filename=${encodeURIComponent(at)}`,
      whole = `${bare}&value=${encodeURIComponent(file)}`,
      fits = whole.length <= FITS;
    const done = this.stage(s) === 'main' ? `${REPO}/blob/main/${at}` : undefined;
    return {
      problem: s.id,
      found: 1,
      title: s.card.title,
      dir: F.FOLDER,
      path: at,
      file,
      fits,
      link: fits ? whole : bare,
      licence: F.LICENCE,
      done,
    };
  }

  // the code of this find, made once, and the name that the finder had when they took the file: both are asked again on GitHub (fact)
  signed(p, id) {
    const P = this.P(),
      r = P.get(id),
      name = F.called(p.name),
      g = r.gift;
    if (g && g.name === name) return g;
    r.gift = { code: g ? g.code : crypto.randomBytes(5).toString('hex'), name };
    P.save(r);
    return r.gift;
  }

  // ---------- the main line ----------
  // the files that came with this version of the game
  lying() {
    const out = {},
      dir = this.dir && path.join(this.dir, 'found');
    if (!dir || !fs.existsSync(dir)) return out;
    for (const f of fs.readdirSync(dir).slice(0, MANY)) if (F.NAME.test(f)) out[f] = fs.readFileSync(path.join(dir, f));
    return out;
  }
  // and those that the reader fetched since, written by it into one file: { "at": 1790000000, "files": { "r12.json": "..." } }.
  // Each one goes through the same gate as on its way in. A broken or missing file changes nothing: what was known stays known
  read() {
    let st = '';
    try {
      const x = fs.statSync(this.file);
      st = `${x.mtimeMs}:${x.size}`;
    } catch (e) {
      /* the reader has not written yet */
    }
    if (st === this.seen) return false;
    let fresh = {};
    if (st) {
      try {
        fresh = JSON.parse(fs.readFileSync(this.file, 'utf8')).files || {};
      } catch (e) {
        console.log('found.json', e.message);
        return false;
      }
    }
    this.seen = st;
    const now = new Map();
    for (const [name, raw] of [...Object.entries(this.shipped), ...Object.entries(fresh)].slice(0, 2 * MANY)) {
      const f = F.read(name, raw);
      if (f.error) console.log('found', JSON.stringify(name.slice(0, 40)), f.error);
      else now.set(f.id, f);
    }
    this.merged = now;
    return true;
  }
  // every minute: has somebody whose look waited opened the page since? What came into the main line? Its finder hears it once
  sweep() {
    this.read();
    const P = this.P();
    for (const r of P.all.values()) if (!r.word && !r.main && F.isFind(r)) this.judged(r);
    for (const id of this.merged.keys()) {
      const r = P.get(id);
      if (!r || r.main) continue;
      const s = P.state(r);
      if (!s.card || !s.card.found) continue;
      r.main = this.now();
      P.save(r);
      const coins = (this.prize && this.prize.came(r, s)) || undefined;
      if (s.finder) P.tell(s.finder, { what: 'main', id, title: s.card.title, coins });
      P.changed(r, null);
    }
    if (this.prize) this.prize.sweep();
  }
}
const says = (n) => (n === 1 ? '1 who looked says' : `${n} who looked say`);
// two drafts of the same thing: the same page or the same title
const key = (c) => [
  String((c.found || {}).link || c.found || ''),
  String(c.title || '')
    .toLowerCase()
    .trim(),
];
const same = (a, b) => {
  const x = key(a),
    y = key(b);
  return (!!x[0] && x[0] === y[0]) || (!!x[1] && x[1] === y[1]);
};

module.exports = { FoundWay, WAIT, ROW, PAUSE, DRAFTS };
