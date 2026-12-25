// The real models of an inner world (docs/beyond.md, way 2): which of them the things around need, the question to the visitor before anything is loaded, one
// after the other, the near ones first, and giving their memory back. Until its model stands a thing is its boxes, and its boxes stay what one hits.
import { made } from './glb-mesh.js';
import { read } from './glb.js';
import { bytesOf, Lost } from './model-bytes.js';
import { A, here, target } from './state.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const MB = 1024 * 1024,
  // so much memory of the graphics card all models of a place may take, and how many dots a skin has at most: from a good card to a weak one (looks.js)
  ROOM = [320, 256, 160, 96],
  DOTS = [1024, 1024, 1024, 512],
  // so many triangles all models around may have together, each counted as often as it stands there: one file on thousands of things stops a graphics card
  FACES = [12e6, 8e6, 4e6, 1.2e6],
  ASKED = 10 * 1024, // kB: more than this is never loaded without a yes
  AGAIN = 30000; // milliseconds until a server that did not answer is asked once more, longer each time
const up = new Map(), // sum -> what stands: { m: from made(), memory, faces }
  worn = new Map(), // sum -> how many figures around wear it
  lost = new Map(), // sum -> { n: how often, at: when it is tried again }
  said = new Set(); // what the owner has heard already
let busy = '', // the sum of the one that is on its way
  at = 0,
  looks = 1, // how much this computer draws, 0 is the most (looks.js)
  rich = true, // the materials for a good graphics card
  no = ''; // the place where the visitor does not want them, until the page is opened again

// ---------- what a thing wears ----------
const model = (d) => (d.model && here.place && up.get(d.model[0])) || null,
  dress = (p) => p.mats[rich ? 0 : 1],
  turn = (d) => (-d.model[2] * Math.PI) / 180;
// for things that stand still, which are drawn as one mesh for all of a kind: { parts: [[geometry, material, does it throw a shadow]], size, turn }
export function laid(d) {
  const u = model(d);
  return u && { parts: u.m.parts.map((p) => [p.geo, dress(p), !p.clear]), size: d.model[1], turn: turn(d) };
}
// for a thing by itself: a group like the one of its boxes (shapes.js, body), or null
export function figure(d) {
  const u = model(d);
  if (!u) return null;
  const g = new T.Group(),
    w = new T.Group();
  for (const p of u.m.parts) {
    const o = new T.Mesh(p.geo, dress(p));
    o.castShadow = !p.clear;
    o.receiveShadow = true;
    o.userData.model = 1;
    w.add(o);
  }
  w.scale.setScalar(d.model[1]);
  w.rotation.y = turn(d);
  g.add(w);
  g.userData.mv = [];
  return g;
}

// ---------- the question ----------
const KEPT = 'mmModels';
function yeses() {
  try {
    const o = JSON.parse(localStorage.getItem(KEPT) || '[]');
    return Array.isArray(o) ? o.filter((e) => Array.isArray(e) && Array.isArray(e[1])) : [];
  } catch (e) {
    return [];
  }
}
// for a browser that keeps nothing
let session = [];
function agreed(id, hosts, mb) {
  session = session.filter((e) => e[0] !== id).concat([[id, hosts, mb]]);
  try {
    localStorage.setItem(KEPT, JSON.stringify([...yeses().filter((e) => e[0] !== id), [id, hosts, mb]].slice(-60)));
  } catch (e) {
    /* then the next opening of the page asks again */
  }
}
const hostOf = (url) => new URL(url).hostname;
// may they be loaded? A yes counts for this world, for the hosts that were named then and for about as much as was said then
function allowed(l) {
  const kb = l.reduce((n, e) => n + e[3], 0),
    hosts = [...new Set(l.filter((e) => !e[4]).map((e) => hostOf(e[2])))];
  if (!hosts.length && kb <= ASKED) return true;
  const id = here.place.id,
    yes = [...yeses(), ...session].some(
      (e) => e[0] === id && hosts.every((h) => e[1].includes(h)) && kb / 1024 <= Number(e[2]) + 10,
    );
  if (!yes && no !== id && card.hidden) question(id, l, hosts, Math.max(1, Math.ceil(kb / 1024)));
  return yes;
}
const card = document.createElement('section');
card.id = 'models-ask';
card.hidden = true;
document.body.append(card);
function question(id, l, hosts, mb) {
  const piece = (t, k) => Object.assign(document.createElement(k || 'p'), { textContent: t }),
    button = (t, hot, f) => {
      const b = piece(t, 'button');
      b.type = 'button';
      b.className = hot ? 'big hot' : 'big';
      b.onclick = () => {
        card.hidden = true;
        f();
      };
      return b;
    },
    row = piece('', 'div');
  row.className = 'row';
  row.append(
    button(S.mo_yes, true, () => agreed(id, hosts, mb)),
    button(S.mo_no, false, () => (no = id)),
  );
  card.dataset.of = id;
  card.replaceChildren(
    piece(S.mo_h, 'b'),
    piece(S.say('mo_ask', { n: l.length, mb, host: [...new Set(l.map((e) => hostOf(e[2])))].join(', ') })),
    piece(S.mo_ip),
    row,
  );
  card.hidden = false;
}

// ---------- loading ----------
let fresh = new Set(); // the models whose things have to be drawn anew
// a model that is not needed any more leaves the graphics card. What is drawn with it is made anew first, a few pictures from now
function drop(sum) {
  const u = up.get(sum);
  up.delete(sum);
  if (u) setTimeout(() => u.m.free(), 4000);
}
// the models of the things around, with how far the nearest of each is
function near() {
  const l = new Map();
  worn.clear();
  for (const q of [here.ST, A.values()])
    for (const { d, x, z } of q) {
      if (!d.model) continue;
      const m = Math.hypot(x - target.x, z - target.z);
      if (!(l.get(d.model[0]) <= m)) l.set(d.model[0], m);
      worn.set(d.model[0], (worn.get(d.model[0]) || 0) + (d.crowd || 1));
    }
  return l;
}
const faces = (sum, n) => (n || 0) * (worn.get(sum) || 0);
// too much for this card: the model that costs the most goes, and its things are their boxes until the page is opened again
function lighten() {
  for (;;) {
    const l = [...up].map(([s, u]) => [faces(s, u.faces), s]).sort((a, b) => b[0] - a[0]);
    if (l.reduce((n, e) => n + e[0], 0) <= FACES[looks]) return;
    lost.set(l[0][1], { n: 9, at: Infinity });
    fresh.add(l[0][1]);
    drop(l[0][1]);
  }
}
async function load([name, sum, url, kb, known], needed) {
  busy = sum;
  const place = here.place,
    dots = DOTS[looks];
  try {
    const d = read(await bytesOf(sum, url, kb, known === 1), dots);
    if (d.error) throw new Lost(d.error);
    let room = ROOM[looks] * MB - d.memory;
    for (const u of up.values()) room -= u.memory;
    for (const [s, u] of [...up])
      if (room < 0 && !needed.has(s)) {
        room += u.memory;
        fresh.add(s);
        drop(s);
      }
    if (room < 0) throw new Lost(S.mo_full, true);
    if (faces(sum, d.triangles) > FACES[looks]) throw new Lost(S.mo_full);
    const m = await made(d, dots);
    if (here.place !== place) return m.free();
    up.set(sum, { m, memory: d.memory, faces: d.triangles });
    lost.delete(sum);
    fresh.add(sum);
  } catch (e) {
    const n = ((lost.get(sum) || {}).n || 0) + 1;
    lost.set(sum, { n, at: e.again && n < 4 ? performance.now() + AGAIN * n : Infinity });
    // the one who can repair it hears why; everybody else sees the boxes, as before
    if (here.place === place && here.me && place.id === here.me.id && !said.has(sum)) {
      said.add(sum);
      toast(S.say('mo_lost', { name, why: e instanceof Lost ? e.message : S.mo_card }), 9000);
    }
  } finally {
    busy = '';
  }
}
// once for every picture. level: how much this computer draws (looks.js). Gives the models whose things have to be drawn anew, or null
export function tend(level) {
  const now = performance.now();
  looks = level;
  if (now > at) {
    at = now + 400;
    const l = (here.place && here.place.models) || [],
      named = new Set(l.map((e) => e[1]));
    for (const sum of [...up.keys()])
      if (!named.has(sum)) {
        drop(sum);
        fresh.add(sum);
      }
    if (!card.hidden && (!l.length || card.dataset.of !== here.place.id)) card.hidden = true;
    if (rich !== looks < 2) {
      rich = looks < 2;
      for (const sum of up.keys()) fresh.add(sum);
    }
    if (l.length && !busy) {
      const m = near();
      lighten();
      const [next] = l
        .filter((e) => m.has(e[1]) && !up.has(e[1]) && !(lost.has(e[1]) && lost.get(e[1]).at > now))
        .sort((a, b) => m.get(a[1]) - m.get(b[1]));
      if (next && allowed(l)) load(next, m);
    }
  }
  if (!fresh.size) return null;
  const out = fresh;
  fresh = new Set();
  return out;
}
