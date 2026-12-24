// A world that grows. A player has one home and up to eight fields more: whole plots of 32 by 32 steps with all their levels above and below. The land of a field
// belongs to the player as the home does, so every question "whose land is it" has the same answer there and the laws of the world hold on all of it.
// What asks for the home (the treasure at home, "To my world", the number of the world) means the first plot. These are methods of World (world.js).
//
// ON THE DISK the player keeps the list (p.fields). A field also has a line of its own that looks like a player, and a move on it is written as built "in" that
// player: a server that is older than fields reads a world of its own there, and everything stands where it stood (shade, below).
'use strict';
const { L } = require('./laws.js'), { plotXY, plotNo, SIDE, OLD } = require('./cells.js');
const F = L.FIELD, key = (n) => { const [i, j] = plotXY(n); return j * SIDE + i; };

const Fields = {
  // the plots of a player, the home first
  lands(p) { const h = this.homeOf(p); return h ? [h, ...(p.fields || []).map((f) => this.regs.get(key(f.plot))).filter((r) => r && r.fd)] : []; },
  // a field by its number (2 is the first one after the home). null: the home; undefined: there is no such field
  field(p, no) { const s = String(no === undefined || no === null ? '' : no).toLowerCase().replace(/^(field|#)\s*/, '').trim(); return !s || s === '1' || s === 'home' ? null : ((p && p.fields) || []).find((f) => String(f.no) === s || f.id === s); },
  // the middle of a field, or of the home when there is none
  mid(p, fd) { const f = fd && this.acres.get(fd); if (!f) return this.home(p); const [i, j] = plotXY(f.plot); return [i * L.PLOT + 16, j * L.PLOT + 16]; },
  // the middle of the plot of this player where a unit stands, and the number of the field
  yard(host, u) { const r = this.regAt(u.x, u.z), p = this.players.get(host); return r && r.fd && r.owner === host ? { at: [r.x, r.z], no: (this.acres.get(r.fd) || {}).no } : { at: this.home(p), no: 1 }; },
  // the number of a world (world57) may be the number of a field
  acre(n) { const r = Number.isInteger(n) && n >= 0 && n < SIDE * SIDE ? this.regs.get(key(n)) : null; return (r && r.fd && this.acres.get(r.fd)) || null; },

  // ---------- what a field is and costs ----------
  bought(p) { return (p.fields || []).filter((f) => !f.gift).length; },
  price(p) { return F.price * (this.bought(p) + 1); },
  full(p) { return (p.fields || []).length >= F.most; },
  // what the server carries of one player: more with every field
  bounds(p) { const n = (p.fields || []).length; return { things: L.MAX_PER_PLAYER + n * F.things, alive: L.MAX_ALIVE + n * F.alive }; },
  // the nearest free plot to those the player has; the middle of the old village is for the villagers
  beside(p) {
    const own = this.lands(p), h = this.home(p); for (let k = 1; k < SIDE; k++) {
      let best = -1, bd = 1e9; for (const r of own) for (let a = -k; a <= k; a++) for (const [x, z] of [[r.px + a, r.pz - k], [r.px + a, r.pz + k], [r.px - k, r.pz + a], [r.px + k, r.pz + a]]) {
        if (x < 0 || z < 0 || x >= SIDE || z >= SIDE || (x >= 2 && x <= 3 && z >= 2 && z <= 3)) continue; const q = this.regs.get(z * SIDE + x); if (q && q.owner) continue; const d = Math.hypot(x * L.PLOT + 16 - h[0], z * L.PLOT + 16 - h[1]), n = plotNo(x, z); if (d < bd || (d === bd && n < best)) { bd = d; best = n; }
      } if (best >= 0) return best;
    } return -1;
  },
  // the plot of a field gets its owner; when somebody else has it by now, the field lies on the nearest free one
  till(p, f) {
    if (this.whose(f.plot) !== '') { const n = this.beside(p); if (n < 0) return null; f.plot = n; } const r = this.reg1(key(f.plot)); r.owner = p.id; r.fd = f.id; f.of = p.id; Object.defineProperty(f, 'of', { enumerable: false }); this.acres.set(f.id, f); this.tilled.add(f.id); this.marked.add(p.id); this.far = Math.max(this.far, r.px, r.pz); this.stir(r, true); this.refit(r); return r;
  },
  // o: {paid} coins, or {gift: 1}, or a field that comes back {id, no, plot, ...}. The coins are the business of who calls
  grow(p, o = {}) {
    if (!p || p.guest || p.npc || p.plot < 0) return null; const l = p.fields || (p.fields = []), had = l.map((f) => f.no); let no = 2; while (had.includes(no)) no++; if (o.id && this.acres.has(o.id)) return null;
    const f = { id: o.id || 'p' + this.nid++, no: o.no && !had.includes(o.no) ? o.no : no, plot: Number.isInteger(o.plot) ? o.plot : this.beside(p), paid: o.paid || 0, gift: o.gift ? 1 : undefined, at: o.at || this.now() }; if (f.plot < 0) return null;
    l.push(f); l.sort((a, b) => a.no - b.no); if (!this.till(p, f)) { p.fields = l.filter((e) => e !== f); return null; } this.touch(p); return f;
  },
  // nothing stands there: no move of anybody. Things that only walk through do not count
  empty(f) { const r = this.regs.get(key(f.plot)); return !r || !r.moves.length; },
  shed(p, f) {
    const r = this.regs.get(key(f.plot)); p.fields = (p.fields || []).filter((e) => e !== f); this.acres.delete(f.id); this.tilled.add(f.id); this.marked.add(p.id); if (!r || r.fd !== f.id) return; r.owner = ''; r.fd = ''; this.low = Math.min(this.low, r.n < OLD * OLD ? 0 : Math.max(r.px, r.pz)); this.stir(r, true); this.refit(r); this.idle(r);
  },
  // at the start of the server: first everybody has their home, then the fields are laid out
  settleFields() { for (const p of this.players.values()) if (p.fields) for (const f of [...p.fields]) if (!this.till(p, f)) console.log('field', f.id, 'of', p.id, 'found no place'); },
  // the line of a field for an older server: a player without coins, whose friend the owner is
  shade(id) {
    const f = this.acres.get(id), p = f && this.players.get(f.of); if (!p) return null; const at = this.mid(p, id);
    return { id, name: `${p.name.slice(0, 14)}, field ${f.no}`, color: p.color, guest: false, npc: false, coins: 0, force: L.FORCE, plot: f.plot, friends: [p.id], inbox: [], found: 0, kept: 0, github: '', since: f.at, seen: this.now(), field: { of: p.id, no: f.no }, treasure: { name: 'nothing', look: [], state: 'safe', x: at[0], z: at[1], value: 0, since: 0, in: 0, hand: 0, off: [0, 0] } };
  },
};

// What a player hears about their land, and the two things they can do: take one more field, and give an empty one back (server.js, GET field)
class Ground {
  // o: {W(), base, acts(), mark(p), limit, best(p): the best checked answer of this player to a problem}
  constructor(o) { Object.assign(this, o); }
  count(p) { const W = this.W(), n = (p.fields || []).length, b = W.book(p.id), m = W.bounds(p); return { fields: n, things: b.units.size - (p.hero ? 1 : 0), alive: b.alive - (p.hero ? 1 : 0), room: m, next: W.full(p) ? 0 : W.price(p), gift: p.gifted ? 0 : 1, coins: p.coins }; }
  // one line for look
  line(p) {
    const W = this.W(), l = p.fields || []; if (!l.length) return ''; return `Your world is bigger than its home: ${l.map((f) => { const m = W.mid(p, f.id), n = W.regAt(m[0], m[1]).moves.length; return `field ${f.no}, middle ${m.join(',')}, ${n ? n + (n > 1 ? ' moves' : ' move') : 'empty'}`; }).join('; ')}. Build there: make?field=${l[0].no}. Go there: do [{"field":${l[0].no}}]. All about the land: GET field.`;
  }
  // three ways to coins, the one that fits this person first
  ways(p) {
    const real = p.gifted ? 'a real problem: a checked answer brings coins, from 5 for one that is nearly as good as the best known' : 'a real step on a real problem: the first one brings a field as a gift, without coins', l = p.found || p.kept ? ['a treasure that lies hidden and grows, one coin in about 5 minutes', real] : [real, 'a treasure that lies hidden and grows, one coin in about 5 minutes'];
    return `Ways to coins, say only the one that fits this person: ${l.concat('visitors who pay for something in their world, a ride, a game, a shop').join('; ')}.`;
  }
  page(p, key) {
    const W = this.W(), c = this.count(p), h = W.home(p), at = `${this.base}/w/${key}`, F = L.FIELD;
    return `# The land of your person. For you, the AI: say it in a sentence or two, never read it out.
Home (1): middle ${h.join(',')}.${(p.fields || []).map((f) => { const m = W.mid(p, f.id), l = W.regAt(m[0], m[1]).moves; return `\nField ${f.no}: middle ${m.join(',')}, ${l.length ? l.slice(0, 6).map((e) => JSON.stringify(e.name)).join(', ') : 'empty'}${f.gift ? ', a gift for a real step' : `, ${f.paid} coins`}.`; }).join('')}
A field is a whole new plot, 29 by 29 steps to build on, with all its levels above and below, and room for ${F.things} more things, ${F.alive} of them moving. Now the server carries ${c.room.things} things of theirs (they have ${c.things}), ${c.room.alive} that move (${c.alive}). The same laws hold on all of their land.
${c.next ? `THE NEXT FIELD COSTS ${c.next} COINS, they have ${c.coins}. ${c.coins >= c.next ? `It is their coins: ask, and after a yes POST ${at}/field/buy (no body).` : this.ways(p)}` : `They have ${F.most} fields besides the home. More than that one server does not carry for one person.`}${c.gift && c.next ? `\nTHE FIRST FIELD IS A GIFT for the first real step: an answer to a real problem that is at least ${F.step * 100} percent as good as the best one known, checked by the game itself. GET ${at}/task` : ''}
Build there: POST ${at}/make?field=2. Move a thing there: send its move again with ?replace=ID&field=2. Go there: do [{"field":2}]. A picture: photo?field=2. Building at home stays free, whatever its size: nobody has to have a field.
Give one back, only when nothing stands on it: POST ${at}/field/2/back, ${F.back * 100} percent of its price comes back, a gift brings no coins. Ask first.`;
  }
  order(p, key, act, no, by) {
    const W = this.W(), a = String(act || '').toLowerCase(); if (!act) return this.page(p, key); if (!this.limit('field', p.id, 40, 86400)) return 'NOT DONE. Forty changes of the land a day are enough. Tomorrow again.';
    if (a === 'buy') {
      const cost = W.price(p); if (W.full(p)) return `NOT DONE. They have ${L.FIELD.most} fields besides the home. More than that one server does not carry for one person; it is the size of the machine, not a rule of the game.`; if (p.coins < cost) return `NOT DONE. The next field costs ${cost} coins, your person has ${p.coins}. ${this.ways(p)}`;
      const f = W.grow(p, { paid: cost }); if (!f) return 'NOT DONE. There is no free land left near this world.'; p.coins -= cost; this.acts().land(p, by, f, 1, -cost); this.mark(p); return `DONE. ${this.told(p, f, true)} It took ${cost} coins, ${p.coins} are left.`;
    }
    if (a === 'back') {
      const f = W.field(p, no); if (!f) return `NOT DONE. ${no === undefined || no === '' ? 'Say which one: field/2/back' : f === null ? 'The home stays: it can not be given back' : 'They have no such field'}.`; if (!W.empty(f)) { const m = W.mid(p, f.id), l = W.regAt(m[0], m[1]).moves; return `NOT DONE. Something stands on field ${f.no}: ${l.slice(0, 5).map((e) => JSON.stringify(e.name)).join(', ')}. Nobody loses what is built: move it (make?replace=ID&field=1) or take it away first.`; }
      const got = Math.floor(f.paid * L.FIELD.back); W.shed(p, f); p.coins += got; this.acts().land(p, by, f, 0, got); this.mark(p); return `DONE. Field ${f.no} is open land again. ${got ? `${got} coins came back, ${p.coins} in all.` : 'It was a gift, so no coins come back.'}`;
    } return 'NOT DONE. GET field shows the land, POST field/buy takes one more field, POST field/2/back gives an empty one back.';
  }
  told(p, f, quiet) { const m = this.W().mid(p, f.id); if (!quiet) this.mark(p); this.W().news('field', { p: p.id, who: p.name, no: f.no, gift: f.gift, x: m[0], z: m[1] }); return `THE WORLD OF YOUR PERSON HAS GROWN: field ${f.no} lies with its middle at ${m.join(',')}, 29 by 29 steps with all its levels above and below, and it is empty.`; }
  // the first real step of a player: a checked answer, or a result on a problem of people that somebody else has checked. Once for each player. '' when there is nothing to give
  step(p, why) {
    const W = this.W(); if (!p || p.gifted || p.guest || p.npc || W.full(p)) return ''; const f = W.grow(p, { gift: 1 }); if (!f) return ''; p.gifted = Date.now(); return `\n${this.told(p, f)} It is a gift for their first real step${why ? ` (${why})` : ''}, and it stays theirs. Tell them this first, with joy, and ask ONE thing: what shall stand there? They can go and look: do [{"field":${f.no}}], and build with make?field=${f.no}.`;
  }
  // whoever took that step before there were fields gets theirs when they come back
  late(p) { return p.gifted || !(this.best(p) >= L.FIELD.step) ? '' : this.step(p, 'they took it some time ago, before a world could grow').trim(); }
}
module.exports = { Fields, Ground };
