// The list as plain data: for the page of the game, and for the robot that writes on GitHub (../issues.js).
// Methods of Works (../works.js): inside them `this` is the whole list and who is at it.
'use strict';
const { cut } = require('../jobs.js'),
  { HOLD, WAIT, day } = require('./terms.js'),
  { timeOf } = require('./time.js');

const Page = {
  // ---------- for the robot that writes on GitHub (issues.js): numbers of the list, one word and a day, nobody's name ----------
  state() {
    const out = {},
      now = this.now();
    for (const j of this.jobs.all())
      if (j.state === 'over') out[j.ref] = { s: 'over', day: j.when, ...(this.won(j.ref) && { won: 1 }) };
    const open = (r) => {
      const j = this.jobs.get(r);
      return !!j && j.state === 'open';
    };
    for (const [ref, m] of this.of) {
      const l = [...m.values()].filter((till) => till > now);
      if (l.length && open(ref)) out[ref] = { s: 'hands', day: day(Math.max(...l)) };
    }
    for (const c of this.sent.values())
      if (!c.over && (c.do === 'in' || (!c.do && c.at + WAIT > now)) && open(c.ref))
        out[c.ref] = { s: 'sent', day: day(c.at) };
    return { jobs: out };
  },
  // is this mark the one of this player: asked by the program of the keeper (accept.js). It says yes or no, never whose it is
  proof(id, code) {
    const p = typeof id === 'string' && this.W().players.get(id);
    return !!p && !p.guest && /^[0-9a-f]{10}$/.test(String(code)) && this.sign(p) === code;
  },
  mark_(p, ref) {
    return `smm:${ref} player ${p.id} code ${this.sign(p)}`;
  },
  // ---------- for the page: plain data, drawn as text ----------
  issue(j) {
    return j.issue || (this.hub && this.hub.issue(j.ref)) || 0;
  },
  row(j, p) {
    const c = p && (p.sent || []).find((e) => e.ref === j.ref && e.do !== 'no');
    return {
      ref: j.ref,
      kind: j.kind,
      title: j.title,
      what: cut(j.what, 300),
      minutes: j.minutes,
      time: timeOf(j.minutes),
      hard: j.hard,
      field: j.field,
      door: j.door,
      hands: this.hands(j.ref).length,
      mine: p && this.held(p.id, j.ref) ? 1 : undefined,
      sent: c ? c.do || 'wait' : undefined,
      state: j.state,
      by: j.by,
      when: j.when,
      said: j.said,
      issue: this.issue(j) || undefined,
      there: (this.hub && this.hub.sent(j.ref)) || undefined,
    };
  },
  card(id, p) {
    const j = this.jobs.find(id);
    if (!j) return null;
    const h = p && this.held(p.id, j.ref);
    return Object.assign(this.row(j, p), {
      what: j.what,
      game: j.game ? 1 : undefined,
      first: j.first,
      done: j.done,
      who: j.who,
      judge: j.judge,
      source: j.source,
      licence: j.licence,
      looked: j.looked,
      since: j.since,
      to: j.to,
      why: j.why,
      till: h ? h.till : undefined,
      marks: this.steps_(j.ref, p && p.id),
    });
  },
  // easy ones first, and among them one of every field before the second of one: ten riddles of numbers in a row tell somebody who likes music that nothing is there for them
  sorted() {
    const H = { easy: 0, middle: 1, hard: 2 },
      n = new Map(),
      l = this.jobs
        .all()
        .filter((j) => j.state === 'open')
        .sort((a, b) => H[a.hard] - H[b.hard] || a.minutes - b.minutes)
        .map((j) => {
          const k = j.hard + j.field,
            i = j.field ? n.get(k) || 0 : 0;
          n.set(k, i + 1);
          return [i, j];
        });
    return l.sort((a, b) => H[a[1].hard] - H[b[1].hard] || a[0] - b[0]).map((e) => e[1]);
  },
  finished() {
    return this.jobs
      .all()
      .filter((j) => j.state === 'repaired')
      .sort((a, b) => String(b.when).localeCompare(String(a.when)));
  },
  // boards: what the boards of the workshop show, the first one first (workshop.js); shop: where it stands, so that the page can lead there
  // time: only the tasks of this size (time.js); times: how many wait for each size
  list(p, time) {
    const l = this.sorted();
    return {
      list: l
        .filter((j) => !time || timeOf(j.minutes) === time)
        .slice(0, 200)
        .map((j) => this.row(j, p)),
      times: this.times(l),
      done: this.finished()
        .slice(0, 20)
        .map((j) => this.row(j, p)),
      boards: this.boards(),
      shop: this.shop(),
    };
  },
  mine(p) {
    const l = this.holds(p.id).map((e) => ({ ref: e.ref, title: e.j.title, said: e.j.said, till: e.till }));
    return l.length ? l : null;
  },
  // who: the player, or the claim of a page whose chat has not come yet
  choose(who, p, id, leave) {
    if (leave) {
      if (p) this.drop(p, (this.jobs.find(id) || { ref: id }).ref);
      else this.unwant(who);
      return { ok: true };
    }
    const r = p ? this.take(p, id, 1) : this.want(who, id);
    return r.error
      ? { error: r.error, code: 409 }
      : r.go
        ? { ok: true, go: r.go }
        : { ok: true, job: r.j.ref, till: r.till };
  },
  // an easy one that this player has never had in hand, for the one offer that next makes (path.js)
  offer(p) {
    const had = new Set([...(p.jobs || []), ...(p.sent || [])].map((e) => e.ref));
    return (
      this.sorted().find(
        (j) => j.kind === 'game' && j.hard === 'easy' && !had.has(j.ref) && !(p.helped || {})[j.ref.slice(6)],
      ) || null
    );
  },
  // the text that goes with a pull request, with the mark at its end
  text(p, j) {
    return `${j.title}\n\n${j.what}\n\nIt is done when: ${j.done}\n\n${this.mark_(p, j.ref)}\n`;
  },
  file_(p, id) {
    const j = this.jobs.find(id);
    return j ? this.text(p, j) : '';
  },
};

module.exports = { Page };
