// A world that grows. A player has one home and may have fields besides it: whole plots of 32 by 32 steps with all their levels above and below. The land of a field
// belongs to the player as the home does, so every question "whose land is it" has the same answer there and the laws of the world hold on all of it.
// What asks for the home (the treasure at home, "To my world", the number of the world) means the first plot. These are methods of World (world.js).
//
// ON THE DISK the player keeps the list (p.fields). A field also has a line of its own that looks like a player, and a move on it is written as built "in" that
// player: a server that is older than fields reads a world of its own there, and everything stands where it stood (shade, below).
'use strict';
const { L, bare } = require('./laws.js'),
  { SAY, plain } = require('./prizes.js'),
  { plotXY, plotNo, SIDE, OLD } = require('./cells.js');
// north is where z gets smaller, the way the pictures show it
const WAYS = bare({ north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }),
  D4 = Object.values(WAYS);
// the plots that must belong to one owner for a cell to be theirs: its own, and for a cell of the road (the last one of a plot and the first two) the one beside it too
const span = (v) => {
  const i = v >> 5,
    c = v & 31;
  return c > 1 && c < 31 ? [i] : c === 31 ? [i, i + 1] : [i - 1, i];
};
// several plots as one ground, seen from the middle of the plot r (0,0)
class Soil {
  constructor(r, l) {
    this.r = r;
    this.l = l;
    this.k = new Set(l.map((q) => q.k));
    this.on = l.map((q) => q.n);
    this.ax = r.px * 32 + 16;
    this.az = r.pz * 32 + 16;
    const b = (f, g) => f(...l.map(g));
    this.x0 = (b(Math.min, (q) => q.px) - r.px) * 32 - 16;
    this.x1 = (b(Math.max, (q) => q.px) - r.px) * 32 + 15;
    this.z0 = (b(Math.min, (q) => q.pz) - r.pz) * 32 - 16;
    this.z1 = (b(Math.max, (q) => q.pz) - r.pz) * 32 + 15;
  }
  // may something stand on this cell; under: a floor above or below the ground, which goes to the very edge of a plot
  has(x, z, under) {
    x = Math.round(x) + this.ax;
    z = Math.round(z) + this.az;
    if (under) return this.k.has((z >> 5) * SIDE + (x >> 5));
    for (const j of span(z)) for (const i of span(x)) if (!this.k.has(j * SIDE + i)) return false;
    return true;
  }
  // The middle of a road between two plots: nothing that shuts the way stands there, so that everybody can still walk through
  way(x, z) {
    return !((Math.round(x) + this.ax) & 31) || !((Math.round(z) + this.az) & 31);
  }
  // the plot whose middle is nearest
  near(x, z) {
    let best = null,
      bd = 1e9;
    for (const q of this.l) {
      const dx = (q.px - this.r.px) * 32,
        dz = (q.pz - this.r.pz) * 32,
        d = Math.max(Math.abs(x - dx), Math.abs(z - dz));
      if (d < bd) {
        bd = d;
        best = [dx, dz];
      }
    }
    return best;
  }
  // a thing of this half size: does all of it stand on the ground, and does it leave the way open (hard: it shuts the way)
  fits(x, z, ex, ez, hard) {
    for (let b = Math.floor(z - ez + 0.5); b <= Math.ceil(z + ez - 0.5); b++)
      for (let a = Math.floor(x - ex + 0.5); a <= Math.ceil(x + ex - 0.5); a++)
        if (!this.has(a, b) || (hard && this.way(a, b))) return false;
    return true;
  }
}
const F = L.FIELD,
  MOST = L.PRIZE.plain,
  key = (n) => {
    const [i, j] = plotXY(n);
    return j * SIDE + i;
  };

const Fields = {
  // the plots of a player, the home first
  lands(p) {
    const h = this.homeOf(p);
    return h ? [h, ...(p.fields || []).map((f) => this.regs.get(key(f.plot))).filter((r) => r && r.fd)] : [];
  },
  // a field by its number (2 is the first one after the home). null: the home; undefined: there is no such field
  field(p, no) {
    const s = String(no === undefined || no === null ? '' : no)
      .toLowerCase()
      .replace(/^(field|#)\s*/, '')
      .trim();
    return !s || s === '1' || s === 'home'
      ? null
      : ((p && p.fields) || []).find((f) => String(f.no) === s || f.id === s);
  },
  // the middle of a field, or of the home when there is none
  mid(p, fd) {
    const f = fd && this.acres.get(fd);
    if (!f) return this.home(p);
    const [i, j] = plotXY(f.plot);
    return [i * L.PLOT + 16, j * L.PLOT + 16];
  },
  // the middle of the plot of this player where a unit stands, and the number of the field
  yard(host, u) {
    const r = this.regAt(u.x, u.z),
      p = this.players.get(host);
    return r && r.fd && r.owner === host
      ? { at: [r.x, r.z], no: (this.acres.get(r.fd) || {}).no }
      : { at: this.home(p), no: 1 };
  },
  // the number of a world (world57) may be the number of a field
  acre(n) {
    const r = Number.isInteger(n) && n >= 0 && n < SIDE * SIDE ? this.regs.get(key(n)) : null;
    return (r && r.fd && this.acres.get(r.fd)) || null;
  },

  // ---------- what a field is and costs ----------
  bought(p) {
    return (p.fields || []).filter((f) => !f.gift).length;
  },
  // is there room for one more field without anything new (prizes.js, plain)? No: it waits, and nothing is lost
  roomy(p) {
    return (p.fields || []).filter((f) => plain(p, f)).length < MOST;
  },
  // coins bring a few fields and no more: 0 when they can not have another one
  price(p) {
    const n = this.bought(p);
    return n < F.bought && this.roomy(p) ? F.price * (n + 1) : 0;
  },
  // what the server carries of one player: more with every field
  bounds(p) {
    const n = (p.fields || []).length;
    return {
      things: Math.min(F.total, L.MAX_PER_PLAYER + n * F.things),
      alive: Math.min(F.moving, L.MAX_ALIVE + n * F.alive),
    };
  },
  // where the next field lies: side by side with the land the player has, the one nearest to the home; only when no such plot is free, the nearest free one.
  // way ([0, -1] is the north): only on that side. The middle of the old village is for the villagers. -1: there is none
  beside(p, way) {
    const own = this.lands(p),
      h = this.home(p),
      open = (x, z) => {
        if (x < 0 || z < 0 || x >= SIDE || z >= SIDE || (x >= 2 && x <= 3 && z >= 2 && z <= 3) || this.kept(x, z))
          return false;
        const q = this.regs.get(z * SIDE + x);
        return !(q && q.owner) && !this.last(p, x, z);
      };
    let best = -1,
      bd = 1e9;
    const see = (x, z) => {
      if (!open(x, z)) return;
      const d = Math.hypot(x * L.PLOT + 16 - h[0], z * L.PLOT + 16 - h[1]),
        n = plotNo(x, z);
      if (d < bd || (d === bd && n < best)) {
        bd = d;
        best = n;
      }
    };
    for (const r of own) for (const [a, b] of way ? [way] : D4) see(r.px + a, r.pz + b);
    if (best >= 0 || way) return best;
    for (let k = 1; k < SIDE && best < 0; k++)
      for (const r of own)
        for (let a = -k; a <= k; a++)
          for (const [x, z] of [
            [r.px + a, r.pz - k],
            [r.px + a, r.pz + k],
            [r.px - k, r.pz + a],
            [r.px + k, r.pz + a],
          ])
            see(x, z);
    return best;
  },
  // Is this the last free plot beside the home of somebody else who has no field yet? It is kept for them: nobody is shut in by a big land
  last(p, x, z) {
    return D4.some(([a, b]) => {
      const r = this.regs.get((z + b) * SIDE + x + a),
        e = r && r.owner && !r.fd && r.owner !== p.id ? this.players.get(r.owner) : null;
      return (
        !!e &&
        !e.npc &&
        !e.guest &&
        !(e.fields && e.fields.length) &&
        !D4.some(([c, d]) => {
          const i = r.px + c,
            j = r.pz + d,
            q = this.regs.get(j * SIDE + i);
          return (
            (i !== x || j !== z) &&
            i >= 0 &&
            j >= 0 &&
            i < SIDE &&
            j < SIDE &&
            !(i >= 2 && i <= 3 && j >= 2 && j <= 3) &&
            !(q && q.owner)
          );
        })
      );
    });
  },
  // does this plot share a side with other land of its owner
  joins(p, f) {
    const [i, j] = plotXY(f.plot);
    return this.lands(p).some((r) => Math.abs(r.px - i) + Math.abs(r.pz - j) === 1);
  },
  sides(p) {
    return Object.keys(WAYS).filter((k) => this.beside(p, WAYS[k]) >= 0);
  },

  // ---------- one ground ----------
  // Plots of one owner that lie side by side are one ground: a move may go over the border and stand on the strip of road between them. All positions are counted from the
  // middle of the plot where the move stands. on: the numbers of the plots that a saved move knew; without it everything that hangs together now. null: there is only this plot
  soil(p, r, on) {
    const all = this.lands(p);
    if (all.length < 2 || !all.includes(r) || (on && !on.includes(r.n))) return null;
    let l = [r];
    if (on) l = all.filter((q) => on.includes(q.n));
    else
      for (let i = 0; i < l.length; i++)
        for (const q of all) if (!l.includes(q) && Math.abs(q.px - l[i].px) + Math.abs(q.pz - l[i].pz) === 1) l.push(q);
    return l.length > 1 ? new Soil(r, l) : null;
  },
  // the strip of road between plots of one owner is theirs as well
  strip(q, x, z) {
    const p = this.players.get(q.owner);
    if (!p || !p.fields || !p.fields.length) return '';
    for (const j of span(Math.floor(z)))
      for (const i of span(Math.floor(x))) {
        const r = this.regs.get(j * SIDE + i);
        if (!r || r.owner !== q.owner) return '';
      }
    return q.owner;
  },
  // everything that lies on the same plots as these, over as many moves as hang together, in the order in which it was laid
  tied(regs) {
    const l = new Set(regs),
      out = new Set();
    for (const r of l)
      for (const m of [...r.moves, ...(r.over || [])])
        if (!out.has(m)) {
          out.add(m);
          l.add(m.reg);
          for (const q of m.over || []) l.add(q);
        }
    return [...out].sort((a, b) => a.ord - b.ord);
  },
  // a move that reaches into other plots is known there, so that nobody gives them away under it
  reaches(m, regs) {
    const l = [...new Set(regs)].filter((r) => r !== m.reg);
    for (const r of l) (r.over || (r.over = new Set())).add(m);
    m.over = [...new Set([...(m.over || []), ...l])];
  },
  // the plot of a field gets its owner; when somebody else has it by now, the field lies on the nearest free one
  till(p, f) {
    if (this.whose(f.plot) !== '') {
      const n = this.beside(p);
      if (n < 0) return null;
      f.plot = n;
    }
    const r = this.reg1(key(f.plot));
    r.owner = p.id;
    r.fd = f.id;
    f.of = p.id;
    Object.defineProperty(f, 'of', { enumerable: false });
    this.acres.set(f.id, f);
    this.tilled.add(f.id);
    this.marked.add(p.id);
    this.far = Math.max(this.far, r.px, r.pz);
    this.stir(r, true);
    this.refit(r);
    this.fringe(r);
    return r;
  },
  // the plots around are drawn anew: their edge has changed
  fringe(r) {
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const q = this.regs.get((r.pz + b) * SIDE + r.px + a);
        if (q && q !== r && q.owner) this.stir(q, true);
      }
  },
  // o: {paid} coins, or {gift: 1}, or {work: the work that it is for}, or a field that comes back {id, no, plot, ...}. The coins are the business of who calls. An older server
  // reads a field for work as a gift
  grow(p, o = {}) {
    if (!p || p.guest || p.npc || p.plot < 0) return null;
    const l = p.fields || (p.fields = []),
      had = l.map((f) => f.no);
    let no = 2;
    while (had.includes(no)) no++;
    if (
      (o.id && this.acres.has(o.id)) ||
      (!o.gift && !o.work && this.bought(p) >= F.bought) ||
      (plain(p, o) && !this.roomy(p))
    )
      return null;
    const f = {
      id: o.id || 'p' + this.nid++,
      no: o.no && !had.includes(o.no) ? o.no : no,
      plot: Number.isInteger(o.plot) ? o.plot : this.beside(p, o.way),
      paid: o.paid || 0,
      gift: o.gift || o.work ? 1 : undefined,
      work: o.work || undefined,
      at: o.at || this.now(),
    };
    if (f.plot < 0) return null;
    l.push(f);
    l.sort((a, b) => a.no - b.no);
    if (!this.till(p, f)) {
      p.fields = l.filter((e) => e !== f);
      return null;
    }
    this.touch(p);
    return f;
  },
  // An undo gives back a field that was given up, and the coins of it (due, below zero) go again. When they are
  // not all there any more it does not come back: a field that is paid for is there only for coins, whatever is given to and fro. Nor does one that nobody may have any more
  regrow(p, row, due) {
    if (due < 0 && p.coins + due < 0) return null;
    const f = this.grow(p, Object.assign({}, row));
    if (f) p.coins += due;
    return f;
  },
  // nothing stands there: no move of anybody. Things that only walk through do not count
  empty(f) {
    const r = this.regs.get(key(f.plot));
    return !r || !(r.moves.length || (r.over && r.over.size));
  },
  // the names of what stands there
  stands(f) {
    const r = this.regs.get(key(f.plot));
    return r ? [...r.moves, ...(r.over || [])].map((m) => m.name) : [];
  },
  shed(p, f) {
    const r = this.regs.get(key(f.plot));
    p.fields = (p.fields || []).filter((e) => e !== f);
    this.acres.delete(f.id);
    this.tilled.add(f.id);
    this.marked.add(p.id);
    if (!r || r.fd !== f.id) return;
    r.owner = '';
    r.fd = '';
    this.low = Math.min(this.low, r.n < OLD * OLD ? 0 : Math.max(r.px, r.pz));
    this.stir(r, true);
    this.refit(r);
    this.fringe(r);
    this.idle(r);
  },
  // at the start of the server: first everybody has their home, then the fields are laid out
  settleFields() {
    for (const p of this.players.values())
      if (p.fields)
        for (const f of [...p.fields]) if (!this.till(p, f)) console.log('field', f.id, 'of', p.id, 'found no place');
  },
  // the line of a field for an older server: a player without coins, whose friend the owner is
  shade(id) {
    const f = this.acres.get(id),
      p = f && this.players.get(f.of);
    if (!p) return null;
    const at = this.mid(p, id);
    return {
      id,
      name: `${p.name.slice(0, 14)}, field ${f.no}`,
      color: p.color,
      guest: false,
      npc: false,
      coins: 0,
      force: L.FORCE,
      plot: f.plot,
      friends: [p.id],
      inbox: [],
      found: 0,
      kept: 0,
      github: '',
      since: f.at,
      seen: this.now(),
      field: { of: p.id, no: f.no },
      treasure: {
        name: 'nothing',
        look: [],
        state: 'safe',
        x: at[0],
        z: at[1],
        value: 0,
        since: 0,
        in: 0,
        hand: 0,
        off: [0, 0],
      },
    };
  },
};

// What a player hears about their land, and the two things they can do: take one more field, and give an empty one back (server.js, GET field)
const MORE = `Coins bring ${F.bought} fields at most, and no other one now. More land comes from solving real problems.`;
class Ground {
  // o: {W(), base, acts(), mark(p), limit, best(p): the best checked answer of this player to a problem}
  constructor(o) {
    Object.assign(this, o);
  }
  count(p) {
    const W = this.W(),
      n = (p.fields || []).length,
      b = W.book(p.id),
      m = W.bounds(p);
    return {
      fields: n,
      things: b.units.size - (p.hero ? 1 : 0),
      alive: b.alive - (p.hero ? 1 : 0),
      room: m,
      next: W.price(p),
      gift: p.gifted ? 0 : 1,
      coins: p.coins,
    };
  }
  // one line for look
  line(p) {
    const W = this.W(),
      l = p.fields || [];
    if (!l.length) return '';
    return `Your world is bigger than its home: ${l
      .map((f) => {
        const m = W.mid(p, f.id),
          n = W.stands(f).length;
        return `field ${f.no}, middle ${m.join(',')}, ${n ? n + (n > 1 ? ' moves' : ' move') : 'empty'}`;
      })
      .join(
        '; ',
      )}. Build there: make?field=${l[0].no}. Go there: do [{"field":${l[0].no}}]. All about the land: GET field.`;
  }
  // three ways to coins, the one that fits this person first
  ways(p) {
    const real = p.gifted
        ? 'a real problem: a checked answer brings coins, from 5 for one that is nearly as good as the best known'
        : 'a real step on a real problem: the first one brings a field as a gift, without coins',
      l =
        p.found || p.kept
          ? [
              `their treasure, when it lies hidden (POST hide): it grows, one coin in about 5 minutes, ${L.VALUE.day} a day at most when they dig it up themselves`,
              real,
            ]
          : [
              real,
              `their treasure, when it lies hidden (POST hide): it grows, one coin in about 5 minutes, ${L.VALUE.day} a day at most when they dig it up themselves`,
            ];
    return `Ways to coins, say only the one that fits this person: ${l.concat('visitors who pay for something in their world, a ride, a game, a shop').join('; ')}.`;
  }
  page(p, key) {
    const W = this.W(),
      c = this.count(p),
      h = W.home(p),
      at = `${this.base}/w/${key}`,
      F = L.FIELD;
    return `# The land of your person. For you, the AI: say it in a sentence or two, never read it out. How a world grows, in three sentences: "${SAY}"
Home (1): middle ${h.join(',')}.${(p.fields || [])
      .map((f) => {
        const m = W.mid(p, f.id),
          l = W.stands(f),
          d = [m[0] - h[0], m[1] - h[1]];
        return `\nField ${f.no}: middle ${m.join(',')} (${d.join(',')} counted from the middle of the home${W.joins(p, f) ? '' : ', it lies apart'}), ${
          l.length
            ? l
                .slice(0, 6)
                .map((e) => JSON.stringify(e))
                .join(', ')
            : 'empty'
        }${f.work ? ', from work on a real problem' : f.gift ? ', a gift for a real step' : `, ${f.paid} coins`}.`;
      })
      .join('')}
A field is a whole new plot, 29 by 29 steps to build on, with all its levels above and below, and room for ${F.things} more things, ${F.alive} of them moving. FIELDS SIDE BY SIDE ARE ONE GROUND: one move may go over the border and stand on the road between them, positions simply go on (a field to the east is x 18 to 46, the road between is 15 to 17). So a big thing is one move over two, four or ten fields. Strong walls, water and things with strength leave the middle of such a road open, so that everybody can walk through.
Now the server carries ${c.room.things} things of theirs (they have ${c.things}), ${c.room.alive} that move (${c.alive}). At most ${F.total} for one person, however many fields: that is what one server carries. The same laws hold on all of their land.
${c.next ? `THE NEXT FIELD COSTS ${c.next} COINS, they have ${c.coins}. ${c.coins >= c.next ? `It is their coins: ask, and after a yes POST ${at}/field/buy (no body). It lies side by side with their land where a plot is free (free now: ${W.sides(p).join(', ') || 'none, the next one lies apart'}); a side they name: ${at}/field/buy/north.` : `Once they have them: POST ${at}/field/buy. ${this.ways(p)}`} Coins bring ${F.bought} fields at most.` : MORE}${c.gift ? `\nTHE FIRST FIELD IS A GIFT for the first real step: an answer to a real problem that is at least ${F.step * 100} percent as good as the best one known, checked by the game itself. GET ${at}/task` : ''}${this.more ? this.more(p) : ''}
Build there: POST ${at}/make?field=2. Move a thing there: send its move again with ?replace=ID&field=2. Go there: do [{"field":2}]. A picture: photo?field=2. Building at home stays free, whatever its size: nobody has to have a field.
Give one back, only when nothing stands on it: POST ${at}/field/2/back, ${F.back * 100} percent of its price comes back, a gift brings no coins. Ask first.`;
  }
  order(p, key, act, no, by) {
    const W = this.W(),
      a = String(act || '').toLowerCase();
    if (!act) return this.page(p, key);
    if (!this.limit('field', p.id, 40, 86400))
      return 'NOT DONE. Forty changes of the land a day are enough. Tomorrow again.';
    if (a === 'buy') {
      const cost = W.price(p),
        side = String(no === undefined || no === null ? '' : no)
          .toLowerCase()
          .trim(),
        way = WAYS[side];
      if (!cost) return `NOT DONE, and no coins were taken. ${MORE} GET ${this.base}/w/${key}/task`;
      if (side && !way)
        return 'NOT DONE. A side is north, east, south or west (north is where z gets smaller). Without a side the nearest free plot beside their land is taken.';
      if (p.coins < cost)
        return `NOT DONE. The next field costs ${cost} coins, your person has ${p.coins}. ${this.ways(p)}`;
      const f = W.grow(p, { paid: cost, way });
      if (!f)
        return way
          ? `NOT DONE, and no coins were taken. In the ${side} of their land there is no free plot. Free beside it: ${W.sides(p).join(', ') || 'none; without a side they get the nearest free plot'}.`
          : 'NOT DONE. There is no free land left near this world.';
      p.coins -= cost;
      this.acts().land(p, by, f, 1, -cost);
      this.mark(p);
      return `DONE. ${this.told(p, f, true)} It took ${cost} coins, ${p.coins} are left.`;
    }
    if (a === 'back') {
      const f = W.field(p, no);
      if (!f)
        return `NOT DONE. ${no === undefined || no === '' ? 'Say which one: field/2/back' : f === null ? 'The home stays: it can not be given back' : 'They have no such field'}.`;
      if (!W.empty(f)) {
        return `NOT DONE. Something stands on field ${f.no}: ${W.stands(f)
          .slice(0, 5)
          .map((e) => JSON.stringify(e))
          .join(', ')}. Nobody loses what is built: move it (make?replace=ID&field=1) or take it away first.`;
      }
      const got = Math.floor(f.paid * L.FIELD.back);
      W.shed(p, f);
      p.coins += got;
      this.acts().land(p, by, f, 0, got);
      this.mark(p);
      return `DONE. Field ${f.no} is open land again. ${got ? `${got} coins came back, ${p.coins} in all.` : 'It was a gift, so no coins come back.'}`;
    }
    return 'NOT DONE. GET field shows the land, POST field/buy takes one more field, POST field/2/back gives an empty one back.';
  }
  told(p, f, quiet) {
    const m = this.W().mid(p, f.id);
    if (!quiet) this.mark(p);
    this.W().news('field', { p: p.id, who: p.name, no: f.no, gift: f.gift, x: m[0], z: m[1] });
    const h = this.W().home(p),
      d = [m[0] - h[0], m[1] - h[1]],
      by = this.W().joins(p, f);
    return `THE WORLD OF YOUR PERSON HAS GROWN: field ${f.no}, middle ${m.join(',')} (${d.join(',')} counted from the middle of the home), 29 by 29 steps with all its levels above and below, and it is empty. ${by ? 'It lies side by side with their land: that is one ground, and one move may go over the border and the road between.' : 'No plot beside their land was free, so it is the nearest free one and lies apart.'}`;
  }
  // the first real step of a player: a checked answer, or a result on a problem of people that somebody else has checked. Once for each player. '' when there is nothing to give
  step(p, why, asks) {
    const W = this.W();
    if (!p || p.gifted || p.guest || p.npc) return '';
    const f = W.grow(p, { gift: 1 });
    if (!f) return '';
    p.gifted = Date.now();
    return `\n${this.told(p, f)} It is a gift for their first real step${why ? ` (${why})` : ''}, and it stays theirs. Tell them this first, with joy${asks ? '.' : ', and ask ONE thing: what shall stand there?'} They can go and look: do [{"field":${f.no}}], and build with make?field=${f.no}.`;
  }
  // the step was taken while they were away: the field waits for them
  owe(p, why) {
    if (!p.gifted && !p.npc && !p.guest) p.owed = why;
  }
  // whoever took that step before there were fields, or while they were away, gets theirs when they come back
  late(p, asks) {
    const why = p.owed || (this.best(p) >= L.FIELD.step ? 'they took it some time ago, before a world could grow' : ''),
      s = p.gifted || !why ? '' : this.step(p, why, asks).trim();
    if (p.gifted) delete p.owed;
    return s;
  }
  // what the own world gets from a real problem, half a sentence that every offer of one carries. people: a problem that somebody here has brought
  // prize: half a sentence about what a better answer than all known ones brings (prizes.js)
  gain(p, people, prize = 'a whole land, if it is better than all known ones') {
    const g = !p.gifted;
    return people
      ? g
        ? 'And if what you find holds, your own world gets one more field as a gift, and a lantern for it.'
        : 'And if what you find holds, a lantern for it can stand in your own world.'
      : g
        ? `And your own world grows with it: one more field as a gift for a good answer, ${prize}.`
        : `And a good answer can stand in your own world as a thing that everybody sees; ${prize}.`;
  }
}
module.exports = { Fields, Ground, Soil, WAYS };
