// What a link of the game means, and whether a stranger may read about it: the head of the page (doors/head.js), the picture (postcard.js), the readable page
// of a world (doors/worlds.js) and the button "Share" all ask here, so no two of them can answer differently. Nothing is changed by a question.
// A preview is said in the voice of the game to people who are not here. So whatever is closed, unknown, a draft, empty or reported has none, and nobody
// can tell these apart. A report counts from the first one, until a keeper writes the number of the move into "previews" of admin.json.
'use strict';
const crypto = require('crypto');
const { L } = require('./laws.js'),
  { plotXY } = require('./cells.js'),
  { nasty } = require('./problems/clean.js'),
  Splat = require('./splat.js'),
  Beyond = require('./beyond.js'),
  Track = require('./track.js'),
  { find } = require('./heirs.js'),
  { SLICE } = require('./slices.js'),
  { Work } = require('./links/work.js');
const LOOK = 1, // raised when the picture itself is drawn in another way: every old one is drawn anew
  MOVE = /^m\d{1,9}$/,
  WHO = /^(?:p\d{1,9}|npc-[a-z0-9-]{1,30})$/,
  AT = /^(\d{1,5})-(\d{1,5})$/,
  FAR = 30, // photo.js draws no more than so many steps to each side
  DAY = 864e5;
const fits = (s) => (nasty(s) ? '' : s),
  newest = (moves) => moves.reduce((n, m) => Math.max(n, m.at || 0), 0);

// the middle of some moves, how far they reach and how high they are, by their things that stand still
function reach(moves) {
  let [x0, x1, z0, z1, top] = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (const m of moves)
    for (const u of m.us) {
      if (u.out || u.by || u.T.speed > 0) continue;
      x0 = Math.min(x0, u.x);
      x1 = Math.max(x1, u.x);
      z0 = Math.min(z0, u.z);
      z1 = Math.max(z1, u.z);
      const high = u.T.look.reduce((n, b) => Math.max(n, b[1] + b[4]), 0) * (u.size || 1);
      if (u.lv >= 0) top = Math.max(top, Math.min(u.lv, 1) * 12 + (u.hi || 0) + high);
    }
  return x0 === Infinity ? null : { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(x1 - x0, z1 - z0) / 2, top };
}
// so many steps to each side make a good picture of it: a card is twice as wide as high, and what is high needs more room above
const frame = (r, top) => Math.round(Math.max(8, Math.min(FAR, Math.max(r + 1.5, r * 0.9 + top * 1.2 + 2))));

class Links {
  // o: W() the common land, inner(id) an inner world that is awake, base the address of the game, reports the rows of earlier reports, test(p) a player for tests, now,
  // desk(), works() and words(): what links/work.js asks
  constructor(o) {
    Object.assign(
      this,
      { inner: () => undefined, base: '', test: () => false, now: Date.now, desk: () => null, works: () => null },
      o,
    );
    this.bad = new Set();
    this.good = new Set();
    for (const r of o.reports || []) this.report(r);
  }
  // somebody has reported something: a move, a world on another server, or a person (then nothing of theirs has a preview)
  report(r) {
    if (r && typeof r === 'object') this.bad.add(String(r.move || r.owner || ''));
  }
  // a keeper has looked at these and found them good
  fine(list) {
    this.good = new Set(Array.isArray(list) ? list.map(String) : []);
  }
  shut(id) {
    return this.bad.has(id) && !this.good.has(id);
  }
  // does something that was reported stand in the picture? Things walk, so it is asked each time; the list is short
  spoiled(w, x, z, r) {
    for (const id of this.bad) {
      if (!this.shut(id)) continue;
      const m = w.moves.get(id);
      if (!m) continue;
      const h = w.ground(m);
      if (Math.max(Math.abs(h[0] - x), Math.abs(h[1] - z)) <= r) return true;
      for (const u of m.us) if (Math.max(Math.abs(u.x - x), Math.abs(u.z - z)) <= r + 2) return true;
    }
    return false;
  }

  // a word of a player that strangers may read, or nothing
  fits(s) {
    return fits(s);
  }
  reach(moves) {
    const at = reach(moves);
    return at && { ...at, r: frame(at.r, at.top) };
  }

  // ---------- which thing ----------
  // par: what stands behind the question mark of a link. Nothing: the general page
  find(par) {
    const v = (k) => (par.has(k) ? String(par.get(k)).slice(0, 40) : null),
      at = AT.exec(v('at') || '');
    if (v('track') !== null) return this.card('track', v('track'));
    if (v('race') !== null)
      return ['', 'karting'].includes(v('race')) ? { kind: 'crater' } : this.card('race', v('race'));
    if (v('m') !== null) return this.card('thing', v('m'));
    if (v('in') !== null) return this.card('inner', v('in'));
    if (v('w') !== null) return this.card('world', v('w'));
    if (v('problem') !== null) return this.card('problem', v('problem'));
    if (v('job') !== null) return this.job(String(par.get('job')).slice(0, 60));
    if (v('jobs') !== null) return this.card('jobs', v('jobs'));
    if (v('solved') !== null) return this.card('world', 'npc-solved'); // the town of the solved ones
    if (v('see') !== null) return this.numbered(v('see'));
    if (v('fly') === null && !at) return null;
    const over = at && this.over(+at[1], +at[2]);
    if (v('fly') === null) return over && { ...over, place: 1 };
    return over ? { ...over, fly: 1 } : { kind: 'fly' };
  }
  over(x, z) {
    const id = this.W().ownerAt(x + 0.5, z + 0.5);
    return id ? this.card('world', id) : null;
  }
  // a world by the number that the page shows for it
  numbered(n) {
    if (!/^\d{1,7}$/.test(n) || !(+n >= 1)) return null;
    const [i, j] = plotXY(+n - 1);
    return i < L.W / L.PLOT && j < L.H / L.PLOT ? this.over(i * L.PLOT + 16, j * L.PLOT + 16) : null;
  }
  // one thing by its kind and its number: the only way to a picture
  card(kind, id) {
    const make = {
      track: 'move',
      race: 'race',
      thing: 'move',
      inner: 'land',
      world: 'world',
      problem: 'problem',
      job: 'jobCard',
      jobs: 'jobs',
    }[kind];
    return make ? this[make](String(id)) : null;
  }
  // the link of what stands on the common land under this number
  thing(n) {
    const u = this.W().units.get(Number(n));
    return u ? this.move(u.m) : null;
  }
  // where on the common land one stands for it: an inner world is behind the home of its owner
  door(e) {
    const at = e.kind === 'inner' ? this.W().home(this.W().players.get(e.id)) : e.start || [e.x, e.z];
    return at.map(Math.round);
  }
  race(id) {
    const m = /^[a-z]\w{0,20}$/.test(id) && this.W().races.get(id);
    return m ? this.move(m.id) : null;
  }
  move(id) {
    const W = this.W(),
      m = MOVE.test(id) ? find(W, id) : null, // an old number leads to what took its place
      p = m && W.players.get(m.p);
    if (!p || p.guest || (m.race && m.race.draft)) return null;
    const home = W.ground(m),
      at = reach([m]) || { x: home[0], z: home[1], r: 10, top: 4 },
      host = W.ownerAt(at.x, at.z),
      h = host && W.players.get(host),
      o = { p, w: W, moves: [m], world: h ? this.named(W, h) : '', name: m.name, host: host || '' };
    if (m.race) {
      const xs = m.race.road.map((q) => q[0]),
        zs = m.race.road.map((q) => q[2]),
        [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
        r = Math.max(x1 - x0, z1 - z0) / 2,
        far = r > FAR; // too long for one picture: then its start
      return this.whole({
        ...o,
        kind: 'race',
        id: m.race.id,
        name: m.race.name,
        ride: m.race.ride,
        x: far ? xs[0] : (x0 + x1) / 2,
        z: far ? zs[0] : (z0 + z1) / 2,
        r: far ? 24 : frame(r, 4),
        top: 4,
        start: [xs[0], zs[0]],
        path: `/world/?race=${m.race.id}`,
      });
    }
    if (m.track)
      return this.whole({
        ...o,
        kind: 'track',
        id: m.id,
        name: m.track.name,
        gates: m.track.gates.length,
        x: at.x,
        z: at.z,
        r: frame(at.r, at.top),
        top: at.top,
        path: Track.link('', m),
      });
    return this.whole({
      ...o,
      kind: 'thing',
      lv: ([...m.us][0] || {}).lv || undefined,
      id: m.id,
      x: at.x,
      z: at.z,
      r: frame(at.r, at.top),
      top: at.top,
      path: `/world/?m=${m.id}`,
    });
  }
  named(w, p) {
    const r = w.rule(p.id);
    return (r && r.name) || p.name;
  }
  world(id) {
    const W = this.W(),
      p = WHO.test(id) ? W.players.get(id) : null;
    if (!p || p.guest || !W.homeOf(p)) return null;
    const r = W.rule(id),
      [x, z] = W.home(p),
      moves = W.mine(id),
      at = reach(moves.filter((m) => !m.in && !m.fd));
    return this.whole({
      kind: 'world',
      id,
      p,
      w: W,
      moves,
      host: id,
      name: this.named(W, p),
      about: (r && r.about) || '',
      laws: r,
      x,
      z,
      r: frame(14, at ? at.top : 4),
      top: at ? at.top : 4,
      n: p.plot + 1,
      path: `/world/?see=${p.plot + 1}`,
    });
  }
  land(id) {
    const W = this.W(),
      p = WHO.test(id) ? W.players.get(id) : null,
      w = p && p.lets === 'all' && !p.guest ? this.inner(id) : null;
    if (!w || !w.moves.size) return null;
    const r = w.rule(id),
      moves = [...w.moves.values()],
      at = reach(moves) || { x: w.start[0], z: w.start[1], r: FAR, top: 4 },
      far = at.r > FAR,
      [x, z] = far ? w.start : [at.x, at.z];
    return this.whole({
      kind: 'inner',
      id,
      p,
      w,
      moves,
      host: id,
      name: this.named(w, p),
      about: (r && r.about) || '',
      laws: r,
      x,
      z,
      r: far ? FAR : frame(at.r, at.top),
      top: at.top,
      // what our picture can not show (photo.js knows only boxes), so the card says what it is
      plain: Splat.shown(w) ? 'scan' : Beyond.of(w) ? 'elsewhere' : '',
      models: moves.some((m) => m.models) || undefined,
      path: `/world/?in=${id}`,
    });
  }
  // the last questions, the same for all kinds
  whole(o) {
    const name = fits(o.name),
      by = fits(o.p.name);
    if (!name || !by || this.shut(o.p.id) || o.moves.some((m) => this.shut(m.id))) return null;
    if (this.spoiled(o.w, o.x, o.z, o.r)) return null;
    const { p, moves, w, ...e } = o;
    Object.assign(e, { name, by, about: fits(o.about || ''), world: fits(o.world || ''), w, empty: !moves.length });
    e.test = !!this.test(p);
    e.at = newest(moves);
    return this.signed(
      e,
      moves.map((m) => [m.id, m.at]),
    );
  }
  // the sign of what its picture shows, in every language that it has
  signed(e, moves = []) {
    const of = [LOOK, e.kind, e.name, e.by, e.world, e.plain, e.r, moves];
    if (e.work) of.push(e.said, e.state, e.minutes);
    e.sig = crypto.createHash('sha256').update(JSON.stringify(of)).digest('hex').slice(0, 12);
    return e;
  }

  // ---------- for the readable pages ----------
  // what stands in a world and has a link of its own
  parts(id) {
    return this.W()
      .mine(id)
      .map((m) => this.move(m.id))
      .filter(Boolean);
  }
  // the worlds that a search engine may read: something stands there, and nobody only tries the game. In slices, the game goes on between them
  async all(max) {
    const l = [];
    let since = performance.now();
    for (const p of [...this.W().players.values()]) {
      if (performance.now() - since > SLICE) {
        await new Promise(setImmediate);
        since = performance.now();
      }
      if (l.length >= max) break;
      const e = !p.guest && this.card('world', p.id);
      if (e && !e.empty && !e.test) l.push({ n: e.n, at: e.at });
    }
    return l;
  }

  // ---------- for the AI of a player ----------
  // once a week at most, and never on the first day: there is something to show, and this is its link
  told(p) {
    const now = this.now(),
      o = (p.offer && p.offer.link) || { n: 0, at: 0 },
      e = now - p.since > DAY && now - o.at > 7 * DAY ? this.card('world', p.id) : null;
    if (!e || e.empty) return '';
    p.offer = Object.assign(p.offer || {}, { link: { n: o.n + 1, at: now } });
    return `\nTHEIR WORLD HAS A LINK with a picture and its name, for any chat or post: ${this.base}${e.path}&s=ai . Say it when it fits, and offer three ready sentences in their language to send with it; they send it themselves.`;
  }
}
Object.assign(Links.prototype, Work);
module.exports = { Links, MOVE, WHO };
