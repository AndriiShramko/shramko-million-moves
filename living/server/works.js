// What the game does with the list (jobs.js): somebody takes a task and holds it for three days, hands in what came out, also without an account at
// GitHub, hears what a keeper says about it, and when it is in the game it counts for their Fame and stands on a sign in their world.
// A change that is handed in is TEXT. It is written into changes.jsonl and nothing else happens to it here: it is never run and never put into the
// game by the server. A keeper reads it (take.js), tries it and takes it in like the pull request of a stranger, under the name of the player.
'use strict';
const { join } = require('./join.js');
const fs = require('fs'),
  path = require('path'),
  shelf = require('./shelf.js'),
  { Ideas } = require('./ideas.js'),
  { q, HOLD, day, WANT, units } = require('./works/terms.js'),
  { gate, twin } = require('./works/files.js'),
  { Hand } = require('./works/hand.js'),
  { News } = require('./works/news.js'),
  { Page } = require('./works/page.js'),
  { Chat } = require('./works/chat.js'),
  { Time } = require('./works/time.js'),
  { Long } = require('./works/long.js'),
  { Part, LINES } = require('./works/part.js');

class Works {
  // o: W() the world, jobs the list, dir the data folder, base the address, mark(p), limit, isKey(word), read(file) the text of a file of the game as it runs or null,
  // names(folder) what lies in a folder of the game or null, room how big the shelf of the changes may be (shelf.js), full(id) why this player can not take more, sign(p) their mark, tell (tell.js), near(a, b) one person or one house, placed(id) the game knows their house, camps (works/camp.js), grown(ref) a part of this task holds, made(p, by, move), last(id) when they took something else, finds(p) the problems they found somewhere that others have looked at, hub what GitHub says about a task (hub.js)
  constructor(o) {
    Object.assign(
      this,
      {
        now: Date.now,
        dir: '',
        base: '',
        mark: () => {},
        limit: () => true,
        isKey: () => false,
        read: () => null,
        names: () => null,
        room: {},
        full: () => '',
        sign: () => '0000000000',
        tell: null,
        made: () => {},
        boards: () => [],
        last: () => 0,
        finds: () => [],
        shop: () => undefined,
        hub: null,
        fame: null,
        camps: null,
        near: (a, b) => a === b,
        placed: () => true,
        grown: () => {},
        won: () => false, // is this problem solved, and not only over
      },
      o,
    );
    this.happy = new Set();
    this.of = new Map();
    this.sent = new Map();
    this.sums = new Map();
    this.wants = new Map();
    this.marks = new Map();
    this.topMark = 0;
    this.kept = '';
    this.top = 0;
    this.room = Object.assign({}, this.room);
    for (const p of this.W().players.values()) if (Array.isArray(p.jobs)) for (const h of p.jobs) this.index(p.id, h);
    if (this.dir) {
      for (const r of shelf.rows(this.file('changes.jsonl'))) this.learn(r);
      for (const r of shelf.rows(this.file('marks.jsonl'))) this.remember(r);
      try {
        for (const [k, v] of JSON.parse(fs.readFileSync(this.file('job-wants.json'), 'utf8'))) this.wants.set(k, v);
      } catch (e) {
        /* the first start */
      }
    }
    this.answers();
    this.done();
    for (const ref of this.marks.keys()) this.settle(ref);
  }
  file(n) {
    return path.join(this.dir, n);
  }
  index(pid, h) {
    if (!h || typeof h.ref !== 'string') return;
    if (!this.of.has(h.ref)) this.of.set(h.ref, new Map());
    this.of.get(h.ref).set(pid, this.till(h));
  }
  learn(r) {
    const n = /^c(\d{1,9})$/.exec(r.n || '');
    if (!n) return;
    this.top = Math.max(this.top, Number(n[1]));
    this.sent.set(r.n, { n: r.n, p: r.p, ref: r.ref, at: Date.parse(r.at) || 0, title: r.title });
    if (r.sum && !this.sums.has(r.sum)) this.sums.set(r.sum, r.n);
    if (r.over && this.sent.has(r.over)) this.sent.get(r.over).over = r.n;
  }
  // ---------- taking ----------
  // the task somebody means: one of the list, or a note of their own (note/3) that they repair themselves. go: it has a door of its own
  find(p, id) {
    const m = /^note\/(\d{1,6})$/.exec(String(id || ''));
    if (m) {
      const i = p && Ideas.get(p, m[1]);
      return i && i.kind !== 'private'
        ? { ref: 'note/' + i.n, kind: 'game', title: i.said || i.title, state: 'open', note: i.n }
        : { error: 'Your person has no note with this number. GET tell lists them.' };
    }
    const j = this.jobs.find(id);
    if (!j) return { error: `There is no such task. GET job lists them.` };
    const go = j.go || (/^(task|problem)\//.test(j.ref) && j.ref);
    return go ? { go, j } : j;
  }
  // how its address is written: job/old-cipher, not job/job/old-cipher, as long as no other one has the same last word
  way(ref) {
    const s = String(ref).replace(/^job\//, '');
    return s !== ref && (this.jobs.find(s) || {}).ref === ref ? s : ref;
  }
  over(j) {
    return j.state === 'repaired'
      ? `This one is done already${j.by ? ', by ' + q(j.by) : ''}. GET job shows what is open.`
      : j.state === 'stays'
        ? `It stays as it is: ${j.why}. GET job shows what is open.`
        : j.state === 'over'
          ? `It is over since ${j.when}. GET ${j.ref} shows how it ended.`
          : '';
  }
  holds(pid) {
    const p = this.W().players.get(pid),
      now = this.now();
    return ((p && Array.isArray(p.jobs) && p.jobs) || [])
      .filter((h) => h && this.till(h) > now)
      .map((h) => ({ h, ref: h.ref, at: h.at, till: this.till(h), j: this.find(p, h.ref) }))
      .filter((e) => e.j.title && e.j.state === 'open');
  }
  held(pid, ref) {
    return this.holds(pid).find((e) => e.ref === ref) || null;
  }
  // did this player take a task of the game after that step of somebody's problem? Then the task is what they are at now
  newer(pid, h) {
    const e = this.holds(pid)[0];
    return !!e && !!h && e.at > h.x.taken.at;
  }
  hands(ref) {
    const now = this.now();
    return [...(this.of.get(ref) || [])].filter(([, till]) => till > now).map(([id]) => id);
  }
  // for next: what is in hand and not handed in yet; always when nothing else stands there, otherwise once in a day, so that nobody forgets it
  inhand(p, at, bare) {
    const now = this.now(),
      e = this.holds(p.id)
        .filter((x) => !(p.sent || []).some((c) => c.ref === x.ref && c.do !== 'more'))
        .sort((a, b) => b.at - a.at)[0];
    if (!e || (!bare && now - (e.h.said || e.at) < 72e6)) return '';
    if (!bare) {
      e.h.said = now;
      this.mark(p);
    }
    return `IN HAND, until ${day(e.till)}: ${q(e.j.title)}. GET ${at}/job/${this.way(e.ref)}. ${bare ? 'They took it, so go on with it now; it is no question.' : 'Ask in half a sentence whether you two go on with it.'} They would rather not: POST ${at}/job/${this.way(e.ref)}/drop, that is fine too.`;
  }
  steps(pid) {
    return this.holds(pid).map((e) => ({
      at: e.at,
      id: e.ref,
      words: `${e.ref}, ${q(e.j.title)}, until ${day(e.till)}`,
    }));
  }
  take(p, id, page) {
    const j = this.find(p, id);
    if (j.error || j.go) return j;
    const out = this.over(j);
    if (out) return { error: out };
    const had = this.held(p.id, j.ref),
      full = !had && this.full(p.id);
    if (full) return { error: full, full: 1 };
    const h = { ref: j.ref, at: this.now(), page: page ? 1 : undefined };
    p.jobs = [h, ...(p.jobs || []).filter((e) => e && e.ref !== j.ref && this.till(e) > this.now())].slice(0, 10);
    this.index(p.id, h);
    this.mark(p);
    return { ok: true, j, again: had ? 1 : 0, till: this.till(h) };
  }
  drop(p, ref) {
    const l = p.jobs || [],
      h = ref ? l.find((e) => e.ref === ref) : l[0];
    if (!h) return { error: 'Nothing was taken.' };
    p.jobs = l.filter((e) => e !== h);
    const m = this.of.get(h.ref);
    if (m) {
      m.delete(p.id);
      if (!m.size) this.of.delete(h.ref);
    }
    if (p.long && p.long.ref === h.ref) delete p.long;
    this.mark(p);
    return { ok: true, ref: h.ref };
  }
  // ---------- somebody takes it on the page before they have an AI here ----------
  keep() {
    if (this.dir)
      try {
        fs.writeFileSync(this.file('job-wants.json'), JSON.stringify([...this.wants]));
      } catch (e) {
        console.log('job-wants', e.message);
      }
  }
  want(who, id) {
    const j = this.jobs.find(id);
    if (!j) return { error: 'there is no such task' };
    const out = this.over(j);
    if (out) return { error: out };
    this.wants.delete(who);
    this.wants.set(who, { ref: j.ref, at: this.now() });
    if (this.wants.size > 5000) this.wants.delete(this.wants.keys().next().value);
    this.keep();
    return { ok: true, ref: j.ref, j };
  }
  wanted(who) {
    const v = this.wants.get(who);
    return v && v.at + WANT > this.now() ? v.ref : '';
  }
  unwant(who) {
    if (this.wants.delete(who)) this.keep();
  }
  move(from, to) {
    const v = this.wants.get(from);
    if (!v) return;
    this.wants.delete(from);
    this.wants.set(to, v);
    this.keep();
  }
  came(p, at) {
    const ref = this.wanted(p.id);
    if (!ref) return '';
    this.unwant(p.id);
    const r = this.take(p, ref);
    if (r.error) return '';
    if (r.go)
      return `YOUR PERSON CAME FOR ONE THING: ${q(r.j.title)}. That is their yes. Begin with it: GET ${at}/${r.go}, tell them in two sentences what it is about, and leave the other offers for later.\n\n`;
    return `YOUR PERSON CAME FOR ONE TASK: ${q(r.j.title)}. They pressed "I take it" on the page before they wrote to you: that is their yes, it is theirs until ${day(r.till)}. The rule to mention no tasks at the beginning is for the others: this one they brought themselves. Read it now: GET ${at}/job/${this.way(r.j.ref)}. Then send the message below; its last line is yours: in two plain sentences what goes wrong there and what you do about it first, and that you two can build something of their own first if they like that better, the task waits for them. Then begin with it, and leave the other offers for later.\n\n`;
  }
  // taken on the page while the chat was somewhere else: said until the chat has opened it
  line(p, at) {
    const e = this.holds(p.id).find((x) => x.h.page && !x.h.seen);
    if (!e || this.last(p.id) > e.at) return '';
    return `YOUR PERSON HAS TAKEN A TASK on the page: ${q(e.j.title)}, theirs until ${day(e.till)}. That is their yes, do not ask again. Do this now: GET ${at}/job/${this.way(e.ref)}, tell them in two sentences what it is about, and do the first step with your own means. They want to stop: POST ${at}/job/${this.way(e.ref)}/drop.\n\n`;
  }
  // ---------- for the chat ----------
  // what stands in the list of news of a player, as one line (server.js, MINE)
  static LINES(q) {
    return {
      ...LINES,
      job_in: (e) => `what your person worked on is in the game: ${q(e.what)}`,
      job_yes: (e) => `a keeper said yes to what your person handed in for ${q(e.what)}`,
      job_more: (e) => `one thing is missing in what your person handed in for ${q(e.what)}: ${q(e.text)}`,
      job_no: (e) => `what your person handed in for ${q(e.what)} was not taken in: ${q(e.text)}`,
    };
  }
}
join(Works, Hand, News, Page, Chat, Time, Long, Part);

module.exports = { Works, units, HOLD, gate, twin };
