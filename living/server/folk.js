// Who lives in the game, the same in every place of it: the players with their names and colours, the letters in their boxes, and the list of
// what happened. A place (World, world.js) has the things and the ground, and it knows its people only through this one list. So a person is one
// person wherever they are, and no number of a thing, a move or an event is ever given twice in the whole game.
'use strict';
const { L, color, text } = require('./laws.js'),
  { Names } = require('./bin.js'),
  { Stock } = require('./stock.js');
const INSIDE = 100; // so many lines of what happened in an inner world are kept
const COLORS = ['#e4572e', '#3f88c5', '#f3a712', '#7a5cc9', '#2a9d6f', '#d7408a', '#1fa8a8', '#b5651d'];

class Folk {
  constructor(opt = {}) {
    this.rand = opt.rand || Math.random;
    this.now = opt.now || Date.now;
    this.players = new Map();
    this.names = new Names();
    this.twins = new Map();
    this.tones = new Map();
    this.marked = new Set(); // who is to be written to the disk again (save.js)
    this.people = [0, 0]; // how many players and how many guests there are now
    this.stands = new Map(); // where a move stands: its number and the number of the place ('' is the common land)
    // how much the moves of everybody are, as text and in the memory
    this.stock = new Stock(undefined, (id) => {
      const p = this.players.get(id);
      return !!p && !p.npc && this.now() - (p.since || 0) < L.YOUNG.days * 864e5;
    });
    this.books = new Map(); // in which places somebody has anything: their number and the numbers of the places
    this.log = []; // what happened on the common land: the news that everybody may read
    this.wrote = new Map(); // who writes letters now: since when, and how many (tired)
    this.logs = new Map(); // what happened in the inner worlds, for each a list of its own by the number of the place
    // the last numbers given: to a player, a thing or a move, to the order of the moves, and to an event
    this.nid = 1;
    this.ord = 0;
    this.seq = 0;
    this.runId = Math.random().toString(36).slice(2, 8);
    this.slip = null; // these are words of an access (acts.js), and what lands in a box carries their number, so that they can be taken out of it again
    this.reline = null; // a line of the list has changed: whoever keeps it writes it again (save.js)
    this.heard = null; // whoever wants to know what happens: fame and kindness (parts.js)
    this.kind = null; // how people treat each other (kind.js)
    this.owner = null; // is this the maker of the game? (owner.js)
    this.newer = null; // a move has a new version, with another number (problems/state.js)
  }

  // ---------- a person ----------
  // somebody new, with a name that nobody else has. They live nowhere yet, and the game knows them only after enter()
  person(o) {
    const name = text(o.name, 24) || 'Guest',
      tw = name.slice(0, 20).toLowerCase(),
      k0 = this.twins.get(tw) || 2;
    let nm = name,
      k = k0;
    while (this.names.taken(nm)) nm = name.slice(0, 20) + ' ' + k++;
    if (k !== k0) this.twins.set(tw, k);
    const guest = !!o.guest;
    return {
      id: o.id || 'p' + this.nid++,
      name: nm,
      color: color(o.color, this.tone()),
      guest,
      npc: !!o.npc,
      coins: guest ? 0 : 10,
      force: o.force || L.FORCE,
      plot: -1,
      friends: [],
      inbox: [],
      found: 0,
      kept: 0,
      github: '',
      since: this.now(),
      seen: this.now(),
      treasure: null,
    };
  }
  enter(p) {
    if (!this.players.has(p.id)) this.count(p, 1);
    this.players.set(p.id, p);
    this.names.set(p.name.toLowerCase(), p.id);
    if (!p.guest) this.tones.set(p.color, (this.tones.get(p.color) || 0) + 1);
  }
  gone(p) {
    if (this.players.has(p.id)) this.count(p, -1);
    if (!p.guest) this.tones.set(p.color, (this.tones.get(p.color) || 1) - 1);
    this.players.delete(p.id);
    this.logs.delete(p.id);
    this.names.delete(p.name.toLowerCase());
    this.twins.delete(p.name.toLowerCase().replace(/ \d+$/, ''));
  }
  count(p, n) {
    if (p.guest) this.people[1] += n;
    else if (!p.npc) this.people[0] += n;
  }
  // somebody has a book in a place from now on (Near.book), or none any more
  booked(id, place) {
    const l = this.books.get(id);
    if (l) l.add(place);
    else this.books.set(id, new Set([place]));
  }
  unbooked(id, place) {
    const l = this.books.get(id);
    if (l && l.delete(place) && !l.size) this.books.delete(id);
  }
  // the colour that the fewest have
  tone() {
    const n = COLORS.map((c) => this.tones.get(c) || 0),
      m = Math.min(...n),
      l = COLORS.filter((c, i) => n[i] === m);
    return l[Math.floor(this.rand() * l.length)];
  }
  friendly(a, b) {
    if (a === b) return true;
    const p = this.players.get(b);
    return !!(p && p.friends.includes(a));
  }
  // twelve letters a minute from one person, with those of their things and wherever all of these stand; t is the time of the place
  tired(id, t) {
    const w = this.wrote.get(id);
    if (w && t - w[0] <= 60) return ++w[1] > 12;
    if (this.wrote.size > 5000) this.wrote.clear();
    this.wrote.set(id, [t, 1]);
    return false;
  }
  inbox(p, type, o) {
    if (!p || p.guest || p.npc) return;
    this.marked.add(p.id);
    const s = this.slip;
    if (s) {
      s.to = p.id;
      s.type = type;
    }
    p.inbox.push(Object.assign({ at: this.now(), type }, o, s ? { act: s.n } : null));
    if (p.inbox.length > 80) p.inbox.splice(0, 30);
  }

  // ---------- the list of what happened ----------
  // the list of a place. Every place has its own one: nothing from an inner world stands among the news of the common land, and much of it in one place pushes
  // nothing out of the list of another
  list(place) {
    if (!place) return this.log;
    if (!this.logs.has(place)) this.logs.set(place, []);
    return this.logs.get(place);
  }
  // every line of every place
  *lines() {
    yield* this.log;
    for (const l of this.logs.values()) yield* l;
  }
  // e: an event with its number and its time, as the place it happened in made it (World.news)
  tell(e) {
    const l = this.list(e.place),
      r = Folk.fold(l, e);
    if (r) {
      if (this.reline) this.reline(r);
    } else {
      l.push(e);
      const [most, off] = e.place ? [2 * INSIDE, INSIDE] : [3000, 1000];
      if (l.length > most) l.splice(0, off);
    }
    if (this.heard) this.heard(e);
  }
  // A thing that finds a treasure every minute would push all that people build out of the news. The same player and the same thing are one line an hour, which is changed:
  // how many it has found, and the last one. l: the lines so far; the line that took e in, or null. Whoever is looking hears every single one as before (ev)
  static fold(l, e) {
    const hunt = (x) => x.type === 'found' || x.type === 'won';
    if (!hunt(e)) return null;
    let r = null;
    for (let i = l.length - 1; i >= 0 && !r; i--) {
      if (e.at - l[i].at >= 2 * 36e5) break;
      if (hunt(l[i]) && l[i].p === e.p && l[i].by === e.by && !l[i].hero === !e.hero) r = l[i];
    }
    if (!r || e.at - (r.from || r.at) >= 36e5) return null;
    const same = r.owner === e.owner && r.what === e.what,
      n = r.times || 1;
    r.from = r.from || r.at;
    r.at = e.at;
    if (e.type === 'won' && (n > 1 || (same && r.type === 'found'))) {
      /* it brings home what it has found: that is no other treasure */ if (n === 1) {
        r.type = 'won';
        r.coins = e.coins;
        delete r.x;
        delete r.z;
      }
      return r;
    }
    Object.assign(r, { type: 'found', times: n + 1, owner: e.owner, what: e.what, coins: e.coins, x: e.x, z: e.z });
    return r;
  }
  // A nick was changed: the news of before show the name of today. The number of the player stands in them for who did it; the others are only there by name. Returns the lines that are different now
  renamed(id, was, now) {
    const l = [];
    if (was !== now)
      for (const e of this.lines()) {
        const o = { who: e.who, by: e.by, owner: e.owner, to: e.to };
        if (e.p === id) {
          if (e.hero && e.by === e.who) e.by = now;
          if (e.who !== undefined) e.who = now;
        }
        if (e.owner === was) e.owner = now;
        if (e.to === was) e.to = now;
        for (const k in o)
          if (o[k] !== e[k]) {
            l.push(e);
            break;
          }
      }
    return l;
  }
}
module.exports = { Folk, COLORS, INSIDE };
