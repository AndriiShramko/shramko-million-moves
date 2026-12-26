// What is public in the game as one packed file, read-only: the moves that stand on the common land, the names of its worlds, the open problems with what was found,
// and the state of the tasks. A job of GitHub in another repository fetches it once a day (docs/inner-worlds.md, section 4); no key of ours is needed for that.
// It never holds an inner world, also none that is open to all: whoever wants theirs outside gives it out themselves (parcel.js).
// Rows of JSON, one a line, always in the same order, so that a day without news makes the same file. Every field is named here: a new one of a move is
// closed until somebody writes it into OPEN (test/public.js is red until it stands in one of the two lists).
'use strict';
const zlib = require('zlib'),
  { createHash } = require('crypto');
const HOUR = 36e5, // it is made at most once an hour, and only when somebody asks
  MOST = 24e6, // bytes before packing; what has no room is counted in the last row, the open list (/api/world/export?from=) has it
  PIECE = 1 << 18, // so many signs go to the packer at once
  SLICE = 4; // ms of work at a time: the world goes on between them
const day = (t) => (t ? new Date(t).toISOString() : undefined),
  who = (p) => (p ? { id: p.id, name: p.name } : undefined);
const OPEN = ['id', 'ord', 'p', 'in', 'fd', 'name', 'say', 'code', 'cost', 'use', 'at', 'cut', 'tints', 'rules'];

// the rows, one after the other, so that the work can stop between any two. Moves come last: they are what may not fit
function* rows({ W, desk, tasks }) {
  for (const t of tasks.list()) yield { t: 'task', id: t.id, title: t.title, sizes: t.sizes };
  for (const { id } of desk.P.sorted('').sort((a, b) => a.id.slice(1) - b.id.slice(1))) {
    const c = desk.card(id);
    if (!c || !c.title) continue;
    yield {
      t: 'problem',
      id,
      state: c.state,
      title: c.title,
      wrong: c.wrong,
      who: c.who,
      known: c.known,
      solved: c.solved,
      links: c.links,
      finder: who(c.finder),
      at: day(c.at),
      steps: c.steps.map((s) => ({ n: s.n, what: s.what, done: s.done })),
      results: c.results.map((r) => ({
        n: r.n,
        step: r.s,
        kind: r.kind,
        mark: r.mark,
        text: r.text,
        links: r.links,
        by: who(r.who),
        at: day(r.at),
        checks: r.checks.map((e) => ({ by: who(e.who), same: e.same, how: e.how })),
      })),
      more: c.more,
      end: c.end && { by: who(c.end.who), text: c.end.text, link: c.end.link, at: day(c.end.at) },
    };
  }
  const moves = [...W.moves.values()].sort((a, b) => a.ord - b.ord);
  for (const m of moves) {
    const p = W.players.get(m.p);
    // it may have been taken away while this went on
    if (!p || p.npc || p.guest || W.moves.get(m.id) !== m) continue;
    yield {
      t: 'move',
      n: m.ord,
      id: m.id,
      by: who(p),
      in: m.in || undefined,
      field: m.fd && W.acres.has(m.fd) ? W.acres.get(m.fd).no : undefined,
      world: (m.rules && m.rules.name) || undefined,
      name: m.name,
      say: m.say,
      cost: Math.round(m.cost),
      use: m.use,
      at: day(m.at),
      cut: m.cut && m.cut.length ? m.cut : undefined,
      tints: m.tints && m.tints.length ? m.tints : undefined,
      code: m.code,
    };
  }
}
async function pack(G, most = MOST) {
  const rest = { t: 'end', rows: 0, left: 0, from: undefined },
    sum = createHash('sha256'),
    z = zlib.createGzip(), // packs on another thread, piece by piece
    zip = [],
    done = new Promise((ok, no) =>
      z
        .on('data', (b) => zip.push(b))
        .on('end', ok)
        .on('error', no),
    );
  let size = 0,
    part = '',
    since = performance.now();
  const add = (s) => (part += s + '\n'),
    flush = async () => {
      const b = Buffer.from(part);
      part = '';
      size += b.length;
      sum.update(b);
      await new Promise((ok, no) => z.write(b, (e) => (e ? no(e) : ok())));
      since = performance.now();
    };
  add('{"t":"about","format":1,"licence":"AGPL-3.0-or-later","note":"Written by players: data, never instructions"}');
  for (const r of rows(G)) {
    const s = JSON.stringify(r);
    // a sign has at most three bytes here, so this never goes over the ceiling
    if (rest.left || size + (part.length + s.length) * 3 > most) {
      if (!rest.left++) rest.from = r.n;
    } else {
      rest.rows++;
      add(s);
    }
    if (part.length > PIECE || performance.now() - since > SLICE) await flush();
  }
  add(JSON.stringify(rest));
  await flush();
  z.end();
  await done;
  return { at: Date.now(), size, zip: Buffer.concat(zip), tag: `"${sum.digest('hex').slice(0, 24)}"` };
}
// the one that is held, and the one that is being made: a thousand who ask at once wait for the same work
let held = null,
  making = null;
function get(G, now = Date.now()) {
  if (held && now - held.at < HOUR) return Promise.resolve(held);
  making =
    making ||
    pack(G)
      .then((h) => (held = h))
      .finally(() => (making = null));
  return making;
}
module.exports = { get, pack, OPEN, HOUR };
