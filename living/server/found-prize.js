// What a find brings, to the one who found it and to those who looked at it (found-way.js). The numbers are in laws.js, PRIZE.find.
//   ready   two of other houses say yes: a few coins, also for somebody who never brings it to GitHub
//   main    a keeper took it in: the rest of the coins
//   alive   somebody of another house found out the first thing, and a third one got the same: one field
//   solved  and a keeper has looked at the work: two fields, or four. Not for whoever solved it alone: they have the prize for solving
// A look at the find of somebody else brings three coins once it turns out that it was right: a yes when it was taken in or came alive, a no
// when the finder mended the words or took it back, a link to the answer when it is known by it. Only looks that were needed: a yes to
// something that was ready already is kind, and brings nothing.
// So rubbish brings next to nothing, and nobody gets anything for saying yes, or no, to everything.
//
// There is no second table: all of it stands with the player in p.won (prizes.js), and the fields come from there.
//   'find/r12': { n fields due, got, coins }   alive: { n, got, of: ['r12'] }   eyes: { n: 0, day, of how many on that day, all }
'use strict';
const { PRIZE } = require('./laws.js').L;
const { isFind } = require('./found-file.js');

const F = PRIZE.find;
const OVER = ['gone', 'closed'];

class FoundPrize {
  // o: Z the prizes, P() the problems, W() the world, placed(id) does the game know the house of this player, fame, mark(p), now
  constructor(o) {
    Object.assign(this, { placed: () => true, fame: null, mark: () => {}, now: Date.now }, o);
    this.open = null; // the finds where something is still to come
  }
  row(p, key, o) {
    const w = this.Z.won(p);
    if (!w[key]) w[key] = Object.assign({ n: 0, got: 0, at: this.now() }, o);
    return w[key];
  }
  finder(s) { return s.finder ? this.W().players.get(s.finder) : null; }

  // ---------- coins for the finder ----------
  // how many are theirs by now; gives what is new
  coins(r, p, due) {
    const e = this.row(p, 'find/' + r.id, { coins: 0 }), more = Math.max(0, due - e.coins);
    if (!more) return 0;
    e.coins = due;
    p.coins += more;
    this.mark(p);
    return more;
  }
  // it was taken into the main line just now (found-way.js, sweep)
  came(r, s) {
    const p = this.finder(s), eye = s.ayes[0];
    if (!p) return 0;
    if (this.fame) {
      this.fame.first(p, 'found');
      if (eye) this.fame.prob(p, 'found', r.id, eye.p);
    }
    return this.coins(r, p, F.coins);
  }

  // ---------- looks ----------
  // the looks that turned out to be right, as far as one can say it today
  right(r, s) {
    const out = [], card = s.card, looks = card ? [...s.looks.values()] : [];
    const till = r.main || r.live ? r.yes || r.main || 0 : 0;
    const yes = new Set((s.ayes || []).map((e) => e.p)), told = new Set((s.told || []).map((e) => e.p));
    for (const e of looks) {
      if (e.ok && yes.has(e.p) && e.at <= till) out.push(e);
      if (e.link && told.has(e.p) && s.state === 'known') out.push(e);
    }
    const mended = r.nays && ((card && s.fresh > r.no) || OVER.includes(s.state));
    if (mended) out.push(...r.ev.filter((e) => r.nays.includes(e.n)));
    return out.filter((e) => !e.paid && !e.off);
  }
  pay(r, e) {
    const p = this.P().who(e.p, e.at), day = new Date(this.now()).toISOString().slice(0, 10);
    if (!p) return true;
    const w = this.row(p, 'eyes', { day, of: 0, all: 0 });
    if (w.day !== day) Object.assign(w, { day, of: 0 });
    if (w.of >= F.looks) return false; // tomorrow
    w.of++;
    w.all++;
    e.paid = this.now();
    this.P().save(r, e);
    p.coins += F.look;
    this.mark(p);
    this.P().tell(p.id, { what: 'eyes', id: r.id, title: this.P().title(r), coins: F.look });
    return true;
  }

  // ---------- alive ----------
  // a result to a step of the card, from somebody who does not live with the finder, and a third house got the same
  lives(s) {
    const P = this.P(), far = (id) => this.placed(id) && !P.near(id, s.by);
    return s.results.some((x) => {
      const step = s.steps.find((t) => t.n === x.s);
      if (x.mark !== 'checked' || !['whole', 'half'].includes(x.kind)) return false;
      if (!step || !step.n || step.from || !P.who(x.p, x.at) || !far(x.p)) return false;
      return x.checks.some((c) => c.same && far(c.p) && !P.near(c.p, x.p));
    });
  }
  alive(r, s) {
    if (!r.live && this.lives(s)) {
      r.live = this.now();
      this.P().save(r);
    }
    const p = this.finder(s);
    if (!r.live || !r.main || !p) return;
    const w = this.row(p, 'alive', { of: [] });
    if (w.of.includes(r.id) || w.of.length >= F.alive) return;
    w.of.push(r.id);
    w.n = w.of.length;
    this.told(r, p, 'alive');
  }

  // ---------- solved ----------
  solved(r, s) {
    const p = this.finder(s), P = this.P(), K = P.keep[r.id] || {};
    if (!p || !r.main || this.Z.word(r, s) !== 'pay') return;
    const out = (Array.isArray(K.not) ? K.not : []).map(String);
    const team = this.Z.due(s, out).map(([id]) => id), others = team.some((id) => !P.near(id, s.by));
    if (!others || out.includes(p.id)) return;
    const w = this.row(p, 'find/' + r.id, { coins: 0 }), due = K.class === 'big' || K.new ? F.big : F.field;
    if (due <= w.n) return;
    w.n = due;
    this.told(r, p, 'paid', K.why);
  }
  // the fields that are due now, and one letter about it
  told(r, p, what, why) {
    const l = this.Z.give(p);
    this.mark(p);
    this.P().tell(p.id, { what, id: r.id, title: this.P().title(r), nos: l.map((f) => f.no), n: l.length, text: String(why || '').slice(0, 200) });
  }

  // ---------- when ----------
  // something changed at this problem, or some time went by. Gives true as long as something may still come
  settle(r) {
    if (!isFind(r)) return false;
    const s = this.P().state(r), p = this.finder(s);
    if (s.card) {
      const n = p && r.yes && !r.main ? this.coins(r, p, F.ready) : 0;
      if (n) this.P().tell(p.id, { what: 'ready', id: r.id, title: s.card.title, coins: n });
      this.alive(r, s);
      this.solved(r, s);
    }
    const l = this.right(r, s), wait = l.filter((e) => !this.pay(r, e)).length;
    if (r.nays && !wait && l.length) {
      delete r.nays;
      this.P().save(r);
    }
    if (this.open) this.open[wait || !this.over(r, s) ? 'add' : 'delete'](r.id);
    return true;
  }
  over(r, s) { return OVER.includes(s.state) || !!(r.land && s.state === 'solved'); }
  // once a minute: houses that became known since, looks of yesterday that had no room, the word of a keeper
  sweep() {
    const P = this.P();
    if (!this.open) this.open = new Set(P.all.keys());
    for (const id of [...this.open]) {
      const r = P.get(id);
      if (!r || !this.settle(r)) this.open.delete(id);
    }
  }
}

module.exports = { FoundPrize };
