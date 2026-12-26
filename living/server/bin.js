// The bin and the diary of every world. Whatever a player or one of their accesses (access.js) changes leaves an entry here for 30 days: when,
// which access, which thing, and the version that stood BEFORE the change, with its code. So the world can be put back to any moment of
// that time (story.js asks, plan answers), and nothing a stranger does with a stolen key is final. The code lies on the disk, only a short
// note of it in memory. "made" and "back" (nothing stood there before) are notes without code.
//
// A replaced move gets a new number (m12 becomes m15) but keeps its place in the order, "ord": that is how the bin follows one thing
// through its versions.
//
// Beside the things and the nick the diary keeps ACTS (acts.js): friends, letters, coins. They are notes, d:PLAYER:NUMBER, and count with the same numbers.
//
// FOUR SHELVES, because a stranger may throw away good things and then try to flush them out with bad ones, also with the line of a chat
// that the owner uses too, when both are one access for the server:
//  other  the work of ANOTHER access. Nothing is pushed out. When it is full, the server says no to the next such removal.
//  long   the own work that stood five minutes or longer. In the first day nothing is pushed out (only the colours between two colours);
//         when it is full of things of one day, the server says no. Older ones make room, first what stood the shortest time.
//  churn  the own work of a few minutes: a chat that tries and tries again. Old ones make room for new ones, first those that are not among the last ten of their thing.
//  spent  what a "take back" took away, what came home from the world of somebody else (left), and what it has put back already. The last two of them are never pushed out.
// What is pushed out keeps its note without the code: the diary still tells that it happened.
'use strict';
const zlib = require('zlib');
const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5,
  KEEP = 30 * DAY,
  GAP = 5 * MIN,
  STATES = 10, // so many earlier states of one thing go last from the shelf of tries
  OWN = { n: 200, size: 2 << 20 },
  LONG = { n: 400, size: 3 << 20 },
  BIG = { n: 200, size: 2 << 20 },
  EACH = { n: 100, size: 1 << 20 },
  SPENT = { n: 400, size: 3 << 20 },
  NOTES = 1000,
  NAMES = 160,
  MAIL = 600,
  TIES = 1500,
  mail = (e) => e.why === 'letter' || e.why === 'paid' || e.why === 'noted' || e.why === 'dug' || e.why === 'problem';
const soft = (w) => w === 'trimmed' || w === 'painted',
  fresh = (w) => w === 'made' || w === 'back';

// Names that look the same are the same: letters of other alphabets, spaces, signs, case, wide and ornamental letters
const LOOKS = {
  а: 'a',
  в: 'b',
  е: 'e',
  з: '3',
  і: 'l',
  ј: 'j',
  к: 'k',
  м: 'm',
  н: 'h',
  о: 'o',
  р: 'p',
  с: 'c',
  ѕ: 's',
  т: 't',
  у: 'y',
  ү: 'y',
  х: 'x',
  һ: 'h',
  ԁ: 'd',
  ԛ: 'q',
  ԝ: 'w',
  ӏ: 'l',
  α: 'a',
  β: 'b',
  ε: 'e',
  ζ: 'z',
  η: 'h',
  ι: 'l',
  κ: 'k',
  μ: 'm',
  ν: 'n',
  ο: 'o',
  ρ: 'p',
  τ: 't',
  υ: 'y',
  χ: 'x',
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ı: 'l',
  i: 'l',
  1: 'l',
  0: 'o',
};
function alike(name) {
  const s = String(name || '').normalize('NFKC'),
    a = s
      .replace(/\|/g, 'l')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''),
    b = [...a]
      .filter((c) => /[\p{L}\p{M}\p{N}]/u.test(c))
      .map((c) => LOOKS[c] || c)
      .join('')
      .replace(/rn/g, 'm')
      .replace(/vv/g, 'w');
  return b || s.toLowerCase().replace(/[\s\p{Cf}]/gu, '');
}

// Names that sound like the game itself, or like the people who keep it: whoever wears one could tell others what "the game" wants from them. Compared as they look
// (alike), so that spaces, dots, digits and letters of another alphabet hide nothing. PART: anywhere in the name; WORD: as a word of it; WHOLE: when nothing else is said
const face = (s) =>
    alike(String(s).replace(/@/g, 'a'))
      .replace(/[3457]/g, (c) => ({ 3: 'e', 4: 'a', 5: 's', 7: 't' })[c])
      .replace(/(.)\1+/gu, '$1'),
  faces = (s) => new Set(s.split(' ').map(face));
const PART = faces(
    'millionmoves shramko administrator moderator миллионмувс миллионходов шрамко администратор модератор адміністратор',
  ),
  WORD = faces('admin admins sysadmin anthropic админ админы адмін'),
  WHOLE = faces(
    'claude system game keeper keepers gamekeeper gamemaster support official staff developer developers система игра хранитель хранители поддержка разработчик разработчики клод гра підтримка розробник gra wsparcie sistema juego soporte spiel',
  ),
  FILL = faces(
    'the a an of this from real official ai bot code team message messages support help and эта от команда бот ии сообщение помощь',
  );
function official(name) {
  const s = String(name || '')
      .normalize('NFKC')
      .replace(/\p{Cf}/gu, ''),
    split = (t) => t.split(/[^\p{L}\p{N}\p{M}@|]+/u).filter(Boolean),
    bare = (t) => t.replace(/^\d+|\d+$/g, ''),
    all = [split(s), split(s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))];
  for (const l of [...all, ...all.map((e) => e.map(bare).filter(Boolean))]) {
    const f = l.map(face),
      one = face(l.join(''));
    if (
      [...PART].some((w) => one.includes(w)) ||
      f.some((w) => WORD.has(w)) ||
      WORD.has(one) ||
      WHOLE.has(one) ||
      (f.some((w) => WHOLE.has(w)) && f.every((w) => WHOLE.has(w) || FILL.has(w)))
    )
      return true;
  }
  return false;
}
const OTHER = ['Quiet Otter', 'Bright Fox', 'Curious Wren', 'Brave Comet', 'Little Storm', 'Paper Boat'],
  A_PLAYER = ' (a player)';
const notOurs = (name) =>
  `"${name}" sounds like the game itself or the people who keep it, and others would believe that the game speaks to them. Another one is free, for example "${OTHER[String(name).length % OTHER.length]}".`;

class Bin {
  // db is the store of the world (store.js); its lines here are b:PLAYER:NUMBER, d:PLAYER:NUMBER and n:PLAYER
  constructor({ db, now = Date.now }) {
    this.db = db;
    this.now = now;
    this.all = new Map();
    this.names = new Map();
    this.acts = new Map();
    this.n = 0;
    this.looks = null;
    this.came = () => 0; /* when the last new access came into this world (entry.js) */
  }
  load() {
    for (const k of this.db.keys('b:')) {
      const e = this.db.get(k);
      if (!e) continue;
      const pid = k.slice(2, k.lastIndexOf(':'));
      e.size = (e.z || '').length;
      delete e.z;
      this.of(pid).push(e);
      this.n = Math.max(this.n, e.n);
    }
    for (const l of this.all.values()) l.sort((a, b) => a.n - b.n);
    for (const k of this.db.keys('n:')) {
      const l = this.db.get(k);
      if (l) {
        this.names.set(k.slice(2), l);
        for (const e of l) this.n = Math.max(this.n, e.n || 0);
      }
    }
    for (const k of this.db.keys('d:')) {
      const e = this.db.get(k),
        pid = k.slice(2, k.lastIndexOf(':'));
      if (!e) continue;
      if (!this.acts.has(pid)) this.acts.set(pid, []);
      this.acts.get(pid).push(e);
      this.n = Math.max(this.n, e.n);
    }
    for (const l of this.acts.values()) l.sort((a, b) => a.n - b.n);
    return this;
  }
  of(pid) {
    let l = this.all.get(pid);
    if (!l) this.all.set(pid, (l = []));
    return l;
  }
  // the line may still wait for its way to the disk
  line(k) {
    for (const q of [this.db.todo, this.db.batch])
      if (q && q.has(k)) {
        const f = q.get(k)[1],
          s = f && f();
        return s ? JSON.parse(s) : null;
      }
    return this.db.get(k);
  }
  lose(pid, e) {
    const l = this.of(pid),
      i = l.indexOf(e);
    if (i < 0) return;
    l.splice(i, 1);
    this.db.del(`b:${pid}:${e.n}`);
    if (!l.length) this.all.delete(pid);
  }
  // the code is given up, the note stays
  thin(pid, e) {
    e.size = 0;
    delete e.free;
    this.write(pid, e);
  }
  write(pid, e, z) {
    const s = JSON.stringify(Object.assign({}, e, { size: undefined, z }));
    this.db.put(`b:${pid}:${e.n}`, e.n, () => s);
  }
  // on which shelf an entry lies; '' for a note
  static shelf(e) {
    return !e.size
      ? ''
      : e.free || e.why === 'undone' || e.why === 'left'
        ? 'spent'
        : e.maker !== e.by
          ? 'other'
          : e.stood >= GAP
            ? 'long'
            : 'churn';
  }
  shelf(pid, name) {
    return this.of(pid).filter((e) => Bin.shelf(e) === name);
  }
  static fits(l, max, size) {
    return l.length < max.n && l.reduce((n, e) => n + e.size, 0) + size <= max.size;
  }
  // who made this version. Accesses are counted anew for every player: what a guest built in this world is never the own work of a1
  static maker(pid, m) {
    return m.p && m.p !== pid ? m.p + ':' + (m.by || '') : m.by || '';
  }
  last(pid, ord) {
    const l = this.all.get(pid) || [];
    for (let i = l.length - 1; i >= 0; i--) if (l[i].ord === ord) return l[i];
  }
  // how long the version that stands now has stood
  stood(pid, m) {
    const last = this.last(pid, m.ord),
      since = last ? last.til || last.at : m.at;
    return since ? Math.max(0, this.now() - since) : 0;
  }
  // Is there room for this move (its row, or the move itself) that the access by takes away? Ask before the change, and refuse it when not
  room(pid, by, m, size = 0) {
    if (Bin.maker(pid, m) !== by) {
      const l = this.shelf(pid, 'other');
      return (
        Bin.fits(l, BIG, size) &&
        Bin.fits(
          l.filter((e) => e.by === by),
          EACH,
          size,
        )
      );
    }
    if (this.stood(pid, m) < GAP) return true;
    const l = this.shelf(pid, 'long');
    return Bin.fits(l, LONG, size) || !!this.spare(pid, 'long', l, by);
  }

  // why: removed, replaced, trimmed, painted, undone (by a "take back"). row: all that make needs to build it again {id, ord, p, in, code, words, at,
  // rev, given, cut, tints, use, by, name}; row.by is the access that made this version. to: the name of what stands there now. b: the number of the
  // "take back", bt: the moment it went back to, bu: or the "take back" that it undid. null: no room
  // host: it was done in the world of somebody else, whose friendship ended (acts.js). row.law: who might build here while this version stood, row.may: who might fight and take
  put(pid, { why, by, row, to, b, bt, bu, host }) {
    const t = this.now(),
      last = this.last(pid, row.ord);
    // a hundred small cuts by one hand are one: the state before the first of them is what counts
    if (
      soft(why) &&
      last &&
      last.size &&
      soft(last.why) &&
      last.by === by &&
      last.rev === (row.rev || 1) &&
      t - (last.til || last.at) < GAP &&
      !(this.came(pid) > last.at)
    ) {
      last.til = t;
      return last;
    }
    const z = zlib.deflateRawSync(JSON.stringify(row)).toString('base64'),
      e = {
        n: 0,
        m: row.id,
        ord: row.ord,
        name: String(row.name || '').slice(0, 60),
        why,
        at: t,
        by,
        maker: Bin.maker(pid, row),
        rev: row.rev || 1,
        stood: this.stood(pid, row),
        size: z.length,
        to: to === undefined ? (soft(why) ? String(row.name || '').slice(0, 60) : undefined) : String(to).slice(0, 60),
        b,
        bt,
        bu,
        host,
        law: row.law,
        may: row.may,
      },
      kind = Bin.shelf(e);
    if (kind === 'other' ? !this.room(pid, by, row, e.size) : !this.squeeze(pid, kind, by, e.size, b)) return null;
    e.n = ++this.n;
    this.of(pid).push(e);
    this.write(pid, e, z);
    return e;
  }
  // nothing stood there before: "made", or "back" from the bin
  note(pid, { why, by, m, b, bt, bu, host }) {
    const e = {
      n: ++this.n,
      m: m.id,
      ord: m.ord,
      name: String(m.name || '').slice(0, 60),
      why,
      at: this.now(),
      by,
      maker: Bin.maker(pid, m),
      rev: m.rev || 1,
      stood: 0,
      size: 0,
      b,
      bt,
      bu,
      host,
    };
    this.of(pid).push(e);
    this.write(pid, e);
    const l = this.of(pid).filter((x) => !x.size);
    if (l.length > NOTES) for (const x of l.slice(0, l.length - NOTES)) this.lose(pid, x);
    return e;
  }
  // makes room on a shelf. false: it can not
  squeeze(pid, kind, by, size, b) {
    for (;;) {
      const l = this.shelf(pid, kind);
      if (!l.length || Bin.fits(l, { churn: OWN, long: LONG, spent: SPENT }[kind], size)) return true;
      const e = this.spare(pid, kind, l, by, b);
      if (!e) return kind === 'spent';
      this.thin(pid, e);
    }
  }
  // what goes first from a full shelf l
  spare(pid, kind, l, by, b) {
    // what the same access put there, then what the access with the most things there did
    if (kind === 'churn') {
      let who = by;
      if (!l.some((e) => e.by === by)) {
        const n = {};
        for (const e of l) n[e.by] = (n[e.by] || 0) + 1;
        who = Object.keys(n).sort((x, y) => n[y] - n[x])[0];
      }
      const late = new Map(),
        mine = l.filter((e) => e.by === who);
      for (const e of [...this.of(pid)].reverse())
        if (e.size) {
          const n = (late.get(e.ord) || 0) + 1;
          late.set(e.ord, n);
          if (n <= STATES) late.set(e, 1);
        }
      return mine.find((e) => !late.has(e)) || mine[0];
    }
    if (kind === 'spent') {
      const two = [...new Set([b, ...this.of(pid).map((e) => e.b)].filter(Boolean))].sort((x, y) => y - x).slice(0, 2);
      return l.find((e) => !two.includes(e.b));
    }
    const short = (q) => q.reduce((x, e) => (!x || e.stood < x.stood ? e : x), null),
      t = this.now(),
      first = new Map(),
      mid = [];
    for (const e of this.of(pid)) {
      const f = first.get(e.ord);
      if (soft(e.why) && f && f.rev === e.rev) {
        if (e.size && l.includes(e)) mid.push(e);
      } else if (soft(e.why) && e.size) first.set(e.ord, e);
      else first.delete(e.ord);
    }
    return short(mid) || short(l.filter((e) => e.at + DAY < t));
  }
  // An act of an access. Friends are never pushed out by letters; of too many letters the access with the most of them loses its oldest
  act(pid, o) {
    const e = Object.assign({ n: 0, at: this.now() }, o);
    if (!e.n) e.n = ++this.n;
    if (!this.acts.has(pid)) this.acts.set(pid, []);
    const l = this.acts.get(pid);
    l.push(e);
    this.keepAct(pid, e);
    const k = l.filter((x) => mail(x) === mail(e));
    if (k.length > (mail(e) ? MAIL : TIES)) {
      const n = {};
      if (mail(e)) for (const x of k) n[x.by] = (n[x.by] || 0) + 1;
      const who = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
      this.loseAct(
        pid,
        k.find((x) => !who || x.by === who),
      );
    }
    return e;
  }
  keepAct(pid, e) {
    this.db.put(`d:${pid}:${e.n}`, e.n, () => ((this.acts.get(pid) || []).includes(e) ? JSON.stringify(e) : null));
  }
  loseAct(pid, e) {
    const l = this.acts.get(pid) || [],
      i = l.indexOf(e);
    if (i < 0) return;
    l.splice(i, 1);
    this.db.del(`d:${pid}:${e.n}`);
    if (!l.length) this.acts.delete(pid);
  }
  acted(pid) {
    const t = this.now();
    return (this.acts.get(pid) || []).filter((e) => e.at + KEEP > t);
  }
  // everything that happened to the things of this player and is not older than 30 days, oldest first
  events(pid) {
    const t = this.now();
    return (this.all.get(pid) || []).filter((e) => e.at + KEEP > t);
  }
  // the same for the nick: was, and what it became
  nicks(pid, name) {
    const t = this.now(),
      l = this.names.get(pid) || [];
    return l
      .map((e, i) => Object.assign({ why: 'name', to: i + 1 < l.length ? l[i + 1].was : name }, e))
      .filter((e) => e.at + KEEP > t);
  }
  // newest first
  list(pid) {
    return this.events(pid)
      .filter((e) => e.size)
      .map((e) => Object.assign({}, e, { until: e.at + KEEP }))
      .reverse();
  }
  // what: "m12" is the last state of m12, "7" or 7 the seventh entry
  get(pid, what) {
    const s = String(what || ''),
      l = this.events(pid).filter((e) => e.size),
      e = /^m\d+$/.test(s) ? l.filter((x) => x.m === s).pop() : l.find((x) => String(x.n) === s);
    return e ? this.open(pid, e) : null;
  }
  // the earlier states of one thing, the newest first. The same state that went and came again stands there once
  states(pid, ord) {
    const seen = new Set();
    return this.events(pid)
      .filter((e) => e.size && e.ord === ord)
      .reverse()
      .filter((e) => !seen.has(e.m + ':' + e.size) && seen.add(e.m + ':' + e.size))
      .slice(0, STATES);
  }
  open(pid, e) {
    const v = this.line(`b:${pid}:${e.n}`);
    try {
      return {
        e,
        row: JSON.parse(zlib.inflateRawSync(Buffer.from(v.z, 'base64'), { maxOutputLength: 1 << 20 }).toString('utf8')),
      };
    } catch (x) {
      return null;
    }
  }
  // the number of the version that a thing gets when it comes back: higher than all before it, so that plan() sees who was the last
  rev(pid, ord, live) {
    return Math.max(live || 0, ...(this.all.get(pid) || []).filter((e) => e.ord === ord).map((e) => e.rev)) + 1;
  }

  // A "take back" and the one that undid it are nothing together: the thing is again what it was before both. Only when just one of the two is
  // meant (hit) they count
  static fold(l, hit) {
    const o = [];
    for (const e of l) {
      const x = o[o.length - 1];
      if (x && e.bu && x.b === e.bu && !hit(x) === !hit(e)) o.pop();
      else o.push(e);
    }
    return o;
  }
  // How to take changes back. hit: which ones, a list of accesses (all they did) or a test of one entry. For every thing the last run of such
  // changes is taken back: the version before the run comes again; when nothing stood there, the thing goes. What somebody else changed after them stays
  // as it is and is named. living: the moves that stand now, {id, ord, rev, by, at, name}, by from Bin.maker. All that stands and has no entry was made
  // at its time by its maker. from: also changes of others from this entry on are named.
  // drop: moves to take away; back: entries to build again, in the place of the living move "instead"; left: what stays, {m, name, by, lost: its code
  // is not kept any more}; brief: built and taken away again among these changes, {e: the entry with the code, name, at, til, by}; name: the nick to go back to; ords: the things that this is about
  plan(pid, hit, living, from) {
    if (typeof hit !== 'function') {
      const D = new Set(hit);
      hit = (e) => D.has(e.by);
    }
    const by = new Map(),
      here = new Map(living.map((m) => [m.ord, m])),
      drop = [],
      back = [],
      left = [],
      brief = [],
      ords = new Set();
    for (const e of this.events(pid)) {
      const l = by.get(e.ord);
      if (l) l.push(e);
      else
        by.set(
          e.ord,
          e.rev === 1 && !fresh(e.why)
            ? [{ n: 0, why: 'made', at: e.at - (e.stood || 0), by: e.maker, m: e.m, name: e.name, rev: 1, size: 0 }, e]
            : [e],
        );
    }
    for (const m of living)
      if (!by.has(m.ord) && (m.rev || 1) === 1)
        by.set(m.ord, [{ n: 0, why: 'made', at: m.at || 0, by: m.by, m: m.id, name: m.name, rev: 1, size: 0 }]);
    for (const [ord, k] of by) {
      const l = Bin.fold(k, hit);
      if (!l.length) continue;
      const last = l[l.length - 1],
        m = here.get(ord),
        some = l.find(hit);
      if (!some && !(from && last.n >= from)) continue;
      ords.add(ord);
      if (!hit(last)) {
        left.push({ m: (some || last).m, name: (m && m.name) || last.name, by: last.by, gone: !m || undefined });
        continue;
      }
      let i = l.length - 1;
      while (i > 0 && hit(l[i - 1])) i--;
      if (fresh(l[i].why)) {
        if (m) drop.push(m.id);
        else if (last.why === 'removed' && last.size)
          brief.push({ e: last.n, name: last.name, at: l[i].at, til: last.at, by: last.by });
        continue;
      }
      let good = null;
      for (const e of l.slice(i)) {
        if (fresh(e.why)) break;
        if (e.size) {
          good = e;
          break;
        }
      }
      if (good) back.push({ n: good.n, m: good.m, ord, name: good.name, instead: m ? m.id : undefined });
      else left.push({ m: l[i].m, name: l[i].name, by: last.by, lost: true });
    }
    return { drop, back, left, brief, name: this.nameBefore(pid, hit), ords };
  }
  // What a "take back" has put back lies on the shelf of the spent ones from now on: it makes room there, and is still kept
  done(pid, hit, ords) {
    if (typeof hit !== 'function') {
      const D = new Set(hit);
      hit = (e) => D.has(e.by);
    }
    for (const e of this.of(pid))
      if (e.size && !e.free && e.why !== 'undone' && ords.has(e.ord) && hit(e)) {
        const v = this.line(`b:${pid}:${e.n}`);
        e.free = 1;
        this.write(pid, e, v ? v.z : '');
      }
  }
  // the person empties the bin; ok(entry) says whether this page may decide about it. The notes stay: nobody can wipe their traces away
  clear(pid, ok) {
    let n = 0;
    for (const e of this.of(pid))
      if (e.size && ok(e)) {
        this.thin(pid, e);
        n++;
      }
    return n;
  }

  // A nick that was given up stays with its player for 30 days: nobody else can take it meanwhile, and it can come back
  named(pid, by, was, u) {
    const l = (this.names.get(pid) || []).filter((e) => e.at + KEEP > this.now());
    l.push(Object.assign({ n: ++this.n, at: this.now(), by, was }, u));
    while (l.length > NAMES) l.shift();
    this.names.set(pid, l);
    this.looks = null;
    this.keepNames(pid);
  }
  keepNames(pid) {
    this.db.put('n:' + pid, 0, () => (this.names.has(pid) ? JSON.stringify(this.names.get(pid)) : null));
  }
  nameBefore(pid, hit) {
    let was;
    const l = Bin.fold(
      (this.names.get(pid) || []).filter((e) => e.at + KEEP > this.now()),
      hit,
    );
    for (let i = l.length - 1; i >= 0 && hit(l[i]); i--) was = l[i].was;
    return was;
  }
  // the given-up nicks that nobody else may take: the last ten, and every one that was worn for an hour
  static worn(l) {
    return l.filter((e, i) => i >= l.length - 10 || (i ? e.at - l[i - 1].at : HOUR) >= HOUR);
  }
  // whose given-up nick looks like this
  holder(look) {
    if (!this.looks) {
      this.looks = new Map();
      for (const [pid, l] of this.names) for (const e of Bin.worn(l)) this.looks.set(alike(e.was), [pid, e.at + KEEP]);
    }
    const h = this.looks.get(look);
    return h && h[1] > this.now() ? h[0] : undefined;
  }

  forget(pid) {
    for (const e of [...(this.all.get(pid) || [])]) this.lose(pid, e);
    for (const e of [...(this.acts.get(pid) || [])]) this.loseAct(pid, e);
    if (this.names.delete(pid)) {
      this.looks = null;
      this.db.del('n:' + pid);
    }
  }
  sweep() {
    const t = this.now();
    for (const [pid, l] of this.all) for (const e of [...l]) if (e.at + KEEP <= t) this.lose(pid, e);
    for (const [pid, l] of this.acts) for (const e of [...l]) if (e.at + KEEP <= t) this.loseAct(pid, e);
    for (const [pid, l] of this.names)
      if (l.every((e) => e.at + KEEP <= t)) {
        this.names.delete(pid);
        this.looks = null;
        this.db.del('n:' + pid);
      }
  }
}
// The names of the world, small letters -> player. A name that only looks like the name of somebody else is taken too
class Names extends Map {
  set(k, id) {
    const l = this.looks || (this.looks = new Map()),
      a = alike(k);
    if (!l.has(a)) l.set(a, new Set());
    l.get(a).add(id);
    return super.set(k, id);
  }
  delete(k) {
    const a = alike(k),
      s = this.looks && this.looks.get(a);
    if (s) {
      s.delete(this.get(k));
      if (!s.size) this.looks.delete(a);
    }
    return super.delete(k);
  }
  // for the player id (nobody: a newcomer); holder(look) tells who gave such a name up lately
  taken(name, id) {
    const n = String(name).toLowerCase(),
      a = alike(n),
      s = this.looks && this.looks.get(a),
      h = this.holder && this.holder(a);
    return (
      (this.has(n) && this.get(n) !== id) || (!!s && [...s].some((e) => e !== id)) || (h !== undefined && h !== id)
    );
  }
}
// what a chat hears when nothing more goes into it
const FULL =
  'the bin is full. Too many finished things were taken away or replaced lately (work of somebody else in 30 days, or hundreds of own things in one day), and nothing of that may be lost. Ask your person whether they know about it: on their page, under "My AI", "What changed", they see who did what and can take it back; under "Who is connected" they can empty the bin';
module.exports = { Bin, FULL, Names, alike, official, notOurs, A_PLAYER, soft, OWN, LONG, BIG, EACH, SPENT, KEEP, GAP };
