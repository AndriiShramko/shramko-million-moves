// The AIs at work: how many, for how many players, how many requests, of which kind. An AI is one access of a player (access/people.js); how long
// it worked is counted with the player (stats.js, chat), from request to request without the silences of five minutes and more.
// These are methods of Stats; it takes them in.
'use strict';
const { inc, tally, dayOf, day } = require('./sums.js');
const HOUR = 36e5;

module.exports = {
  works(p, a, way) {
    const A = this.T.A,
      key = `${p.id}/${a ? a.id : ''}`,
      kind = this.ai(a && a.label);
    let e = A.get(key);
    if (!e) A.set(key, (e = { p: p.id, k: 'other', q: 0 }));
    e.q++;
    // a name stays when the next request comes without one
    if (kind !== 'other') e.k = kind;
    else if (e.k === 'other') e.k = this.ai(way);
  },
  // Into the sums of a day: ais, aip, req, kinds, and hc, how long the AIs of each player worked. i7, i30: different AIs and their players of the last 7 and 30 days
  agents(D) {
    const W = this.W(),
      who = new Set();
    Object.assign(D, { ais: 0, req: 0, kinds: {}, hc: [] });
    for (const e of this.T.A.values()) {
      const p = W.players.get(e.p);
      if (p && this.skip(p)) continue;
      who.add(e.p);
      D.ais++;
      D.req += e.q;
      inc(D.kinds, e.k);
    }
    for (const id of who) tally(D.hc, (this.T.P.get(id) || { c: 0 }).c);
    D.aip = who.size;
    D.i7 = this.lately(7);
    D.i30 = this.lately(30);
  },
  // read from what is known of every access: when it was here last
  lately(days) {
    const first = day(this.T.n - days + 1),
      W = this.W(),
      out = [0, 0];
    // midnight in Warsaw is one or two hours before midnight in London
    let from = Date.parse(first) - 2 * HOUR;
    while (dayOf(from) < first) from += HOUR;
    for (const [id, d] of this.chats()) {
      const p = W.players.get(id);
      if (!p || p.guest || this.skip(p)) continue;
      const n = d.l.filter((a) => (a.kind === 'chat' || a.kind === 'old') && a.seen >= from).length;
      out[0] += n;
      if (n) out[1]++;
    }
    return out;
  },
};
