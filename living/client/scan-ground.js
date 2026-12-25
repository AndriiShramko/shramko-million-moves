// Measures a real place: coarse walls from its splats when it was published without any, where one starts, and how high its ground is.
// Everything here is in the measure of the place itself, y up; scan.js puts it into the world (spread, below).
//
// The ground is not simply the highest thing: over a street hang wires and trees, and over a hall its roof. So it is walked: from the start on, to every
// square that lies no more than a big step higher or lower and where a person fits. What nobody gets to that way is a roof, a wall or a tree, and there
// the highest point counts, because that is what one sees from above and where a thing can be put.
import { over, rise } from './heights.js';
import { SIDE, build, LEAF } from './voxels.js';
import { sides, WORDS } from './sog.js';

const TALL = 1.7, // steps: so much air a person needs
  THICK = 0.6, // so much of the light a cube has to stop before it is a wall
  BIG = 6, // steps: a splat bigger than that is sky or fog, no wall
  GRID = 128;

// ---------- walls from splats ----------
// Every splat puts its thickness into the cubes that it covers; where enough comes together there is a wall. files: [{ data, l: [[first, how many]] }],
// mid: around which place, far: how far. Gives what voxels.js reads
function cubes(files, mid, far, size) {
  const n = Math.min(SIDE * LEAF, Math.ceil((2 * far) / size)),
    min = mid.map((v) => v - (n * size) / 2),
    heap = new Map(), // leaf -> 64 sums
    add = (x, y, z, v) => {
      const X = Math.floor((x - min[0]) / size),
        Y = Math.floor((y - min[1]) / size),
        Z = Math.floor((z - min[2]) / size);
      if (X < 0 || Y < 0 || Z < 0 || X >= n || Y >= n || Z >= n) return;
      const k = (X >> 2) + (Y >> 2) * SIDE + (Z >> 2) * SIDE * SIDE;
      let l = heap.get(k);
      if (!l) heap.set(k, (l = new Float32Array(64)));
      l[(X & 3) | ((Y & 3) << 2) | ((Z & 3) << 4)] += v;
    };
  for (const { data, l } of files) {
    const at = new Float32Array(data.buffer, data.byteOffset, data.length);
    for (const [first, many] of l)
      for (let i = first; i < first + many; i++) {
        const o = i * WORDS,
          a = (data[o + 3] >>> 24) / 255;
        if (a < 0.15 || Math.abs(-at[o] - mid[0]) > far + BIG || Math.abs(at[o + 2] - mid[2]) > far + BIG) continue;
        const s = sides(data, o).map((v) => ({ v, r: Math.hypot(...v) })),
          big = s.sort((p, q) => q.r - p.r);
        if (big[0].r > BIG) continue;
        // its two long sides are walked, the short one is thinner than a cube nearly always
        const nu = Math.min(12, Math.ceil(big[0].r / size)),
          nv = Math.min(12, Math.ceil(big[1].r / size));
        for (let u = -nu; u <= nu; u++)
          for (let w = -nv; w <= nv; w++) {
            const p = nu ? u / nu : 0,
              q = nv ? w / nv : 0,
              f = p * p + q * q;
            if (f > 1.01) continue;
            const x = at[o] + big[0].v[0] * p + big[1].v[0] * q,
              y = at[o + 1] + big[0].v[1] * p + big[1].v[1] * q,
              z = at[o + 2] + big[0].v[2] * p + big[1].v[2] * q;
            add(-x, -y, z, a * Math.exp(-f / 2));
          }
      }
  }
  const full = new Map();
  for (const [k, l] of heap) {
    let lo = 0,
      hi = 0;
    for (let i = 0; i < 32; i++) {
      if (l[i] > THICK) lo |= 1 << i;
      if (l[i + 32] > THICK) hi |= 1 << i;
    }
    if (lo || hi) full.set(k, [lo >>> 0, hi >>> 0]);
  }
  return build(full, min, size);
}

// ---------- columns ----------
// V: Voxels that lie as in the file (no turn, scale 1). Gives, for the column at x, z, what one can stand on from `top` down to `low`, highest first,
// with the air above it: [[y, air], ...]
function floors(V, x, z, low, top) {
  const { V: G } = V,
    s = G.size,
    f = G.old ? -1 : 1,
    X = Math.floor((f * x - G.min[0]) / s),
    Z = Math.floor((z - G.min[2]) / s),
    row = (y) => Math.floor((f * y - G.min[1]) / s),
    out = [];
  let air = Infinity;
  for (let q = row(top), end = row(low); f > 0 ? q >= end : q <= end; q -= f) {
    if (!V.full(X, q, Z)) {
      air += s;
      continue;
    }
    if (air > 0) out.push([f * (q * s + G.min[1]) + (f > 0 ? s : 0), air]);
    air = 0;
  }
  return out;
}

// Where one begins: under the camera of the scene when there is ground not far below it, else along the way it looks, else the nearest ground.
// The way is that of ShramkoGSFPV (collision/start.ts). camera: { at, to } or nothing. Gives [x, y of the ground, z, degrees]
function start(V, camera, mid, far) {
  const c = camera ? camera.at : mid,
    t = camera ? camera.to : [mid[0], mid[1], mid[2] - 1],
    [dx, dz] = [t[0] - c[0], t[2] - c[2]],
    turn = Math.round((Math.atan2(dx, -dz) * 180) / Math.PI),
    on = (x, y, z, deep) => {
      const l = floors(V, x, z, y - deep, y).filter((e) => e[1] >= TALL && e[0] < y);
      return l.length ? [x, l[0][0], z, turn] : null;
    };
  let p = on(c[0], c[1] + 0.3, c[2], 6);
  for (let i = 1; i <= 200 && !p; i++) {
    const k = (i / 200) * 4;
    p = on(c[0] + dx * k, c[1] + (t[1] - c[1]) * k + 0.3, c[2] + dz * k, 200);
  }
  for (let r = 1; r < far && !p; r += 1)
    for (let a = 0; a < 12 && !p; a++) p = on(c[0] + Math.cos(a / 2) * r, c[1] + 3, c[2] + Math.sin(a / 2) * r, 200);
  return p;
}

// ---------- the grid ----------
// from: [x, y, z] of the ground where one starts, far: how far to every side. Gives { x, z, step, n, h, open } in the measure of the place, h in its own steps
function survey(V, from, far) {
  const n = GRID,
    step = Math.max(V.V.size, (2 * far) / n),
    x0 = from[0] - (n / 2) * step,
    z0 = from[2] - (n / 2) * step,
    climb = Math.max(0.5, step * 0.6) + V.V.size,
    all = [],
    h = new Float32Array(n * n).fill(NaN),
    open = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      all.push(
        floors(V, x0 + (i + 0.5) * step, z0 + (j + 0.5) * step, from[1] - 60, from[1] + 150).filter(
          (e) => e[1] >= TALL,
        ),
      );
  // the walk
  const mid = (n / 2) * n + n / 2,
    todo = [mid];
  h[mid] = from[1];
  open[mid] = 1;
  for (let q = 0; q < todo.length; q++) {
    const c = todo[q],
      i = c % n,
      j = (c / n) | 0;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const I = i + a,
        J = j + b,
        k = J * n + I;
      if (I < 0 || J < 0 || I >= n || J >= n || open[k]) continue;
      let best = null;
      for (const [y] of all[k])
        if (Math.abs(y - h[c]) <= climb && (best === null || Math.abs(y - h[c]) < Math.abs(best - h[c]))) best = y;
      if (best === null) continue;
      h[k] = best;
      open[k] = 1;
      todo.push(k);
    }
  }
  for (let k = 0; k < n * n; k++) if (!open[k] && all[k].length) h[k] = all[k][0][0];
  return { x: x0, z: z0, step, n, h: filled(h, open, n), open };
}
// A square with a hole in it takes the height of its neighbours, and whether one can walk there: a scan has no ground where a car stood. Far from
// everything that is known nobody can walk
function filled(h, open, n) {
  let row = [];
  for (let k = 0; k < h.length; k++) if (!Number.isNaN(h[k])) row.push(k);
  if (!row.length) return h.fill(0);
  for (let far = 0; row.length; far++) {
    const next = [];
    for (const c of row) {
      const i = c % n;
      for (const k of [i ? c - 1 : -1, i < n - 1 ? c + 1 : -1, c - n, c + n]) {
        if (k < 0 || k >= h.length || !Number.isNaN(h[k])) continue;
        h[k] = h[c];
        open[k] = far < 3 ? open[c] : 0;
        next.push(k);
      }
    }
    row = next;
  }
  return h;
}
// The same grid in the world, as the server takes it (heights.js): a place that is turned gets new squares, each looks up what lies under it.
// at: { x, y, z, turn, scale } of the place, begin: what start() gave
function spread(g, at, begin) {
  const s = Math.sin(at.turn),
    c = Math.cos(at.turn),
    out = (x, z) => [at.x + (x * c + z * s) * at.scale, at.z + (-x * s + z * c) * at.scale],
    half = (g.n * g.step) / 2,
    wide = half * (Math.abs(s) + Math.abs(c)) * at.scale,
    [mx, mz] = out(g.x + half, g.z + half),
    step = Math.max(0.1, Math.min(64, +((2 * wide) / GRID).toFixed(3))),
    x0 = +(mx - (GRID / 2) * step).toFixed(2),
    z0 = +(mz - (GRID / 2) * step).toFixed(2),
    h = [],
    open = [];
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const X = (x0 + (i + 0.5) * step - at.x) / at.scale,
        Z = (z0 + (j + 0.5) * step - at.z) / at.scale,
        a = Math.floor((X * c - Z * s - g.x) / g.step),
        b = Math.floor((X * s + Z * c - g.z) / g.step),
        k = a < 0 || b < 0 || a >= g.n || b >= g.n ? -1 : b * g.n + a;
      h.push(k < 0 ? 0 : Math.max(-2000, Math.min(2000, Math.round((g.h[k] * at.scale + at.y) * 10))));
      open.push(k < 0 || g.open[k] ? 1 : 0);
    }
  const [sx, sz] = out(begin[0], begin[2]);
  return {
    x: x0,
    z: z0,
    step,
    n: GRID,
    k: GRID,
    h,
    open: open.join(''),
    start: [+sx.toFixed(2), +sz.toFixed(2), Math.round((begin[3] - (at.turn * 180) / Math.PI) % 360)],
  };
}

// The earth of a drone. The street itself is hard already (walls); under it, and under every roof, lies an earth at the height of the nearest street, so
// that nobody falls out of the world through a hole in the scan, and one can fly into a hall. g: the grid in the world (spread), under: tenths of a step
// lower than the street. Gives low(x, z)
function deep(g, under) {
  const h = filled(
      Float32Array.from(g.h, (v, i) => (g.open[i] === '1' ? v : NaN)),
      new Uint8Array(g.h.length),
      g.n,
    ),
    flat = { ...g, h: Array.from(h, (v) => v - under), open: '1'.repeat(g.h.length) },
    least = flat.h.reduce((a, b) => Math.min(a, b), Infinity) / 10;
  return (x, z) => (over(flat, x, z) < 0 ? least : rise(flat, x, z));
}

export { cubes, deep, filled, floors, start, survey, spread };
