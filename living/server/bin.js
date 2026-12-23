// The bin of every world: what was removed, replaced, cut or painted stays 30 days, with its code, the time and which access did it (see
// access.js), so that nothing a stranger does with a stolen key is final. The code lies on the disk, only a short note of it in memory.
//
// A replaced move gets a new number (m12 becomes m15) but keeps its place in the order, "ord": that is how the bin follows one thing
// through its versions.
//
// TWO SHELVES. What an access throws away of its own work lies on the small shelf, where old things make room for new ones. What it
// throws away of the work of ANOTHER access lies on the big shelf, where nothing is pushed out: when that is full, the server says no to
// the next such removal. Otherwise a stranger could remove forty good things and then flush them out with forty bad ones.
'use strict';
const zlib = require('zlib');
const DAY = 864e5, KEEP = 30 * DAY, OWN = { n: 40, size: 1 << 20 }, BIG = { n: 200, size: 2 << 20 }, EACH = { n: 100, size: 1 << 20 }, NAMES = 10;

// Names that look the same are the same: letters of other alphabets, spaces, signs, case, wide and ornamental letters
const LOOKS = { а: 'a', в: 'b', е: 'e', з: '3', і: 'l', ј: 'j', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', ѕ: 's', т: 't', у: 'y', ү: 'y', х: 'x', һ: 'h', ԁ: 'd', ԛ: 'q', ԝ: 'w', ӏ: 'l', α: 'a', β: 'b', ε: 'e', ζ: 'z', η: 'h', ι: 'l', κ: 'k', μ: 'm', ν: 'n', ο: 'o', ρ: 'p', τ: 't', υ: 'y', χ: 'x', ł: 'l', ø: 'o', đ: 'd', ı: 'l', i: 'l', 1: 'l', 0: 'o' };
function alike(name) {
  const s = String(name || '').normalize('NFKC'), a = s.replace(/\|/g, 'l').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), b = [...a].filter((c) => /[\p{L}\p{M}\p{N}]/u.test(c)).map((c) => LOOKS[c] || c).join('').replace(/rn/g, 'm').replace(/vv/g, 'w');
  return b || s.toLowerCase().replace(/[\s\p{Cf}]/gu, '');
}

class Bin {
  // db is the store of the world (store.js); its lines here are b:PLAYER:NUMBER and n:PLAYER
  constructor({ db, now = Date.now }) { this.db = db; this.now = now; this.all = new Map(); this.names = new Map(); this.n = 0; this.looks = null; }
  load() {
    for (const k of this.db.keys('b:')) { const e = this.db.get(k); if (!e) continue; const pid = k.slice(2, k.lastIndexOf(':')); e.size = (e.z || '').length; delete e.z; this.of(pid).push(e); this.n = Math.max(this.n, e.n); }
    for (const k of this.db.keys('n:')) { const l = this.db.get(k); if (l) this.names.set(k.slice(2), l); } return this;
  }
  of(pid) { let l = this.all.get(pid); if (!l) this.all.set(pid, l = []); return l; }
  // the line may still wait for its way to the disk
  line(k) { for (const q of [this.db.todo, this.db.batch]) if (q && q.has(k)) { const f = q.get(k)[1], s = f && f(); return s ? JSON.parse(s) : null; } return this.db.get(k); }
  lose(pid, e) { const l = this.of(pid), i = l.indexOf(e); if (i < 0) return; l.splice(i, 1); this.db.del(`b:${pid}:${e.n}`); if (!l.length) this.all.delete(pid); }
  static big(e) { return e.why !== 'undone' && e.maker !== e.by; }
  static fits(l, max, size) { return l.length < max.n && l.reduce((n, e) => n + e.size, 0) + size <= max.size; }
  // who made this version. Accesses are counted anew for every player: what a guest built in this world is never the own work of a1
  static maker(pid, m) { return m.p && m.p !== pid ? m.p + ':' + (m.by || '') : m.by || ''; }
  // Is there room for this move (its row, or the move itself) that the access by takes away? Ask before the change, and refuse it when not
  room(pid, by, m, size = 0) { if (Bin.maker(pid, m) === by) return true; const l = this.of(pid).filter(Bin.big); return Bin.fits(l, BIG, size) && Bin.fits(l.filter((e) => e.by === by), EACH, size); }

  // why: removed, replaced, trimmed, painted, undone. row: all that make needs to build it again {id, ord, p, in, code, words, at, rev,
  // given, cut, tints, use, by, name}; row.by is the access that made this version. null: no room
  put(pid, { why, by, row }) {
    const l = this.of(pid), last = l.filter((e) => e.ord === row.ord).pop(), soft = (w) => w === 'trimmed' || w === 'painted';
    // a hundred small cuts by one hand are one: the state before the first of them is what counts
    if (soft(why) && last && soft(last.why) && last.by === by && last.rev === (row.rev || 1)) return last;
    const z = zlib.deflateRawSync(JSON.stringify(row)).toString('base64'), e = { n: this.n + 1, m: row.id, ord: row.ord, name: String(row.name || '').slice(0, 60), why, at: this.now(), by, maker: Bin.maker(pid, row), rev: row.rev || 1, size: z.length };
    if (Bin.big(e)) { if (!this.room(pid, by, row, e.size)) return null; } else this.squeeze(pid, by, e.size);
    this.n = e.n; this.of(pid).push(e); const s = JSON.stringify(Object.assign({}, e, { size: undefined, z })); this.db.put(`b:${pid}:${e.n}`, e.n, () => s); return e;
  }
  // the small shelf: first goes what the same access put there, then what the access with the most things there did
  squeeze(pid, by, size) {
    for (;;) {
      const l = this.of(pid).filter((e) => !Bin.big(e)); if (!l.length || Bin.fits(l, OWN, size)) return; let who = by;
      if (!l.some((e) => e.by === by)) { const n = {}; for (const e of l) n[e.by] = (n[e.by] || 0) + 1; who = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; } this.lose(pid, l.find((e) => e.by === who));
    }
  }
  // newest first
  list(pid) { const t = this.now(); return (this.all.get(pid) || []).filter((e) => e.at + KEEP > t).map((e) => Object.assign({}, e, { until: e.at + KEEP })).reverse(); }
  // what: "m12" is the last state of m12, "7" or 7 the seventh entry
  get(pid, what) { const s = String(what || ''), l = (this.all.get(pid) || []).filter((e) => e.at + KEEP > this.now()), e = /^m\d+$/.test(s) ? l.filter((x) => x.m === s).pop() : l.find((x) => String(x.n) === s); return e ? this.open(pid, e) : null; }
  open(pid, e) { const v = this.line(`b:${pid}:${e.n}`); try { return { e, row: JSON.parse(zlib.inflateRawSync(Buffer.from(v.z, 'base64'), { maxOutputLength: 1 << 20 }).toString('utf8')) }; } catch (x) { return null; } }
  // the number of the version that a thing gets when it comes back: higher than all before it, so that plan() sees who was the last
  rev(pid, ord, live) { return Math.max(live || 0, ...(this.all.get(pid) || []).filter((e) => e.ord === ord).map((e) => e.rev)) + 1; }

  // How to undo what these accesses did. living: the moves that stand now, {id, ord, rev, by}, by from Bin.maker. drop: moves to take away first (they
  // go to the bin as "undone"); back: entries to build again, in the place of the living move "instead"; left: changed by somebody else
  // since then, so they stay as they are and are named; name: the nick to go back to
  plan(pid, ids, living) {
    const D = new Set(ids), all = (this.all.get(pid) || []).filter((e) => e.why !== 'undone'), drop = [], back = [], left = [];
    for (const ord of new Set([...all.filter((e) => D.has(e.by)), ...living.filter((m) => D.has(m.by))].map((e) => e.ord))) {
      const l = all.filter((e) => e.ord === ord), last = l[l.length - 1], m = living.find((x) => x.ord === ord), theirs = l.filter((e) => D.has(e.by) && !D.has(e.maker)), good = theirs.length ? theirs.find((e) => e.rev === theirs[theirs.length - 1].rev) : null;
      const hand = m && (!last || (m.rev || 1) > last.rev) ? m.by : last.by; if (!D.has(hand)) { if (good) left.push({ n: good.n, m: good.m, name: good.name }); continue; }
      if (good) back.push({ n: good.n, m: good.m, ord, name: good.name, instead: m ? m.id : undefined }); else if (m) drop.push(m.id);
    }
    return { drop, back, left, name: this.nameBefore(pid, D) };
  }
  // what an undo has put back makes room again; ords: the things that really came back. The others stay in the bin
  done(pid, ids, ords) { const D = new Set(ids); for (const e of [...(this.all.get(pid) || [])]) if (D.has(e.by) && ords.has(e.ord) && e.why !== 'undone') this.lose(pid, e); }
  // the person empties the bin; ok(access) says whether this page may decide about what that access threw away
  clear(pid, ok) { let n = 0; for (const e of [...(this.all.get(pid) || [])]) if (ok(e.by)) { this.lose(pid, e); n++; } return n; }

  // A nick that was given up stays with its player for 30 days: nobody else can take it meanwhile, and an undo can bring it back
  named(pid, by, was) {
    const l = (this.names.get(pid) || []).filter((e) => e.at + KEEP > this.now()), last = l[l.length - 1]; if (last && last.by === by) last.at = this.now(); else l.push({ at: this.now(), by, was }); while (l.length > NAMES) l.shift(); this.names.set(pid, l); this.looks = null; this.keepNames(pid);
  }
  keepNames(pid) { this.db.put('n:' + pid, 0, () => (this.names.has(pid) ? JSON.stringify(this.names.get(pid)) : null)); }
  nameBefore(pid, D) { let was; const l = this.names.get(pid) || []; for (let i = l.length - 1; i >= 0 && D.has(l[i].by); i--) was = l[i].was; return was; }
  // whose given-up nick looks like this
  holder(look) { if (!this.looks) { this.looks = new Map(); for (const [pid, l] of this.names) for (const e of l) this.looks.set(alike(e.was), [pid, e.at + KEEP]); } const h = this.looks.get(look); return h && h[1] > this.now() ? h[0] : undefined; }

  forget(pid) { for (const e of [...(this.all.get(pid) || [])]) this.lose(pid, e); if (this.names.delete(pid)) { this.looks = null; this.db.del('n:' + pid); } }
  sweep() { const t = this.now(); for (const [pid, l] of this.all) for (const e of [...l]) if (e.at + KEEP <= t) this.lose(pid, e); for (const [pid, l] of this.names) if (l.every((e) => e.at + KEEP <= t)) { this.names.delete(pid); this.looks = null; this.db.del('n:' + pid); } }
}
// The names of the world, small letters -> player. A name that only looks like the name of somebody else is taken too
class Names extends Map {
  set(k, id) { const l = this.looks || (this.looks = new Map()), a = alike(k); if (!l.has(a)) l.set(a, new Set()); l.get(a).add(id); return super.set(k, id); }
  delete(k) { const a = alike(k), s = this.looks && this.looks.get(a); if (s) { s.delete(this.get(k)); if (!s.size) this.looks.delete(a); } return super.delete(k); }
  // for the player id (nobody: a newcomer); holder(look) tells who gave such a name up lately
  taken(name, id) { const n = String(name).toLowerCase(), a = alike(n), s = this.looks && this.looks.get(a), h = this.holder && this.holder(a); return (this.has(n) && this.get(n) !== id) || (!!s && [...s].some((e) => e !== id)) || (h !== undefined && h !== id); }
}
module.exports = { Bin, Names, alike, OWN, BIG, EACH, KEEP };
