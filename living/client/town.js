// The towns of an inner world on the page: which ones stand there (the server names them, inner.js), fetching their plans, raising them, and what of them a
// drone can hit. A plan comes once and stays in the store of the browser until its maker changes it.
import { HARD } from './clay-marks.js';
import * as Clay from './clay-town.js';
import { guest, API } from './net.js';
import { scene } from './scene.js';
import { again } from './skins.js';
import { box } from './solid.js';
import { here } from './state.js';
import { styleOf } from './style.js';
import { THREE as T } from './three.js';
import { ground, inside, pairs, raise } from './town-build.js';
import { street } from './town-street.js';

const NEAR = 110, // metres: so far around the pilot the walls are solid, and farther away than AWAY they are forgotten
  AWAY = 180,
  THICK = 0.6,
  ROWS = 3;
const up = new Map(); // the sign of a town -> { d, g, l }; nothing yet while its plan is on the way
let wanted = '',
  drawn = '', // the style they stand in
  floor = null; // the ground under all of them

const paved = () => up.size > 0;
const outer = (h) => pairs(h[3]);
// cars, trees and lamps are solid too: of a tree its trunk and the thick of its crown
function small(d) {
  const [ax, az] = d.at,
    l = [],
    each = (o, n, f) => {
      for (let i = 0; i < o.length; i += n) l.push({ x: ax + o[i], z: az + o[i + 1], r: 2, f: () => f(o, i) });
    };
  each(d.cars, 3, (o, i) => [box(ax + o[i], 0.8, az + o[i + 1], 4.4, 1.3, 1.8, (o[i + 2] * Math.PI) / 180)]);
  each(d.trees, 2, (o, i) => [
    box(ax + o[i], 2, az + o[i + 1], 0.4, 4, 0.4, 0),
    box(ax + o[i], 5.7, az + o[i + 1], 2.6, 3.4, 2.6, 0),
  ]);
  each(d.lamps, 2, (o, i) => [box(ax + o[i], 4.5, az + o[i + 1], 0.25, 9, 0.25, 0)]);
  for (const [kind, x, z, turn, y, size] of d.marks || []) {
    const a = (turn * Math.PI) / 180,
      s = Math.sin(a),
      c = Math.cos(a);
    l.push({
      x: ax + x,
      z: az + z,
      r: 14 * size,
      f: () =>
        HARD[kind].map(([X, Y, Z, w, h, e]) =>
          box(
            ax + x + (X * c + Z * s) * size,
            y + Y * size,
            az + z + (Z * c - X * s) * size,
            w * size,
            h * size,
            e * size,
            a,
          ),
        ),
    });
  }
  return l.map((s, i) => ({ ...s, i: 'x' + i }));
}
// what is needed again and again of each house: where it is, how big around
function sites(d) {
  return d.houses.map((h, i) => {
    const p = outer(h),
      xs = p.map((q) => q[0] + d.at[0]),
      zs = p.map((q) => q[1] + d.at[1]),
      x = (Math.min(...xs) + Math.max(...xs)) / 2,
      z = (Math.min(...zs) + Math.max(...zs)) / 2;
    return { h, i, x, z, r: Math.hypot(Math.max(...xs) - x, Math.max(...zs) - z) };
  });
}
async function fetchOne(m, sig, style) {
  up.set(sig, null);
  try {
    const r = await fetch(`${API}town?m=${m}&v=${sig}`, { headers: guest() });
    if (!r.ok) throw new Error('http ' + r.status);
    const d = await r.json();
    let g, near;
    if (style === 'clay') ({ g, near } = await Clay.raise(d));
    else {
      again(20261225);
      g = await raise(d, d.shops && d.shops.length ? d.shops : ['CAFE', 'BOOKS', 'BAKERY', 'FLOWERS']);
      const more = street(d);
      if (more.length) g.add(...more);
    }
    if (!up.has(sig) || style !== drawn) return;
    g.position.set(d.at[0], 0, d.at[1]);
    g.name = 'town';
    scene.add(g);
    if (!floor) scene.add((floor = (style === 'clay' ? Clay : { ground }).ground()));
    floor.position.x = d.at[0];
    floor.position.z = d.at[1];
    up.set(sig, { d, g, near, l: [...sites(d), ...small(d)] });
    named();
  } catch (e) {
    setTimeout(() => {
      if (up.get(sig) === null) up.delete(sig);
      wanted = '';
    }, 5000);
  }
}
const drop = (g) =>
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) o.material[k].dispose();
    o.material.dispose();
  });
// whose map a town was drawn from stands on the screen as long as it stands here
const line = document.createElement('div');
line.id = 'town-from';
line.hidden = true;
document.body.append(line);
function named() {
  const l = new Set([...up.values()].map((t) => t && t.d.from).filter(Boolean));
  line.textContent = [...l].join(' · ');
  line.hidden = !l.size;
}
const E = new T.Vector3();
// once a picture: does what stands here fit what the server says. eye: the camera, night: from 0 to 1, far: how much of its small things this computer draws
function tend(eye, night, far) {
  const l = (here.place && here.place.towns) || [],
    style = styleOf(here.place && here.place.world),
    key = style + JSON.stringify(l);
  for (const t of up.values())
    if (t && t.near) t.near.tend(E.copy(eye.position).sub(t.g.position), far, night, performance.now() / 1000);
  if (key === wanted) return;
  wanted = key;
  const now = new Set(style === drawn ? l.map((t) => t[1]) : []);
  drawn = style;
  for (const [sig, t] of up)
    if (!now.has(sig)) {
      up.delete(sig);
      if (!t) continue;
      scene.remove(t.g);
      drop(t.g);
    }
  named();
  if (!now.size && floor) {
    scene.remove(floor);
    drop(floor);
    floor = null;
  }
  for (const [m, sig] of l) if (!up.has(sig)) fetchOne(m, sig, style);
}

// ---------- what one can hit ----------
// a house as boxes: one for each wall, and its roof in rows
function boxes(d, h) {
  const [ax, az] = d.at,
    top = h[0],
    out = [],
    rings = h.slice(3).map(pairs);
  for (const p of rings)
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) return;
      out.push(
        box(
          ax + (a[0] + b[0]) / 2,
          top / 2,
          az + (a[1] + b[1]) / 2,
          l,
          top,
          THICK,
          -Math.atan2(b[1] - a[1], b[0] - a[0]),
        ),
      );
    });
  const zs = rings[0].map((q) => q[1]),
    z1 = Math.max(...zs);
  for (let z = Math.min(...zs); z < z1; z += ROWS) {
    const deep = Math.min(ROWS, z1 - z),
      m = z + deep / 2,
      cuts = rings
        .flatMap((p) =>
          p.map((a, i) => {
            const b = p[(i + 1) % p.length];
            return a[1] > m === b[1] > m ? NaN : a[0] + ((b[0] - a[0]) * (m - a[1])) / (b[1] - a[1]);
          }),
        )
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2)
      out.push(box(ax + (cuts[k] + cuts[k + 1]) / 2, top - 0.2, az + m, cuts[k + 1] - cuts[k], 0.4, deep));
  }
  return out;
}
// the walls around a place become solid, so many houses at once; those far away are forgotten. Gives how many are still missing
const held = new WeakMap();
function walls(space, x, z, most = 60) {
  let had = held.get(space),
    left = 0;
  if (!had) held.set(space, (had = new Map()));
  for (const [k, s] of had)
    if (!up.get(s.sig) || Math.hypot(s.x - x, s.z - z) - s.r > AWAY) {
      space.drop(k);
      had.delete(k);
    }
  for (const [sig, t] of up)
    for (const s of t ? t.l : []) {
      const k = sig + s.i;
      if (had.has(k) || Math.hypot(s.x - x, s.z - z) - s.r > NEAR) continue;
      if (most-- <= 0) left++;
      else {
        space.put(k, s.h ? boxes(t.d, s.h) : s.f());
        had.set(k, { sig, x: s.x, z: s.z, r: s.r });
      }
    }
  return left;
}
// may one start here: every plan is there, and the walls around are solid
const stands = (space, x, z) => {
  const named = ((here.place && here.place.towns) || []).map((t) => t[1]);
  return named.every((s) => up.get(s)) && walls(space, x, z, 400) === 0;
};

export { inside, paved, stands, tend, walls };
