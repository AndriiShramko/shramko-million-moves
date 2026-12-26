// What the page of a person gets: only the part of the land that person looks at. Two questions go to and fro: "live" several times a
// second (what moves near you, and the numbers of the plots around), and "map" for the plots whose number has changed since.
// The answers are built once for a plot, and the picture of a place once for all who look at it (picture). These are methods of World (world.js).
'use strict';
const { L, clamp, f1 } = require('./laws.js'),
  { SIDE, LV } = require('./cells.js'),
  Event = require('./event.js');
const PICS = 48e6,
  ROWS = 1500,
  LOUD = new Set(['join', 'make', 'won', 'found', 'cash', 'hide']),
  AWAKE = 40,
  MARKS = 32, // of so many steps it is known where their events begin
  SEEN = Symbol.for('mm.at');

const View = {
  // a view is a point and how far one sees from it
  view(x, z, r) {
    const num = (v, d) => (v === undefined || v === null || v === '' || !Number.isFinite(+v) ? d : +v);
    return {
      x: clamp(num(x, this.id ? this.start[0] : L.WELL[0]), 0, L.W - 1),
      z: clamp(num(z, this.id ? this.start[1] : L.WELL[1]), 0, L.H - 1),
      r: clamp(num(r, 48), 8, this.id ? 240 : 112), // in an inner world there are few plots, and a pilot has to see far
    };
  },
  // the square of plots that a view touches: from and to, counted in plots
  square(v) {
    return [
      Math.max(0, (v.x - v.r) >> 5),
      Math.min(SIDE - 1, (v.x + v.r) >> 5),
      Math.max(0, (v.z - v.r) >> 5),
      Math.min(SIDE - 1, (v.z + v.r) >> 5),
    ];
  },
  // the plots of a square that hold something, the nearest to v first
  standing([a, b, c, d], v) {
    const o = [];
    for (let j = c; j <= d; j++)
      for (let i = a; i <= b; i++) {
        const r = this.regs.get(j * SIDE + i);
        if (r) o.push(r);
      }
    return o.sort((p, q) => Math.hypot(p.x - v.x, p.z - v.z) - Math.hypot(q.x - v.x, q.z - v.z));
  },
  // the plots of a view that hold something, the nearest first
  seen(v) {
    return this.standing(this.square(v), v);
  },
  // whom a page looks at, wakes; the plots at the edge of the picture may sleep on
  watch(v) {
    for (const r of this.seen({ x: v.x, z: v.z, r: Math.min(v.r, AWAKE) })) this.wake(r, 15);
  },
  // what moves in a plot, one text for all who look at it in this tick
  rows(r) {
    if (r.rowT !== this.tick) {
      const o = [];
      for (const u of r.act) if (u.live && !u.by) o.push(JSON.stringify(this.row(u)));
      r.rowT = this.tick;
      r.rowN = o.length;
      r.rowS = o.join(',');
    }
    return r.rowS;
  },
  // what happened near enough to be seen by whoever looks there
  heard(e, v) {
    const p = e[SEEN];
    if (p && Math.abs(p[0] - v.x) < v.r + 16 && Math.abs(p[1] - v.z) < v.r + 16) return true;
    return e.X !== undefined && Math.abs(e.X - v.x) < v.r && Math.abs(e.Z - v.z) < v.r;
  },
  // what a person hears of wherever they look: what they did, and the news about what is theirs
  concerns(e, me) {
    return e.p === me.id || (!!e.news && (e.owner === me.name || e.to === me.name));
  },
  // THE PICTURE OF A PLACE: what everybody gets who looks at the same square of plots, made once for a step. Nothing in it may depend on who asks: what is
  // for one person stands in shows(). It is made anew when a plot has changed or somebody plays with an animal, so nobody waits for the next step to see
  // what they did. text ends inside the list of what moves; shows() goes on there
  picture(v) {
    const now = this.tick + ' ' + this.mv + ' ' + (this.beings ? this.beings.n : ''),
      q = this.square(v),
      k = q.join();
    if (this.shownAt !== now) {
      this.shownAt = now;
      this.shown = new Map();
      if (this.marks[this.marks.length - 1] !== this.folk.seq) this.marks.push(this.folk.seq);
      if (this.marks.length > MARKS) this.marks.shift();
    }
    let pic = this.shown.get(k);
    if (pic) return pic;
    const [a, b, c, d] = q,
      eye = { x: (a + b + 1) * 16, z: (c + d + 1) * 16, r: Math.max(b - a + 1, d - c + 1) * 16 },
      plots = this.standing(q, eye),
      nums = [],
      u = [];
    let n = 0;
    for (const r of plots) {
      nums.push(r.k, r.mv, r.cv);
      if (n < ROWS && r.act.size) {
        const s = this.rows(r);
        if (s) {
          u.push(s);
          n += r.rowN;
        }
      }
    }
    const life = this.beings ? this.beings.live(eye) : '';
    pic = {
      eye,
      plots,
      any: u.length > 0,
      late: new Map(),
      text: `"t":${+this.t.toFixed(2)},"day":${+this.day.toFixed(3)},"people":[${this.folk.people}],"v":[${nums}],${life ? `"life":${life},` : ''}"u":[${u}`,
    };
    this.shown.set(k, pic);
    return pic;
  },
  // what happened at this place since a number, once for all who ask from about the same number on: they hear some of it twice, and the page knows by the
  // number what it had. seq says how far the list goes, so what happens after it was made comes with the next question and is never lost
  since(pic, from) {
    const seq = this.folk.seq;
    let n = Math.min(from, seq);
    if (n < seq) n = this.marks.findLast((m) => m <= n) || n;
    let l = pic.late.get(n);
    if (!l) pic.late.set(n, (l = this.happened(pic.eye, n, seq, null)));
    return l;
  },
  // the end of an answer: the events of a place, and with me those that are for this person alone, all in their order
  happened(v, from, seq, me) {
    const ev = [],
      has = new Set();
    let far = 0;
    for (let i = this.events.length - 1; i >= 0 && this.events[i].n > from && ev.length < 120; i--) {
      const e = this.events[i];
      if (e.n > seq) continue;
      if (this.heard(e, v) || (e.news && LOUD.has(e.type) && far++ < 6)) has.add(e.n);
      else if (!me || !this.concerns(e, me)) continue;
      ev.push(e);
    }
    return { from, seq, has, text: `],"seq":${seq},"ev":${JSON.stringify(ev.reverse())}}` };
  },
  // has anything happened that only this person hears of
  alone(l, me) {
    for (let i = this.events.length - 1; i >= 0 && this.events[i].n > l.from; i--) {
      const e = this.events[i];
      if (e.n <= l.seq && this.concerns(e, me) && !l.has.has(e.n)) return true;
    }
    return false;
  },
  // one answer in three parts: the picture, this person themselves when they stand outside of it, and what happened. The first belongs to everybody and may be
  // kept, the second never, the third only when it is one of the lists of the picture (pic.late)
  shows(v, since, me) {
    const pic = this.picture(v),
      h = this.body(me),
      own = h && !pic.plots.includes(h.reg) ? (pic.any ? ',' : '') + JSON.stringify(this.row(h)) : '',
      l = this.since(pic, since);
    return { pic, own, late: me && this.alone(l, me) ? this.happened(pic.eye, l.from, l.seq, me) : l };
  },
  frame(v, since, me) {
    const { pic, own, late } = this.shows(v, since, me);
    return '{' + pic.text + own + late.text;
  },
  // cells that follow each other are told as a start and a length
  runs(ix, i) {
    const o = [];
    for (let k = 0, s = -1; k <= 1024; k++) {
      const on = k < 1024 && ix[k] === i;
      if (on && s < 0) s = k;
      else if (!on && s >= 0) {
        o.push(s, k - s);
        s = -1;
      }
    }
    return o;
  },
  // floors, walls and houses of a plot: [level, colour, runs] and [level, kind, height, colour, runs]
  heavy(r) {
    if (r.pic && r.pic.cv === r.cv) return r.pic.s;
    const floor = [],
      cells = [],
      still = [];
    for (const b of this.stack(r.px, r.pz)) {
      const f = b.floor,
        m = b.made;
      if (f && f.n)
        f.pal.forEach((q, i) => {
          if (!q) return;
          const s = this.runs(f.ix, i);
          if (s.length) floor.push([b.lv, q[0], s]);
        });
      if (m && m.n) {
        let ix = m.ix;
        if (this.broken.size) {
          ix = Uint16Array.from(m.ix);
          for (let k = 0; k < 1024; k++) if (ix[k] && this.broken.has(b.cell(k))) ix[k] = 0;
        }
        m.pal.forEach((q, i) => {
          if (!q) return;
          const s = this.runs(ix, i);
          if (s.length) cells.push([b.lv, q.k, q.h || 0, q.c || 0, s]);
        });
      }
    }
    for (const u of r.units) if (!u.live) still.push(this.row(u));
    const s = `"cells":${JSON.stringify(cells)},"floor":${JSON.stringify(floor)},"still":${JSON.stringify(still)}`;
    this.picB += s.length - (r.pic ? r.pic.s.length : 0);
    this.pics.delete(r);
    this.pics.add(r);
    r.pic = { cv: r.cv, s };
    // the texts of the plots that somebody looked at lately are kept, the oldest go first
    if (this.picB > PICS)
      for (const o of this.pics) {
        if (this.picB < PICS * 0.8) break;
        if (o === r) continue;
        this.picB -= o.pic.s.length;
        o.pic = null;
        this.pics.delete(o);
      }
    return s;
  },
  face(p) {
    const r = this.homeOf(p);
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      guest: p.guest,
      npc: p.npc,
      hero: (this.body(p) || { id: 0 }).id,
      coins: p.coins,
      found: p.found,
      kept: p.kept,
      force: p.force,
      visits: p.visits || 0,
      thx: p.thanks || 0,
      n: p.plot + 1,
      x: r ? r.x : 0,
      z: r ? r.z : 0,
    };
  },
  // which of the eight plots around belong to the same owner, as bits: north-west, north, north-east, west, east, south-west, south, south-east
  around8(r) {
    let n = 0,
      bit = 1;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const q = this.regs.get((r.pz + b) * SIDE + r.px + a);
        if (q && q.owner === r.owner) n |= bit;
        bit <<= 1;
      }
    return n || undefined;
  },
  // one plot for the page; had is the number of the heavy part the page has already
  plot(r, had, faces) {
    const o = r.owner && this.players.get(r.owner),
      T = this.chest(o),
      loot = [],
      law = o && this.laws.get(o.id);
    if (o) faces.add(o.id);
    for (const u of r.units) faces.add(u.p);
    const all = r.over && r.over.size ? [...r.moves, ...r.over] : r.moves;
    for (const m of all) faces.add(m.p);
    const chest = (p) => {
      const q = p.treasure;
      loot.push({ p: p.id, what: q.name, state: q.state, x: f1(q.x), z: f1(q.z), level: q.lv || 0, look: q.look });
    };
    if (T && T.state === 'safe' && !r.fd) chest(o);
    for (const id of r.hoard) {
      const p = this.players.get(id);
      if (p && p.treasure.state === 'ground') chest(p);
    }
    const y = this.beings ? this.beings.yard(r) : { life: [], cuts: [] },
      light = JSON.stringify({
        k: r.k,
        x: r.x,
        z: r.z,
        p: r.owner,
        no: r.fd ? (this.acres.get(r.fd) || {}).no : undefined,
        by: o && o.fields && o.fields.length ? this.around8(r) : undefined,
        mv: r.mv,
        cv: r.cv,
        world: law ? Object.assign(this.worldOf(law), r.fd ? { zones: [] } : null) : null,
        life: y.life.length ? y.life : undefined,
        cuts: y.cuts.length ? y.cuts : undefined,
        shut: y.shut || undefined,
        juts: y.juts && y.juts.length ? y.juts : undefined,
        loot,
        moves: all.map((m) => ({
          id: m.id,
          p: m.p,
          name: m.name,
          say: m.say,
          words: m.words,
          cost: Math.round(m.cost),
          at: m.at,
          rev: m.rev,
          in: m.in || undefined,
          find: m.find && this.finding ? this.finding(m) : undefined,
          problem: m.problem,
          pu: m.problem ? [...m.us].map((u) => u.id) : undefined,
          track: m.track
            ? {
                name: m.track.name,
                line: m.track.line ? 1 : undefined,
                sig: m.track.sig,
                gates: m.track.gates,
                also: m.track.also,
                race: m.track.race,
              }
            : undefined,
          race: m.race ? Event.show(m.race) : undefined,
        })),
      });
    return had === r.cv ? light : light.slice(0, -1) + ',' + this.heavy(r) + '}';
  },
  // the plots the page asked for (their number and what it has of them); a circle is told where its middle lies, never where the treasure is
  chart(v, have, more) {
    const faces = new Set(),
      l = this.seen(v),
      ps = (have ? l.filter((r) => have.has(r.k)) : l)
        .slice(0, 60)
        .map((r) => this.plot(r, have ? have.get(r.k) : -1, faces)),
      circles = [],
      hands = [];
    for (const r of this.seen({ x: v.x, z: v.z, r: v.r + 32 }))
      for (const id of r.hoard) {
        const p = this.players.get(id);
        if (!p || p.treasure.state !== 'hidden' || circles.length >= 120) continue;
        const c = this.circle(p);
        if (Math.abs(c.x - v.x) <= v.r && Math.abs(c.z - v.z) <= v.r) circles.push(c);
      }
    for (const id of this.loose) {
      const p = this.players.get(id),
        T = p && p.treasure,
        u = T && T.state === 'hand' && this.units.get(T.hand);
      if (u && Math.abs(u.x - v.x) <= v.r && Math.abs(u.z - v.z) <= v.r) hands.push({ p: p.id, u: u.id, look: T.look });
    }
    return `{"plots":[${ps}],"players":${JSON.stringify(
      [...faces]
        .map((id) => this.players.get(id))
        .filter(Boolean)
        .map((p) => this.face(p)),
    )},"circles":${JSON.stringify(circles)},"hands":${JSON.stringify(hands)}${more ? ',' + JSON.stringify(more).slice(1, -1) : ''}}`;
  },
  // one line of the list of worlds
  card(p) {
    const r = this.rule(p.id),
      l = this.lands(p),
      [x, z] = this.home(p);
    return {
      p: p.id,
      by: p.name,
      n: p.plot + 1,
      name: (r && r.name) || '',
      about: (r && r.about) || '',
      x,
      z,
      visits: p.visits || 0,
      fields: l.length > 1 ? l.length - 1 : undefined,
      moves: l.reduce((n, q) => n + q.moves.length, 0),
      build: r ? r.let.build : 'friends',
      inside: l.flatMap((q) => [...q.units]).filter((u) => u.hero && u.p !== p.id && u.land === p.id).length,
    };
  },
  // the list of worlds on the page: near the viewer, the most visited, or what was searched for
  list(v, find) {
    if (find) {
      const l = this.search(find, 30, v.x, v.z);
      return { found: l.map((p) => this.card(p)), all: l.all || 0 };
    }
    const near = this.around(v.x, v.z, 12, (r) => !!r.owner && !r.fd && r.moves.length > 0, 40)
      .map((r) => this.players.get(r.owner))
      .filter(Boolean);
    return {
      near: near.map((p) => this.card(p)),
      top: this.popular(12).map((p) => this.card(p)),
      all: [...this.players.values()].reduce((n, p) => n + (this.homeOf(p) ? 1 : 0), 0),
    };
  },

  // the whole land at once, for checks and tools of small worlds; the page never asks for it
  live(since) {
    const u = [];
    for (const q of this.units.values()) if (!q.by && q.live) u.push(this.row(q));
    return { t: +this.t.toFixed(2), seq: this.folk.seq, u, ev: this.events.filter((e) => e.n > since).slice(-120) };
  },
  map() {
    return {
      worlds: this.worlds(),
      levels: LV,
      still: [...this.units.values()].filter((u) => !u.live).map((u) => this.row(u)),
    };
  },
};
module.exports = { View };
