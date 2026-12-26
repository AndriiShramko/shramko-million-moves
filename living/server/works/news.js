// What a keeper says about a change, and what follows from it: a line for the person, their Fame, a sign in their world.
// Methods of Works (../works.js): inside them `this` is the whole list and who is at it.
'use strict';
const fs = require('fs'),
  { text } = require('../laws.js'),
  { sign, spot } = require('../plaque.js'),
  { MANY, q, own, units } = require('./terms.js'),
  { hash } = require('./hand.js');

const News = {
  // ---------- what a keeper says: answers.json in the data folder, written by deploy/inbox.sh --answer: { "c17": { "do": "in" | "more" | "no", "why": "", "at": "2026-12-24" } } ----------
  answers() {
    if (!this.dir) return false;
    const f = this.file('answers.json');
    let t = 'none';
    try {
      t = String(fs.statSync(f).mtimeMs);
    } catch (e) {
      /* nobody has answered yet */
    }
    if (t === this.kept) return false;
    this.kept = t;
    let l = {};
    if (t !== 'none')
      try {
        l = JSON.parse(fs.readFileSync(f, 'utf8'));
      } catch (e) {
        console.log('answers.json', e.message);
        return false;
      }
    if (!l || typeof l !== 'object') return false;
    for (const [n, c] of this.sent) {
      const a = own(l, n) ? l[n] : null;
      if (!a || !['in', 'more', 'no'].includes(a.do)) continue;
      const why = text(a.why, 400);
      c.do = a.do;
      const p = this.W().players.get(c.p);
      if (!p) continue;
      let e = (p.sent || []).find((x) => x.n === n);
      if (!e) {
        if (c.over) continue;
        p.sent = [(e = { n, ref: c.ref, at: c.at }), ...(p.sent || [])].slice(0, MANY.kept);
      }
      if (e.do === a.do && (e.why || '') === why) continue;
      Object.assign(e, { do: a.do, why, told: 0 });
      this.W().folk.inbox(p, 'job_' + { in: 'yes', more: 'more', no: 'no' }[a.do], {
        id: c.ref,
        what: c.title || c.ref,
        text: why,
      });
      this.mark(p);
    }
    return true;
  },
  // what is in the game now, by the list itself: "state": "repaired" with "player". Read at every start, so what is taken back is taken back here too
  done() {
    const by = new Map();
    for (const j of this.jobs.all())
      if (j.state === 'repaired' && j.player) {
        if (!by.has(j.player)) by.set(j.player, []);
        by.get(j.player).push(j);
      }
    for (const p of this.W().players.values()) {
      const l = by.get(p.id) || [],
        had = p.works || {};
      if (!l.length && !p.works) continue;
      const now = {};
      for (const j of l) {
        now[j.ref] = had[j.ref] || { at: this.now() };
        now[j.ref].size = j.size || 0;
        if (!had[j.ref]) {
          this.W().folk.inbox(p, 'job_in', { id: j.ref, what: j.title });
          if (this.fame) this.fame.first(p, 'given');
        }
      }
      const f = units(l.map((j) => j.size || 0));
      if (JSON.stringify(now) !== JSON.stringify(had) || p.fixed !== f) {
        p.works = now;
        p.fixed = f;
        this.mark(p);
      }
    }
  },
  // for next (path.js): each thing once, the best first
  news(p) {
    const out = this.found(p),
      fresh = Object.entries(p.works || {})
        .filter(([, w]) => !w.told)
        .map(([ref, w]) => [this.jobs.get(ref), w])
        .filter(([j]) => j);
    if (fresh.length) {
      for (const [, w] of fresh) w.told = 1;
      const at = this.plaque(p);
      this.mark(p);
      this.happy.add(p.id);
      out.push(
        `What your person worked on is IN THE GAME: ${fresh.map(([j]) => q(j.title)).join(', ')}. A keeper has checked it, and from now on everybody who plays has it. Tell them this first of all, as a feast: "Your change is in. Everybody in the world sees it from today." It counts for their Fame (Author).${at ? ` A sign with their name and what they did stands in their world now, at ${at[0]},${at[1]} (its words are English, say what they mean): offer to walk there and look. They see it on their page, ${this.base}/world/ .` : ''}`,
      );
    }
    if (p.partNew) {
      const ref = p.partNew;
      delete p.partNew;
      this.mark(p);
      this.happy.add(p.id);
      out.push(
        `Somebody else has got the same as your person in the long work on ${q((this.jobs.get(ref) || {}).title || ref)}, and a keeper has read it: THAT PART HOLDS. Tell them so, as a feast, in one line: it is a floor with their name in the town of the solved ones, and coins came for it. Whoever goes on builds on it.`,
      );
    }
    for (const e of p.sent || []) {
      if (!e.do || e.told || out.length > 2) continue;
      e.told = 1;
      this.mark(p);
      const c = this.sent.get(e.n) || {},
        it = q(c.title || e.ref);
      if (e.do === 'in' && own(p.works, e.ref)) continue; /* the better news was said just now */
      out.push(
        e.do === 'in'
          ? `A keeper of the game has read and tried what your person handed in for ${it} and said yes${e.why ? ': ' + q(e.why) : ''}. It comes to everybody with the next version of the game. Tell them so, warmly.`
          : e.do === 'more'
            ? `A keeper of the game has looked at what your person handed in for ${it}. One thing is still missing: ${q(e.why)}. That is good news, it is nearly there. Say what is missing in their words and offer to finish it now: GET job/${this.way(e.ref)}, then send the whole change anew.`
            : `A keeper of the game has looked at what your person handed in for ${it} and did not take it in: ${q(e.why)}. Say it kindly and honestly, with the reason: the work was read by a person, and what they learned stays. Offer another task only if they ask.`,
      );
    }
    return out;
  },
  // the good news of news() were said in this very answer: nothing else goes in front of them (server.js, topped)
  glad(p) {
    return this.happy.delete(p.id);
  },
  // a problem that they found somewhere, and others have looked at it: said once, and their name for it stands on the sign. What else it brings: found-prize.js
  found(p) {
    const l = this.finds(p),
      had = p.finds || {},
      fresh = l.filter((s) => !own(had, s.id));
    if (!fresh.length) return [];
    p.finds = Object.assign({}, ...l.map((s) => ({ [s.id]: 1 })));
    const at = this.plaque(p);
    this.mark(p);
    return [
      `Two players from elsewhere have looked at what your person found, and both say that it is a good one: ${fresh.map((s) => `${q(s.title)} (${s.id})`).join(', ')}. It stands with the open problems of everybody now. Tell them so in one warm sentence.${at ? ` A sign in their world says that they brought it: offer to go and look at it on their page. For you: it stands at ${at[0]},${at[1]}, and its words are English, say what they mean.` : ''}`,
    ];
  },
  // the sign in their world: an ordinary thing of theirs that the game made. One for all of it; what they changed or took away stays as they want it
  plaque(p) {
    const W = this.W(),
      l = Object.keys(p.works || {})
        .map((r) => this.jobs.get(r))
        .filter(Boolean)
        .sort((a, b) => (b.size || 0) - (a.size || 0) || String(b.when).localeCompare(String(a.when))),
      s = p.plaque,
      m = s && W.moves.get(s.m),
      what = [...l.map((j) => j.title), ...this.finds(p).map((e) => 'Brought: ' + e.title)];
    if (!what.length) return null;
    if (m && hash(m.code) !== s.code) return null;
    const xz = s && m ? s.at : spot(W, p),
      code = sign(p.name, what, xz),
      o = m
        ? {
            id: m.id,
            ord: m.ord,
            at: m.at,
            given: m.given,
            words: m.words,
            cut: m.cut,
            tints: m.tints,
            quiet: true,
            built: true,
          }
        : { words: '' };
    if (m) W.remove(m.id, true);
    const r = W.make(p, code, o);
    if (r.error) {
      console.log('sign', p.id, r.error);
      if (m) W.make(p, m.code, o);
      return null;
    }
    p.plaque = { m: r.move.id, code: hash(r.move.code), at: xz };
    if (!m) this.made(p, '', r.move);
    const h = W.home(p);
    return [h[0] + xz[0], h[1] + xz[1]].map(Math.round);
  },
};

module.exports = { News };
