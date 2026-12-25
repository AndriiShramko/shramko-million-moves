// The time on the pages of the site, and people as a whole: one person who goes from the site into the world stays one person.
// A page that is in front of somebody says so every 15 seconds and once more when it is left (site/public/stat.js); nothing is kept in the
// browser for it. Whose time it is: the player whose cookie the browser holds, else the mark of the day of a guest (stats.js).
// The clock of an entry (u: until when it is counted) is one for the site and the world, so two windows side by side give no second twice. People at
// one address with the same browser have one mark: on the site they count as one, and their time is rather too short than too long.
// These are methods of Stats; it takes them in.
'use strict';
const { tally, dayOf, SEC } = require('./sums.js');
const MOST = 60; // seconds that one word of a page may be worth: it speaks every 15, and nobody can send an hour at once

module.exports = {
  // so many of these seconds were not counted yet
  free(e, sec, t) {
    const s = Math.min(sec, Math.max(0, (t - (e.u || 0)) / SEC));
    e.u = t;
    return s;
  },
  here(p, ip, ua, h, b) {
    const s = Math.min(MOST, Number(b && b.s));
    if (!(s > 0) || !this.human(ua, h)) return;
    const mine = p && !p.guest;
    if (mine && this.skip(p) && !this.owner(p)) return;
    const e = mine ? this.row(p) : this.guest(this.tag(null, ip, ua), ip, true);
    if (!e) return;
    if (!mine) {
      e.site = 1;
      e.at = this.now();
    }
    e.w += this.free(e, s, this.now());
  },
  // The guest of a minute ago has a world now: one person, and their time goes with them. e.in: this player stands among the guests of the day
  // already and is not counted a second time
  grown(p, e, tag) {
    const g = this.T.G.get(tag);
    if (!g) return;
    const left = g.n - g.conv,
      s = left < 1 ? 0 : g.s / left,
      w = g.w / Math.max(1, left);
    g.s -= s;
    g.w -= w;
    e.g += s;
    e.w += w;
    e.u = Math.max(e.u || 0, g.u || 0);
    if (left >= 1 && !this.owner(p) && dayOf(p.since) === this.T.d) {
      g.conv++;
      e.in = 1;
      return;
    }
    if (left >= 1) g.n--;
    if (g.n || g.took) return;
    if (this.owner(p)) {
      this.T.G.delete(tag);
      if (this.T.H.get(g.h) > 0) this.T.H.set(g.h, this.T.H.get(g.h) - 1);
    } else g.took = e.in = 1;
  },
  // Into the sums of a day: who, everybody who opened a page of ours; web, seconds on the site; hs and ht, how long the days of people were on the site
  // and altogether; own, the owner himself, who is in no other number: seconds on the site, in the game, of his AIs, and their requests
  folk(D, guests) {
    const W = this.W();
    Object.assign(D, { who: this.T.site, web: 0, hs: [], ht: [], own: [0, 0, 0, 0] });
    for (const [id, e] of this.T.P) {
      const p = W.players.get(id);
      if (p && this.owner(p)) [e.w, e.g, e.c, e.q].forEach((v, i) => (D.own[i] += v));
      if ((p && this.skip(p)) || !(e.w || e.g)) continue;
      if (!e.in) D.who++;
      D.web += e.w;
      tally(D.ht, e.w + e.g);
      if (e.w) tally(D.hs, e.w);
    }
    for (const { s, n, conv, w } of guests) {
      const left = Math.max(n - conv, w ? 1 : 0);
      D.who += Math.max(1, n);
      D.web += w;
      if (left) tally(D.ht, (s + w) / left, left);
      if (w) tally(D.hs, w / left, left);
    }
    D.web = Math.round(D.web);
    D.own = D.own.map(Math.round);
  },
};
