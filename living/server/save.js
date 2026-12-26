// The memory of the game on the disk: every few seconds what has changed goes to the end of one file (store.js), and at the start it comes back
// from there. Whose row it is stands in its name: a move is m:12 on the common land and m:12:p7 in the inner world of p7, what the things of p3 remember
// is q:p3 and q:p3:p7, how the things of p7's inner world stood when it fell asleep is u:p7 (sleep.js), what happened is l:5 and l:5:p7, the times of a track in the air are t:9f… and t:9f…:p7 (fly.js). So all rows of one place can be found, copied and read elsewhere without the others (test/inside.js does it)
'use strict';
const path = require('path'),
  { createHash } = require('crypto');
const { INSIDE } = require('./folk.js'),
  { Store } = require('./store.js'),
  { drain } = require('./slices.js'),
  { Bed, kept: weighs, stood, places, rest } = require('./sleep.js'),
  Splat = require('./splat.js'),
  { DATA } = require('./where.js');
let spaces = null,
  W = null,
  A = null,
  db = null; // the places, the common land among them, the accesses, the file: from open() on
const FILE = path.join(DATA, 'world.jsonl'),
  FORM = 3, // the form of the rows. The server reads this one and no other: a save of another form stops it, before anything in it is lost
  LATELY = 400; // so many lines of what happened are kept of the common land, and INSIDE (folk.js) of every inner world
const mark = (p) => {
    if (p) W.folk.marked.add(p.id);
  },
  wrote = [];
let headAt = 0,
  logged = 0, // all events up to this number are written
  savedAt = 0;
const lastLine = new Map([['', 0]]); // the number of the last line of every place ('' is the common land)
// A player is kept in three kinds of rows. All their numbers (coins, counters, times) stand in a small one, `o:`, because some of them change with every
// word, and with them when each of their accesses was here last. What they are and have stands in `p:`. Every letter in their box has a row of its own, `e:`.
// A treasure that is on its way lies at home after a restart, a hidden one stays in the thing that keeps it
function playerRows(p) {
  const q = Object.assign({}, p, { treasure: Object.assign({}, p.treasure) }, A.save(p.id)),
    often = { n: {}, here: {} };
  for (const k of ['rest', 'inbox']) delete q[k];
  if (q.treasure.state === 'hand' || q.treasure.state === 'ground') {
    q.treasure.state = 'safe';
    q.treasure.hand = 0;
  }
  if (q.treasure.in) {
    const at = W.where(p.treasure);
    q.treasure.x = at[0];
    q.treasure.z = at[1];
    q.treasure.lv = at[2];
    const u = W.units.get(q.treasure.in);
    q.inside = u ? { m: u.m, kind: u.T.kind } : null;
    q.treasure.in = 0;
  }
  for (const k of Object.keys(q))
    if (typeof q[k] === 'number') {
      often.n[k] = q[k];
      delete q[k];
    }
  if (q.acc)
    q.acc.l = q.acc.l.map((a) => {
      const { seen, ...rest } = a;
      often.here[a.id] = seen;
      return rest;
    });
  return { q, often };
}
// the same player again from their rows
function whole(id, box) {
  const q = db.get('p:' + id);
  if (!q) return null;
  const often = db.get('o:' + id);
  for (const a of q.acc ? q.acc.l : []) a.seen = often.here[a.id];
  return Object.assign(q, often.n, { inbox: box ? box.l.slice() : [] });
}
// the letters of every player as they lie on the disk, and the number of the next one
const boxes = new Map(),
  letterNo = new WeakMap();
function letters(p) {
  const box = boxes.get(p.id) || { l: [], next: 1 },
    now = new Set(p.inbox);
  for (const e of box.l) if (!now.has(e)) db.del(`e:${p.id}:${letterNo.get(e)}`);
  for (const e of now) {
    if (!letterNo.has(e)) letterNo.set(e, box.next++);
    const n = letterNo.get(e);
    db.put(`e:${p.id}:${n}`, n, () => JSON.stringify(e));
  }
  box.l = [...now];
  boxes.set(p.id, box);
}
const moveKey = (m) => 'm:' + m.id + (m.w ? ':' + m.w : '');
// a move is kept with the plain data that its code gave: at the next start nothing has to run. The data lies in the memory only until it is on the disk
function moveRow(m) {
  const data = m.json || JSON.stringify((db.get(moveKey(m)) || {}).data || null);
  wrote.push(m);
  m.bare = false;
  return (
    JSON.stringify({
      id: m.id,
      ord: m.ord,
      was: m.was,
      p: m.p,
      w: m.w,
      in: m.fd || m.in || undefined,
      on: m.on,
      code: m.code,
      words: m.words,
      at: m.at,
      rev: m.rev,
      given: Math.round(m.given),
      cut: m.cut,
      tints: m.tints && m.tints.length ? m.tints : undefined,
      use: m.use,
      find: m.find,
      by: m.by,
      earth: Splat.kept(m),
      is: m.w ? weighs(m) : undefined,
    }).slice(0, -1) +
    ',"data":' +
    data +
    '}'
  );
}
// what happened lies on the disk line by line, each under its number: a new name of a player goes into the old lines too. A line of the common land is
// l:12, one of the inner world of p7 is l:12:p7. Every place counts its own lines and writes over its own oldest one
const lineOf = new WeakMap(),
  kept = (place) => (place ? INSIDE : LATELY),
  putLine = (e, n) => {
    lineOf.set(e, n);
    db.put('l:' + (n % kept(e.place)) + (e.place ? ':' + e.place : ''), n, () =>
      e.place && !W.players.has(e.place) ? null : JSON.stringify(e),
    );
  };
function lines(place, l) {
  const fresh = [];
  for (let i = l.length - 1; i >= 0 && l[i].n > logged && fresh.length < kept(place); i--) fresh.push(l[i]);
  let n = lastLine.get(place) || 0;
  for (const e of fresh.reverse()) putLine(e, ++n);
  lastLine.set(place, n);
}
function gather() {
  for (const id of W.folk.marked) {
    const p = W.players.get(id);
    if (!p || p.guest || p.npc) continue;
    const row = (k) => () => (W.players.get(id) === p ? JSON.stringify(playerRows(p)[k]) : null);
    db.put('p:' + id, p.plot, row('q'));
    db.put('o:' + id, p.plot, row('often'));
    letters(p);
  }
  W.folk.marked.clear();
  if (W.folk.seq > logged) {
    lines('', W.folk.log);
    for (const [place, l] of W.folk.logs) lines(place, l);
    logged = W.folk.seq;
  }
  if (db.todo.size || Date.now() - headAt > 60000) {
    headAt = Date.now();
    db.put('h', 0, () =>
      JSON.stringify({ v: FORM, t: W.t, nid: W.folk.nid, ord: W.folk.ord, seq: W.folk.seq, logN: lastLine.get('') }),
    );
  }
}
// what the things of the players remember (a score, a count of visitors) lives on over a new version of the server: a player whose things were at work is written every two minutes, as many at a time as fit into 25 ms, and all of them at the end
const MEMO = (Number(process.env.MEMO_SEC) || 120) * 1000,
  memoAt = new Map(),
  memoOf = new Map(),
  // the row of what the things of a player remember in one place: p12 on the common land, p12:p7 in the inner world of p7
  memoRow = (w, id) => (w.id ? id + ':' + w.id : id);
function memo(w, id) {
  const p = w.players.get(id),
    row = memoRow(w, id);
  memoAt.set(row, Date.now());
  if (!p || p.npc || p.guest) return;
  const s = w.memo(id);
  if (s === null || s === (memoOf.get(row) || '')) return;
  if (s) {
    memoOf.set(row, s);
    db.put('q:' + row, p.plot, () => (w.players.has(id) ? s : null));
  } else {
    memoOf.delete(row);
    db.del('q:' + row);
  }
}
function memos(all) {
  const now = Date.now(),
    due = [];
  for (const w of spaces)
    for (const id of [...w.cages.keys()]) {
      const row = memoRow(w, id),
        at = memoAt.get(row);
      if (all) memo(w, id);
      else if (at === undefined) memoAt.set(row, now);
      else if (now - at > MEMO) due.push([at, w, id]);
    }
  for (const [, w, id] of due.sort((a, b) => a[0] - b[0])) {
    memo(w, id);
    if (Date.now() - now > 25) break;
  }
}
async function save() {
  memos();
  gather();
  if (!db.busy) await write();
}
// what waits goes to the disk. Only one does this at a time (db.busy)
async function write() {
  const at = Date.now();
  wrote.length = 0;
  if (!(await db.flush())) return false;
  for (const m of wrote) m.json = '';
  savedAt = at;
  return true;
}
// Whoever says DONE to an AI asks here first: all that has changed until now is on the disk when this comes back, so a server that is killed the moment after
// loses nothing that somebody was told. Many who ask at once wait for the same write. false: the disk did not take it
async function sure() {
  gather();
  if (db.busy) await db.busy; // it may have begun before the change
  return !!(await (db.busy || write()));
}

// the same for the answer to a deed: it goes out when the disk has it, or says that it has not
async function told(t) {
  if (typeof t !== 'string' || t.startsWith('NOT') || (await sure())) return t;
  return (
    t +
    '\nBUT the disk of the server did not take it just now. It stands in the game and is written as soon as the disk can: do not promise yet that it is kept, and look again in a minute.'
  );
}

// ---------- an inner world falls asleep and wakes (spaces.js, tidy and wake) ----------
const OF = 'mqlu'; // the kinds of rows that belong to one place
// the state of a move that its things stood in. How they stood is true for this state alone: a world that woke may have been changed since, and then the server
// was killed before it slept again. Such a move is put anew, as after every start of the server; without this its new things were gone for good
const stateOf = (m, fd) =>
  createHash('sha256')
    .update(JSON.stringify([m.rev || 1, m.code, fd || m.in || '', m.on, m.cut || [], m.tints || []]))
    .digest('hex')
    .slice(0, 12);
const poses = function* (w) {
  const lie = yield* stood(w),
    { things } = lie,
    l = [];
  for (const id in things) {
    const kinds = [];
    for (const k in things[id]) {
      kinds.push(JSON.stringify(k) + ':' + JSON.stringify(things[id][k]));
      yield;
    }
    l.push(`"${id}":{${kinds.join()}}`);
  }
  lie.things = undefined;
  lie.of = {};
  for (const m of w.moves.values()) lie.of[m.id] = stateOf(m, m.fd);
  const s = `{"things":{${l.join()}}${JSON.stringify(lie).replace(/^{/, ',')}`;
  db.put('u:' + w.id, 0, () => (W.players.has(w.id) ? s : null));
};
const asleep = {
  // everything that is only in the memory goes on its way to the disk; from now on the place stands still
  *pack(w) {
    for (const [id, b] of w.books)
      if (w.cages.has(id) || b.nap) {
        memo(w, id);
        yield;
      }
    yield* poses(w);
    yield;
    for (const m of w.moves.values()) if (m.bare) w.keep(m);
    gather();
  },
  // is nothing of this place on its way any more
  quiet(id) {
    for (const l of [db.todo, db.batch])
      if (l) for (const k of l.keys()) if (OF.includes(k[0]) && k.endsWith(':' + id)) return false;
    return true;
  },
  // up: a move of the bed is about to stand again. In pieces (slices.js); one that breaks is tried again another time, and the others stand
  *wake(w, bed, up) {
    const lie = db.get('u:' + w.id),
      tried = broken.filter((m) => m.w === w.id);
    broken = broken.filter((m) => m.w !== w.id);
    w.hold = 1;
    try {
      for (const e of [...bed.moves.values(), ...tried]) {
        const m = db.get(moveKey({ id: e.id, w: w.id }));
        if (bed.moves.get(e.id) === e) up(e);
        yield;
        if (!m) continue;
        try {
          const so = lie && lie.of && lie.of[m.id] === stateOf(m);
          yield* again(m, so ? places(lie, m.id) : undefined, e.size, w, so && lie.todo ? lie.todo[m.id] : undefined);
        } catch (err) {
          broken.push(m);
          console.log('move', m.id, err && err.stack);
        }
        yield;
      }
    } finally {
      w.hold = 0;
    }
    for (const id of w.books.keys()) remind(w, id);
    // the programs are read now and not in the first step
    for (const [id, b] of w.books)
      if (!w.cages.has(id) && [...b.moves].some((m) => Object.values(m.types).some((T) => T.thinks)))
        yield* w.caging(id);
    // what was left to lay is true for this moment only: a server that dies later may not take a finished wall apart
    if (lie && lie.todo) {
      const s = JSON.stringify(Object.assign({}, lie, { todo: undefined }));
      db.put('u:' + w.id, 0, () => (W.players.has(w.id) ? s : null));
    }
    rest(w, lie, (p) => p.place === w.id && spaces.may(p, w.id));
    happened(w.id);
  },
};
// what the things of a player remember in this place
function remind(w, id) {
  const row = memoRow(w, id),
    o = db.get('q:' + row);
  if (!o) return;
  w.recall(id, o);
  memoOf.set(row, JSON.stringify(o));
}
// the list of what happened in a place comes back. Whoever has another name since then has it there too: their number stands in the line
function happened(place) {
  const l = db.keys('l:').filter((k) => k.split(':')[2] === place);
  for (const k of l) {
    const e = db.get(k),
      p = e && W.players.get(e.p);
    if (!e) continue;
    if (p && e.who !== undefined) {
      if (e.hero && e.by === e.who) e.by = p.name;
      e.who = p.name;
    }
    lineOf.set(e, db.at.get(k).n);
    W.folk.list(place).push(e);
  }
}
let broken = [], // moves that did not start this time are kept and tried again at the next start
  done = null; // everything has come back: from now on the places live
// the game is empty yet: the file is read, and from here on what changes in any place is written
function open(places, access) {
  spaces = places;
  W = spaces.common;
  A = access;
  db = new Store(FILE).load();
  spaces.disk = asleep;
  const h = db.get('h');
  if (h && h.v !== FORM) throw new Error(`the save has the form ${h.v}, this server reads the form ${FORM}`);
  let reading = true;
  spaces.each((w) => {
    w.keep = (m) => {
      if (!(w.players.get(m.p) || {}).npc)
        db.put(moveKey(m), m.ord, () => (w.moves.get(m.id) === m ? moveRow(m) : null));
    };
    w.lose = (m) => db.del(moveKey(m));
    w.slept = (id) => memo(w, id);
    if (reading) w.hold = 1;
  });
  done = () => {
    reading = false;
    for (const w of spaces) w.hold = 0;
  };
  W.folk.reline = (e) => {
    const n = lineOf.get(e);
    if (n && lastLine.get(e.place || '') - n < kept(e.place)) putLine(e, n);
  };
  return db;
}
// a move out of the save stands again. bed: how its things stood when its place fell asleep (sleep.js), size: how it was counted until now
// w: the place, when it is not there for anybody yet; todo: what its workers have still to lay
function* again(m, bed, size, w = spaces.open(m.w), todo) {
  const p = W.players.get(m.p),
    f = W.acres.get(m.in),
    host = f ? (f.of === m.p ? undefined : f.of) : m.in;
  if (!p || !w || (host && !W.players.has(host))) return db.del(moveKey(m));
  const r = yield* w.making(p, m.code, {
    id: m.id,
    in: host,
    fd: f ? f.id : '',
    on: m.on,
    quiet: true,
    words: m.words,
    at: m.at,
    built: true,
    stood: true,
    given: m.given || 100,
    cut: m.cut,
    tints: m.tints,
    data: m.data || undefined,
    earth: m.earth && Splat.back(m.earth),
    size: size || db.at.get(moveKey(m)).l,
    ord: m.ord,
    was: m.was,
    bed,
    todo,
  });
  if (r.error) {
    broken.push(m);
    console.log('move', m.id, r.error);
    return r;
  }
  r.move.rev = m.rev || 1;
  r.move.by = m.by;
  if (m.use) r.move.use = m.use;
  if (m.find) r.move.find = m.find;
  r.move.bare = !!m.w && !m.is; // a row of an older version, without what it weighs: it is written once more before its place sleeps
  return r;
}
// The moves of the inner worlds. A place of which every row says what it weighs stays asleep: only that is read. One with a row of an older version is woken once
function inner(places) {
  for (const [id, l] of places) {
    if (!W.players.has(id)) for (const e of l) db.del(moveKey({ id: e.id, w: id }));
    else if (l.every((e) => e.is && W.players.has(e.p))) {
      const bed = new Bed();
      for (const e of l) bed.add(e);
      spaces.lay(id, bed);
    } else {
      for (const e of l) drain(again(db.get(moveKey({ id: e.id, w: id }))));
      const w = spaces.of(id);
      if (!w) continue;
      for (const q of w.books.keys()) remind(w, q);
      happened(id);
    }
  }
}
// the players come back, then their moves, then what their things remember
function back() {
  const h = db.get('h'),
    inside = [];
  const player = (q) => {
    const p = W.restore(Object.assign({}, q, { acc: undefined }));
    if (!p) return;
    A.open(p.id, { acc: q.acc, since: q.since });
    if (q.inside) inside.push([p, q.inside]);
  };
  if (h) {
    W.t = h.t;
    W.folk.nid = h.nid;
    W.folk.ord = h.ord;
    W.folk.seq = logged = h.seq;
    lastLine.set('', h.logN);
    for (const k of db.keys('l:')) {
      const e = db.get(k),
        { n } = db.at.get(k);
      if (!e) continue;
      if (e.place) lastLine.set(e.place, n);
      else {
        lineOf.set(e, n);
        W.folk.log.push(e);
      }
    }
    for (const k of db.keys('i:')) {
      const v = db.get(k);
      if (v) A.openInvite(k.slice(2), v);
    }
    for (const k of db.keys('e:')) {
      const e = db.get(k),
        [, id, n] = k.split(':'),
        box = boxes.get(id) || { l: [], next: 1 };
      if (!e) continue;
      letterNo.set(e, +n);
      box.l.push(e);
      box.next = +n + 1;
      boxes.set(id, box);
    }
    for (const k of db.keys('p:')) {
      const id = k.slice(2),
        q = whole(id, boxes.get(id));
      if (q) player(q);
    }
    W.settleFields();
    const away = new Map();
    for (const k of db.keys('m:')) {
      const m = db.get(k);
      if (m && !m.w) drain(again(m));
      else if (m) {
        if (!away.has(m.w)) away.set(m.w, []);
        away.get(m.w).push({ id: m.id, p: m.p, ord: m.ord, size: db.at.get(k).l, is: m.is });
      }
    }
    inner(away);
    for (const k of db.keys('q:')) {
      const [id, place] = k.slice(2).split(':');
      if (!W.players.has(id) || (place && !spaces.asleep.has(place) && !spaces.of(place))) db.del(k);
      else if (!place) remind(W, id);
    }
  }
  done();
  for (const [p, q] of inside) {
    const m = W.moves.get(q.m),
      u = m && [...m.us].find((e) => e.T.kind === q.kind);
    if (u) {
      p.treasure.in = u.id;
      W.post(p);
    }
  }
  W.vet();
}
// an invitation: h is the sha256 of its key, v is empty when nobody can come in with it any more
function invite(h, v) {
  if (v) db.put('i:' + h, v.at, () => (A.invites.has(h) ? JSON.stringify(A.invites.get(h)) : null));
  else db.del('i:' + h);
}
// a player who has left the world for good
function forget(id) {
  for (const k of ['p:', 'o:']) db.del(k + id);
  for (const e of (boxes.get(id) || { l: [] }).l) db.del(`e:${id}:${letterNo.get(e)}`);
  boxes.delete(id);
  for (const k of db.keys('l:')) if (k.split(':')[2] === id) db.del(k);
  lastLine.delete(id);
  db.del('u:' + id);
  // what their things remember goes, wherever they stood, and what the things of others remember in their inner world
  for (const row of new Set([...memoAt.keys(), ...memoOf.keys()]))
    if (row.split(':').includes(id)) {
      memoAt.delete(row);
      memoOf.delete(row);
      db.del('q:' + row);
    }
  for (const m of broken) if (m.p === id) db.del(moveKey(m));
  broken = broken.filter((m) => m.p !== id);
}
const waits = (id) => broken.some((m) => m.p === id); // a move of theirs did not start this time
// the server is told to stop: what is only in the memory of the places that are awake
function last() {
  memos(true);
  for (const w of spaces) if (w.id && w.moves.size) drain(poses(w));
  gather();
}
module.exports = { open, back, forget, invite, waits, mark, last, told, sure, save, savedAt: () => savedAt };
