// The words `models` and `model` of a move: real .glb models that lie on an address of the player (docs/beyond.md, way 2). The server reads an address, a sum
// and a size, keeps them as text and hands them on. It never opens the address: the browser of a visitor does (client/model-bytes.js), and shows a file only
// when its sum is the one in the move. The boxes of the thing stay what one hits, and what stands there while the model does not.
'use strict';
const { clamp, num, text } = require('./laws.js'),
  { host } = require('./beyond.js');
// for the sake of weak graphics cards; docs/beyond.md says the same numbers
const MOST = { kb: 12 * 1024, all: 60 * 1024, models: 40, size: 60 },
  HOW = `models: { car: { url: 'https://name.github.io/things/car.glb', sha256: '<64 signs>', kb: 2400 } } and in a thing model: { name: 'car', size: 4.5, turn: 0 } (size: its longest side in steps, turn: degrees; the look stays, it is what one hits)`,
  NAME = /^[a-z][a-z0-9_-]{0,23}$/i,
  plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

// one entry of `models`: { sum, url, host, kb, known, jumps }, or a sentence that says what is wrong with it
function entry(o) {
  if (!plain(o)) return `it is written like this: ${HOW}`;
  const h = host(o.url, 'models');
  if (!h.ok) return h.why;
  if (!/\.glb$/i.test(new URL(h.url).pathname))
    return 'only a .glb works (glTF 2.0 in one file): every 3D program saves one, and the address ends with .glb';
  const sum = String(o.sha256 || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sum))
    return 'sha256 is missing: the sum of the file, 64 signs, like sha256sum car.glb says it. It pins the file, so nobody can put another one there later';
  const kb = Math.ceil(num(o.kb, 0));
  if (!(kb > 0)) return 'kb is missing: the size of the file in units of 1024 bytes, rounded up';
  if (kb > MOST.kb)
    return `the file has ${kb} kB, and one model has ${MOST.kb} at most, for the sake of weak graphics cards: fewer corners, or skins of 1024 by 1024 dots as JPEG or WebP. A whole world that needs more than that can stand on a server of its own (elsewhere)`;
  return { sum, url: h.url, host: h.host, kb, known: h.known, jumps: h.jumps };
}
// what a move says about models: { models: a Map by name or null, notes }. A model that can not be is left out with a reason, its things stay boxes
function read(o) {
  const notes = [],
    models = new Map();
  if (o === undefined || o === null) return { models: null, notes };
  const l = plain(o) ? Object.keys(o) : [];
  if (!l.length) notes.push(`models: nothing in it could be read. ${HOW}`);
  if (l.length > MOST.models)
    notes.push(`models: one inner world has ${MOST.models} at most, ${l.length - MOST.models} were left out`);
  for (const k of l.slice(0, MOST.models)) {
    const e = NAME.test(k) ? entry(o[k]) : 'its name has up to 24 letters, numbers, - or _ and begins with a letter';
    if (typeof e === 'string') notes.push(`the model ${JSON.stringify(text(k, 24))} was left out: ${e}`);
    else models.set(k, e);
  }
  return { models: models.size ? models : null, notes };
}
// the longest side of the boxes of a thing: how large its model is when nobody says it
function span(look) {
  let m = 0;
  for (const a of [0, 1, 2]) {
    const from = Math.min(...look.map((b) => (a === 1 ? b[1] : b[a] - b[a + 3] / 2))),
      to = Math.max(...look.map((b) => (a === 1 ? b[1] + b[4] : b[a] + b[a + 3] / 2)));
    m = Math.max(m, to - from);
  }
  return m;
}
// the kinds of a move that wear a model get it as T.model = [sum, size, turn]. Gives the notes for the player
function wear(things, types, models) {
  const notes = [],
    used = new Set();
  for (const k of Object.keys(plain(things) ? things : {})) {
    const T = types[k.slice(0, 24)],
      w = plain(things[k]) ? things[k].model : undefined;
    if (!T || !w) continue;
    const m = plain(w) ? w : { name: w },
      name = String(m.name || ''),
      e = models && models.get(name);
    if (!e) {
      notes.push(`${T.kind} stays as its boxes: this move has no model ${JSON.stringify(text(name, 24))}. ${HOW}`);
      continue;
    }
    used.add(name);
    T.model = [
      e.sum,
      +clamp(num(m.size, span(T.look)), 0.1, MOST.size).toFixed(2),
      +clamp(num(m.turn, 0), -360, 360).toFixed(1),
    ];
  }
  for (const k of models ? models.keys() : [])
    if (!used.has(k)) notes.push(`no thing wears the model ${k}: give one model: { name: '${k}', size: 4.5 }`);
  const far = [...new Set([...(models ? models.values() : [])].filter((e) => !e.known).map((e) => e.host))];
  if (far.length)
    notes.push(
      `models from ${far.join(', ')}: a visitor is asked before they are loaded, and only you and your friends see them. Everybody else sees the boxes until a keeper of the game has put the host on its list (a pull request for living/server/hosts.json). *.github.io, raw.githubusercontent.com and huggingface.co are on it already`,
    );
  return notes;
}
// all models of a world, each file once. old: a move that goes
function all(world, old) {
  const l = new Map();
  for (const m of world.moves.values())
    if (m.models && m !== old) for (const [name, e] of m.models) if (!l.has(e.sum)) l.set(e.sum, { name, ...e });
  return l;
}
// is there room for these in this world: '' or why not
function room(world, models, old) {
  const l = all(world, old);
  for (const [name, e] of models) if (!l.has(e.sum)) l.set(e.sum, { name, ...e });
  const kb = [...l.values()].reduce((n, e) => n + e.kb, 0);
  if (l.size <= MOST.models && kb <= MOST.all) return '';
  return `This inner world would have ${l.size} models with ${Math.ceil(kb / 1024)} MB together, and it carries ${MOST.models} models and ${MOST.all / 1024} MB, for the sake of weak graphics cards. One file may be worn by as many things as you like and counts once. Make the files smaller, or take a move with models away. A whole world that needs more can stand on a server of its own (elsewhere).`;
}
// what the page of a visitor gets: [name, sum, url, kB, 1 when its host is on the list, 2 when that host
// may also send on to another address]. close: the owner and their friends. Everybody else, in a world that
// is open to all, sees only what lies on a host that a keeper has looked at. It is asked anew every time, so a host that leaves the list is gone at once
function shown(world, close) {
  const l = [...all(world).values()].filter((e) => close || e.known);
  return l.length ? l.map((e) => [e.name, e.sum, e.url, e.kb, e.known ? (e.jumps ? 2 : 1) : 0]) : undefined;
}

module.exports = { read, wear, room, shown, MOST, HOW };
