// The memory of the world on the disk: every few seconds what has changed goes to the end of one file (store.js), and at the start it comes back
// from there. Beside it the open list of all moves
'use strict';
const fs = require('fs'),
  path = require('path');
const { Store } = require('./store.js'),
  { DATA } = require('./where.js');
let W = null,
  A = null,
  db = null; // the world, the accesses, the file: from open() on
const FILE = path.join(DATA, 'world.jsonl'),
  LOG = path.join(DATA, 'moves.jsonl'),
  LATELY = 400;
const mark = (p) => {
    if (p) W.marked.add(p.id);
  },
  wrote = [];
let headAt = 0,
  logged = 0,
  logN = 0,
  savedAt = 0;
// a player as they are kept: a treasure that is on its way lies at home after a restart, a hidden one stays in the thing that keeps it
function playerRow(p) {
  const q = Object.assign({}, p, { treasure: Object.assign({}, p.treasure) }, A.save(p.id));
  for (const k of ['mid', 'rk', 'hero', 'rest']) delete q[k];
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
  return JSON.stringify(q);
}
// a move is kept with the plain data that its code gave: at the next start nothing has to run. The data lies in the memory only until it is on the disk
function moveRow(m) {
  const data = m.json || JSON.stringify((db.get('m:' + m.id) || {}).data || null);
  wrote.push(m);
  return (
    JSON.stringify({
      id: m.id,
      ord: m.ord,
      p: m.p,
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
    }).slice(0, -1) +
    ',"data":' +
    data +
    '}'
  );
}
// what happened lies on the disk line by line, each under its number: a new name of a player goes into the old lines too
const lineOf = new WeakMap(),
  putLine = (e, n) => {
    lineOf.set(e, n);
    db.put('l:' + (n % LATELY), n, () => JSON.stringify(e));
  };
function gather() {
  for (const id of W.marked) {
    const p = W.players.get(id);
    if (p && !p.guest && !p.npc) db.put('p:' + id, p.plot, () => (W.players.get(id) === p ? playerRow(p) : null));
  }
  W.marked.clear();
  // the line of a field is there for an older server (fields.js); the truth stands in the line of its owner
  for (const id of W.tilled) {
    const f = W.acres.get(id);
    if (f) db.put('p:' + id, f.plot, () => JSON.stringify(W.shade(id)));
    else db.del('p:' + id);
  }
  W.tilled.clear();
  const l = W.log,
    fresh = [];
  for (let i = l.length - 1; i >= 0 && l[i].n > logged && fresh.length < LATELY; i--) fresh.push(l[i]);
  if (fresh.length) logged = l[l.length - 1].n;
  for (const e of fresh.reverse()) putLine(e, ++logN);
  if (db.todo.size || Date.now() - headAt > 60000) {
    headAt = Date.now();
    db.put('h', 0, () => JSON.stringify({ v: 2, t: W.t, nid: W.nid, ord: W.ord, seq: W.seq, logN }));
  }
}
// what the things of the players remember (a score, a count of visitors) lives on over a new version of the server: a player whose things were at work is written every two minutes, as many at a time as fit into 25 ms, and all of them at the end
const MEMO = (Number(process.env.MEMO_SEC) || 120) * 1000,
  memoAt = new Map(),
  memoOf = new Map();
function memo(id) {
  const p = W.players.get(id);
  memoAt.set(id, Date.now());
  if (!p || p.npc || p.guest) return;
  const s = W.memo(id);
  if (s === null || s === (memoOf.get(id) || '')) return;
  if (s) {
    memoOf.set(id, s);
    db.put('q:' + id, p.plot, () => (W.players.has(id) ? s : null));
  } else {
    memoOf.delete(id);
    db.del('q:' + id);
  }
}
function memos(all) {
  const now = Date.now(),
    due = [];
  for (const id of [...W.cages.keys()]) {
    const at = memoAt.get(id);
    if (all) memo(id);
    else if (at === undefined) memoAt.set(id, now);
    else if (now - at > MEMO) due.push([at, id]);
  }
  for (const [, id] of due.sort((a, b) => a[0] - b[0])) {
    memo(id);
    if (Date.now() - now > 25) break;
  }
}
async function save() {
  memos();
  gather();
  if (db.busy) return;
  const at = Date.now();
  wrote.length = 0;
  if (await db.flush()) {
    for (const m of wrote) m.json = '';
    savedAt = at;
  }
}
// the open list of all moves: where every line begins, so that a part of it is read without the rest
const rowsAt = [];
let logEnd = 0;
function scan() {
  if (!fs.existsSync(LOG)) return;
  const fd = fs.openSync(LOG, 'r'),
    b = Buffer.alloc(1 << 22);
  let n,
    at = 0;
  while ((n = fs.readSync(fd, b, 0, b.length, logEnd))) {
    for (let i = b.indexOf(10); i >= 0 && i < n; i = b.indexOf(10, i + 1)) {
      if (logEnd + i > at) rowsAt.push(at);
      at = logEnd + i + 1;
    }
    logEnd += n;
  }
  fs.closeSync(fd);
  if (logEnd > at) {
    fs.appendFileSync(LOG, '\n');
    logEnd++;
  }
}
function rows(from, n) {
  const a = rowsAt[from],
    b = from + n < rowsAt.length ? rowsAt[from + n] : logEnd;
  if (a === undefined) return [];
  const fd = fs.openSync(LOG, 'r'),
    buf = Buffer.alloc(b - a);
  try {
    fs.readSync(fd, buf, 0, buf.length, a);
  } finally {
    fs.closeSync(fd);
  }
  return buf
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((s) => JSON.parse(s));
}
function note(m, p, replaced) {
  const r = {
      n: rowsAt.length + 1,
      id: m.id,
      p: p.id,
      by: p.name,
      github: p.github || '',
      in: m.in || undefined,
      field: m.fd && W.acres.has(m.fd) ? W.acres.get(m.fd).no : undefined,
      name: m.name,
      say: m.say,
      words: m.words,
      cost: Math.round(m.cost),
      use: m.use,
      at: new Date(m.at).toISOString(),
      replaces: replaced || '',
      code: m.code,
    },
    s = JSON.stringify(r) + '\n';
  fs.appendFileSync(LOG, s);
  rowsAt.push(logEnd);
  logEnd += Buffer.byteLength(s);
}
let broken = []; // moves that did not start this time are kept and tried again at the next start
// the world is empty yet: the file is read, and from here on what changes in the world is written
function open(world, access) {
  W = world;
  A = access;
  scan();
  db = new Store(FILE).load();
  W.keep = (m) => {
    if (!(W.players.get(m.p) || {}).npc)
      db.put('m:' + m.id, m.ord, () => (W.moves.get(m.id) === m ? moveRow(m) : null));
  };
  W.lose = (m) => db.del('m:' + m.id);
  W.slept = memo;
  W.hold = 1;
  W.reline = (e) => {
    const n = lineOf.get(e);
    if (n && logN - n < LATELY) putLine(e, n);
  };
  return db;
}
// the players come back, then their moves, then what their things remember
function back() {
  const h = db.get('h'),
    inside = [];
  const player = (q, ks) => {
    const p = W.restore(Object.assign({}, q, { ks: undefined, acc: undefined }));
    if (!p) return;
    A.open(p.id, { acc: q.acc, ks, since: q.since, seen: q.seen });
    if (q.inside) inside.push([p, q.inside]);
  };
  const again = (m) => {
    const p = W.players.get(m.p);
    const f = W.acres.get(m.in),
      host = f ? (f.of === m.p ? undefined : f.of) : m.in;
    if (!p || (host && !W.players.has(host))) return db.del('m:' + m.id);
    const r = W.make(p, m.code, {
      id: m.id,
      in: host,
      fd: f ? f.id : '',
      on: m.on,
      quiet: true,
      words: m.words,
      at: m.at,
      built: true,
      given: m.given || 100,
      cut: m.cut,
      tints: m.tints,
      data: m.data || undefined,
      ord: m.ord,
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
    return r;
  };
  if (h) {
    W.t = h.t;
    W.nid = h.nid;
    W.ord = h.ord;
    W.seq = logged = h.seq;
    logN = h.logN;
    for (const k of db.keys('l:')) {
      const e = db.get(k);
      if (e) {
        lineOf.set(e, db.at.get(k).n);
        W.log.push(e);
      }
    }
    for (const k of db.keys('i:')) {
      const v = db.get(k);
      if (v) A.openInvite(k.slice(2), v);
    }
    const shades = [];
    for (const k of db.keys('p:')) {
      const q = db.get(k);
      if (q && q.field && q.field.of) shades.push(k.slice(2));
      else if (q) player(q, q.ks || []);
    }
    W.settleFields();
    for (const id of shades) if (!W.acres.has(id)) W.tilled.add(id);
    for (const k of db.keys('m:')) {
      const m = db.get(k);
      if (m) again(m);
    }
    for (const k of db.keys('q:')) {
      const id = k.slice(2),
        o = W.players.has(id) ? db.get(k) : null;
      if (o) {
        W.recall(id, o);
        memoOf.set(id, JSON.stringify(o));
      } else db.del(k);
    }
  }
  W.hold = 0;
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
// a player who has left the world for good
function forget(id) {
  db.del('p:' + id);
  db.del('q:' + id);
  memoAt.delete(id);
  memoOf.delete(id);
  for (const m of broken) if (m.p === id) db.del('m:' + m.id);
  broken = broken.filter((m) => m.p !== id);
}
const waits = (id) => broken.some((m) => m.p === id); // a move of theirs did not start this time
module.exports = { open, back, forget, waits, mark, gather, memos, save, savedAt: () => savedAt, rows, note };
