// An inner world in which nobody is sleeps (spaces.js, tidy): it is taken out of the memory with its things, its ground and its programs, takes no time of
// a step, and lies in its rows on the disk (save.js). What stays in the memory is a Bed: who made which move and how much it weighs, so that ceilings, lists
// of names and "how many moves" are answered without waking anybody. How the things stood when it fell asleep is one row, u:<whose world> (stood); with it they
// stand there again. Without that row, or for what is not in it, a thing stands where its move put it first, as after every start of the server.
'use strict';

// what a sleeping move is in the memory. is: [its weight in the memory, its ground in cells, its things], as they are written into its row too (kept)
const kept = (m) => [m.held || 0, m.ground || 0, m.us.size];
class Bed {
  constructor(came) {
    this.moves = new Map();
    this.cells = 0;
    this.things = 0;
    this.came = came || new Map(); // who was here in the last hour, so that nobody counts twice
  }
  add({ id, p, ord, size, is: [held, ground, things] }) {
    this.moves.set(id, { id, p, ord, size, held, ground, things });
    this.cells += ground;
    this.things += things;
  }
}
const bedOf = (w) => {
  const b = new Bed(new Map([...w.came].filter(([, t]) => w.now() - t < 36e5)));
  for (const m of [...w.moves.values()].sort((x, y) => x.ord - y.ord))
    b.add({ id: m.id, p: m.p, ord: m.ord, size: m.size, is: kept(m) });
  return b;
};

// ---------- how the things stand ----------
const r2 = (v) => Math.round(v * 100) / 100,
  MARKS = ['tint', 'label', 'pose', 'order', 'hi', 'roll', 'lean', 'face'];
// what a program, a rider or a fight changed on a thing, or nothing
function marks(u) {
  const o = {};
  for (const k of MARKS) if (u[k]) o[k] = typeof u[k] === 'number' ? r2(u[k]) : u[k];
  if (u.size !== 1) o.size = u.size;
  if (u.hp > 0 && u.hp < u.T.hp) o.hp = Math.round(u.hp);
  return Object.keys(o).length ? [o] : [];
}
const now = (u) => [r2(u.x), r2(u.z), u.lv, r2(u.a), ...marks(u)];
// things, of every move: what is not in it has left for good (gone, eaten). move -> kind -> [number in the kind, where it was put first (x, z, level), how it stands now]; born: what other things have made;
// who: the people who stand here and are only not looking
function* stood(w) {
  const things = {},
    born = [],
    who = {};
  for (const id of w.moves.keys()) things[id] = {};
  let n = 0;
  for (const u of w.units.values()) {
    if (++n % 200 === 0) yield;
    if (u.hero) who[u.p] = [r2(u.x), r2(u.z), u.lv, r2(u.a)];
    else if (u.born) {
      const s = w.units.get(u.src);
      if (s && s.kn !== undefined) born.push([u.m, u.T.kind, s.T.kind, s.kn, ...now(u)]);
    } else if (u.m && u.kn !== undefined) {
      const m = things[u.m],
        at = u.base || [r2(u.x), r2(u.z)];
      (m[u.T.kind] || (m[u.T.kind] = [])).push([u.kn, at[0], at[1], u.blv, ...now(u)]);
    }
  }
  return { things, born, who };
}
// the same for one move, as World.place asks for it: kind -> number in the kind -> its line
const places = (lie, id) => {
  const m = lie && lie.things && lie.things[id];
  return m ? new Map(Object.entries(m).map(([k, l]) => [k, new Map(l.map((e) => [e[0], e]))])) : undefined;
};
// a thing that has just been put stands as it stood: [x, z, level, turn, marks]
function stands(w, u, [x, z, lv, a, more]) {
  if (u.x !== x || u.z !== z || u.lv !== lv) {
    if (u.T.solid) w.block(u, false);
    Object.assign(u, { x, z, lv });
    if (u.T.solid) w.block(u, true);
  }
  u.a = a;
  if (more) for (const k of [...MARKS, 'size', 'hp']) if (more[k] !== undefined) u[k] = more[k];
  w.settle(u);
}
// what no move puts by itself: the things that others have made, and the people. may(p): is this player still here
function rest(w, lie, may) {
  if (!lie) return;
  for (const [id, kind, from, kn, ...at] of lie.born || []) {
    const m = w.moves.get(id),
      T = m && m.types[kind],
      s = T && [...m.us].find((u) => u.kn === kn && u.T.kind === from),
      p = s && w.players.get(m.p);
    if (p && w.room(p.id)) stands(w, w.born(T, p, at[0], at[1], m, at[2], s), at);
  }
  for (const [id, [x, z, lv, a]] of Object.entries(lie.who || {})) {
    const p = w.players.get(id);
    if (!p || w.body(p) || !may(p)) continue;
    const u = w.hero(p);
    Object.assign(u, { x, z, lv, a });
    w.settle(u);
    w.ashore(u);
  }
}
module.exports = { Bed, bedOf, kept, stood, places, stands, rest };
