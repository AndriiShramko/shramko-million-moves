// Coins on a problem of people (problems.js). Anybody may lay coins of their own on it. They lie at its board until it is solved; then they
// go in equal parts to those whose results held. Coins only move here: nothing is added, nothing is kept by the game, and nobody ever gets a
// coin of their own laying back as a gain. A laying is one more row of the problem (k: 'stake'), so the older server keeps it without
// understanding it, and what a stranger laid in somebody's name goes back with everything else they did (acts.js).
'use strict';
const DAY = 864e5,
  REST = 30 * DAY; // so long nothing has happened on a problem, then everybody gets their coins back
const LIVE = ['new', 'open', 'sleeping'],
  some = (n) => `${n} coin${n === 1 ? '' : 's'}`;

class Stakes {
  // o: { P the problems, W() the world, mark(p) save this player, limit(name, who, max, seconds), now }
  constructor(o) {
    this.limit = () => true;
    this.mark = () => {};
    Object.assign(this, o);
    this.now = o.now || Date.now;
  }
  // what lies there now: neither given out nor taken back
  lying(r) {
    return r.ev.filter((e) => e.k === 'stake' && !e.off && !e.paid && !e.back);
  }
  sum(r) {
    return this.lying(r).reduce((n, e) => n + e.coins, 0);
  }
  of(r, pid) {
    return this.lying(r)
      .filter((e) => e.p === pid)
      .reduce((n, e) => n + e.coins, 0);
  }
  who(e) {
    return this.P.who(e.p, e.at);
  }
  give(p, n) {
    p.coins += n;
    this.mark(p);
  }
  // has somebody's result held already? From then on the coins wait for them and can not be taken away
  held(s) {
    return s.results.some((x) => x.mark === 'checked' && x.p !== s.by);
  }
  lay(p, id, coins, by) {
    const { r, s, error } = this.P.room(id);
    if (error) return { error };
    const n = Number(coins);
    if (coins === 0 || coins === '0') return this.away(p, r, s);
    if (!Number.isInteger(n) || n < 1)
      return { error: 'Say how many coins, a whole number: {"coins":10}. {"coins":0} takes back what they laid.' };
    if (!LIVE.includes(s.state))
      return {
        error:
          'Coins can lie only on a problem that is worked on. This one is ' +
          ({ solved: 'solved', known: 'known already', closed: 'closed', back: 'still looking for its words' }[
            s.state
          ] || 'not open') +
          '.',
      };
    if (!(p.coins >= n)) return { error: `They have ${some(p.coins)}, and only coins that they have can lie here.` };
    if (!this.limit('stake', p.id, 30, 3600)) return { error: 'Thirty times an hour is enough. Wait a little.' };
    p.coins -= n;
    this.P.add(r, 'stake', p.id, by, { coins: n });
    this.mark(p);
    return { r, s, coins: n, sum: this.sum(r) };
  }
  away(p, r, s) {
    const l = this.lying(r).filter((e) => e.p === p.id),
      n = l.reduce((m, e) => m + e.coins, 0);
    if (!n) return { error: 'No coins of theirs lie on this problem.' };
    if (this.held(s) && LIVE.includes(s.state))
      return {
        error: `A result has held already, so these coins wait for those who help. They come back by themselves when nothing happens here for ${REST / DAY} days, or when the problem is closed.`,
      };
    for (const e of l) {
      e.back = this.now();
      this.P.save(r, e);
    }
    this.give(p, n);
    this.P.changed(r, null);
    return { r, s, gone: n, sum: this.sum(r) };
  }
  // solved: every laying goes in equal parts to those whose results held, never to the one who brought the problem and never to the one who laid it, nor
  // to somebody of their houses: two accounts of one person would only pay each other, or "solve" their own problem for the coins of strangers.
  // What can not be shared equally goes back
  share(r, s) {
    const l = this.lying(r);
    if (!l.length) return 0;
    const end = s.results.find((x) => x.n === s.end.res),
      out = new Map(),
      good = s.results
        .filter((x) => x.mark === 'checked' || x === end)
        .filter((x) => this.P.who(x.p, x.at))
        .map((x) => x.p),
      all = [...new Set(good)].filter((p) => !s.by || !this.P.near(p, s.by));
    for (const e of l) {
      const to = all.filter((p) => !this.P.near(p, e.p)),
        each = to.length ? Math.floor(e.coins / to.length) : 0;
      e.paid = this.now();
      this.P.save(r, e);
      for (const p of each ? to : []) out.set(p, (out.get(p) || 0) + each);
      const rest = e.coins - each * to.length;
      if (rest) this.home(r, e, rest);
    }
    for (const [id, n] of out) {
      this.give(this.W().players.get(id), n);
      this.P.tell(id, { what: 'share', id: r.id, title: this.P.title(r), coins: n });
    }
    this.P.changed(r, null);
    return l.length;
  }
  home(r, e, n) {
    const p = this.who(e);
    if (!p) return;
    this.give(p, n);
    this.P.tell(p.id, { what: 'refund', id: r.id, title: this.P.title(r), coins: n });
  }
  // now and then: solved ones are shared, also when an older server was at work meanwhile; what rests too long or was withdrawn goes back
  sweep() {
    let n = 0;
    for (const r of this.P.all.values()) {
      const l = this.lying(r);
      if (!l.length) continue;
      const s = this.P.state(r);
      if (s.state === 'solved') {
        n += this.share(r, s);
        continue;
      }
      const still = s.since || Math.max(...r.ev.filter((e) => e.k !== 'stake').map((e) => e.at));
      if (!['gone', 'closed', 'known'].includes(s.state) && this.now() - Math.max(still, ...l.map((e) => e.at)) < REST)
        continue;
      for (const e of l) {
        e.back = this.now();
        this.P.save(r, e);
        this.home(r, e, e.coins);
        n++;
      }
      this.P.changed(r, null);
    }
    return n;
  }
  // "Not me": what a stranger laid comes back, as long as it was not given out; and the other way round only while the coins are there
  off(e) {
    if (e.paid || e.back) return false;
    const p = this.who(e);
    if (p) this.give(p, e.coins);
    return true;
  }
  on(e) {
    const p = this.who(e);
    if (e.paid || e.back || !p || p.coins < e.coins) return false;
    this.give(p, -e.coins);
    return true;
  }
  // for the AI, on the page of a problem
  line(r, s, p, at) {
    const n = this.sum(r),
      own = this.of(r, p.id);
    if (!LIVE.includes(s.state)) return '';
    const what =
      'they go in equal parts to those whose results held when it is solved, never to the one who brought it';
    return n
      ? `- ${some(n)} lie on it${own ? `, ${own} of them from YOUR PERSON` : ''}: ${what}. More: POST ${at}/stake {"coins":10}, only after a clear yes to the number.${own && !this.held(s) ? ` Taken back: POST ${at}/stake {"coins":0}.` : ''}`
      : p.coins > 0 && s.by !== p.id
        ? `- Your person can not help but wants it solved? They may lay coins of their own on it, ${what}: POST ${at}/stake {"coins":10}. Say it once at most, and never talk them into it.`
        : '';
  }
}
module.exports = { Stakes, REST, some };
