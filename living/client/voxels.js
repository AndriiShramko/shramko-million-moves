// The walls of a real place: small cubes in a tree of eights, as SuperSplat publishes them (scene.voxel.json and .bin, made by splat-transform), or made
// here from the splats of a scene that has none. It answers what a drone asks (solid.js): what is nearest, and which boxes lie here.
//
// The tree: every node is one number. 0xff000000: all of it is full. High byte 0: a leaf of 4 by 4 by 4 cubes, the rest is its number in `leaves` (two
// numbers of 32 bits, a bit for each cube). Else the high byte says which of the eight parts there are, and the rest where the first of them stands.
// How this tree is read comes from the viewer of SuperSplat (MIT License, Copyright (c) 2011-2026 PlayCanvas Ltd.), as ShramkoGSFPV reads it.
const FULL = 0xff000000,
  LEAF = 4,
  MOST = 24e6, // numbers in both lists together: 96 MB
  DEEP = 14,
  ASK = 30000; // parts of the tree that one question looks at
const bits = (n) => {
    n -= (n >>> 1) & 0x55555555;
    n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
    return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  },
  bad = (why) => {
    throw new Error('voxels: ' + why);
  };

// what is written about the walls, looked over: { min, size, n, deep, nodes, leaves, old }
function list(m) {
  const g = m && m.gridBounds,
    fine = (l) => Array.isArray(l) && l.length === 3 && l.every((v) => typeof v === 'number' && Math.abs(v) < 1e5),
    count = (v) => Number.isInteger(v) && v >= 0 && v <= MOST;
  if (!g || !fine(g.min) || !fine(g.max)) bad('where they are');
  if (!(m.voxelResolution >= 0.01 && m.voxelResolution <= 10) || m.leafSize !== LEAF) bad('how big they are');
  if (!Number.isInteger(m.treeDepth) || m.treeDepth < 0 || m.treeDepth > DEEP) bad('how deep the tree is');
  if (!count(m.nodeCount) || !count(m.leafDataCount) || m.nodeCount + m.leafDataCount > MOST) bad('how many there are');
  return {
    min: g.min.slice(),
    size: m.voxelResolution,
    deep: m.treeDepth,
    nodes: m.nodeCount,
    leaves: m.leafDataCount,
    old: !(parseFloat(m.version) >= 1.1), // the first files had x and y the other way round
  };
}
// the same with the numbers themselves, from the bytes of the second file. Every step down the tree has to lead on in the list: so no walk goes in circles
function open(L, buffer) {
  if (buffer.byteLength < (L.nodes + L.leaves) * 4) bad('the file ends too early');
  const all = new Uint32Array(buffer, 0, L.nodes + L.leaves),
    nodes = all.slice(0, L.nodes),
    leaves = all.slice(L.nodes);
  for (let i = 0; i < nodes.length; i++) {
    const v = nodes[i],
      parts = v >>> 24,
      at = v & 0xffffff;
    if (v === FULL) continue;
    if (parts ? at <= i || at + bits(parts) > nodes.length : at * 2 + 1 >= leaves.length) bad('the tree is broken');
  }
  return { min: L.min, size: L.size, deep: L.deep, old: L.old, nodes, leaves };
}

// ---------- made here ----------
// cubes: a Map from the number of a leaf to its 64 bits as [low, high]; a leaf number is x + y * SIDE + z * SIDE * SIDE of its place in leaves
const SIDE = 1024;
function build(cubes, min, size) {
  let most = 1;
  for (const k of cubes.keys())
    most = Math.max(most, k % SIDE, Math.floor(k / SIDE) % SIDE, Math.floor(k / SIDE / SIDE));
  let deep = 0;
  while (1 << deep <= most) deep++;
  // from the leaves up: which parts each node has
  const rows = [cubes];
  for (let d = 0; d < deep; d++) {
    const up = new Map();
    for (const k of rows[0].keys()) {
      const x = k % SIDE,
        y = Math.floor(k / SIDE) % SIDE,
        z = Math.floor(k / SIDE / SIDE),
        p = (x >> 1) + (y >> 1) * SIDE + (z >> 1) * SIDE * SIDE;
      up.set(p, (up.get(p) || 0) | (1 << ((x & 1) | ((y & 1) << 1) | ((z & 1) << 2))));
    }
    rows.unshift(up);
  }
  // and from the top down into the list, row by row
  const nodes = [],
    leaves = [];
  let row = [0],
    next = 1;
  if (!cubes.size) return { min, size, deep: 0, old: false, nodes: new Uint32Array(0), leaves: new Uint32Array(0) };
  for (let d = 0; d < deep; d++) {
    const below = [];
    for (const k of row) {
      const parts = rows[d].get(k),
        x = (k % SIDE) * 2,
        y = (Math.floor(k / SIDE) % SIDE) * 2,
        z = Math.floor(k / SIDE / SIDE) * 2;
      nodes.push(((parts << 24) | next) >>> 0);
      for (let o = 0; o < 8; o++)
        if (parts & (1 << o)) {
          below.push(x + (o & 1) + (y + ((o >> 1) & 1)) * SIDE + (z + (o >> 2)) * SIDE * SIDE);
          next++;
        }
    }
    row = below;
  }
  for (const k of row) {
    const [lo, hi] = cubes.get(k);
    if (lo === 0xffffffff && hi === 0xffffffff) nodes.push(FULL);
    else {
      nodes.push(leaves.length / 2);
      leaves.push(lo, hi);
    }
  }
  return { min, size, deep, old: false, nodes: Uint32Array.from(nodes), leaves: Uint32Array.from(leaves) };
}

// ---------- the answers ----------
// V: what open or build gave. at: { x, y, z, turn (radians), scale }: how the place lies in the world. Every box is the same object each time it is asked
// for, so whoever wants to leave one out can name it (solid.js)
class Voxels {
  constructor(V, at) {
    this.V = V;
    this.at = at;
    this.s = Math.sin(at.turn);
    this.c = Math.cos(at.turn);
    this.top = V.size * LEAF * 2 ** V.deep;
    this.made = new Map();
    this.best = 0;
    this.node = null;
  }
  // from the world into the place: the numbers of its own cubes
  into(x, y, z) {
    const { V, at, s, c } = this,
      X = x - at.x,
      Z = z - at.z,
      f = V.old ? -1 : 1;
    this.px = (f * (X * c - Z * s)) / at.scale - V.min[0];
    this.py = (f * (y - at.y)) / at.scale - V.min[1];
    this.pz = (X * s + Z * c) / at.scale - V.min[2];
  }
  // the box of a cube or of a full part of the tree, in the world
  box(x, y, z, size) {
    const k = ((z * 65536 + y) * 65536 + x) * 2 + (size > this.V.size ? 1 : 0);
    let b = this.made.get(k);
    if (b) return b;
    const { V, at, s, c } = this,
      f = V.old ? -1 : 1,
      X = f * (x * V.size + size / 2 + V.min[0]) * at.scale,
      Y = f * (y * V.size + size / 2 + V.min[1]) * at.scale,
      Z = (z * V.size + size / 2 + V.min[2]) * at.scale,
      h = (size * at.scale) / 2;
    b = { x: at.x + X * c + Z * s, y: at.y + Y, z: at.z - X * s + Z * c, w: h, h, d: h, s, c };
    if (this.made.size > 50000) this.made.clear();
    this.made.set(k, b);
    return b;
  }
  // f(x, y, z: the first cube, size) for every full part that comes nearer than this.best to the point (in cubes of the place, into())
  walk(i, x, y, z, size, f) {
    const { V, px, py, pz } = this,
      v = V.nodes[i],
      parts = v >>> 24;
    if (v === FULL) return f(x, y, z, size);
    // a file of a stranger may lead back to the same parts again and again: a question has an end
    if (--this.left < 0 || (parts && size <= V.size * LEAF)) return undefined;
    if (!parts) {
      const at = (v & 0xffffff) * 2;
      for (let w = 0; w < 2; w++) {
        let m = V.leaves[at + w];
        while (m) {
          const b = 31 - Math.clz32(m & -m),
            n = b + w * 32;
          m &= m - 1;
          f(x + (n & 3), y + ((n >> 2) & 3), z + (n >> 4), V.size);
        }
      }
      return undefined;
    }
    const half = size / 2,
      step = Math.round(half / V.size),
      near =
        (px > (x + step) * V.size ? 1 : 0) | (py > (y + step) * V.size ? 2 : 0) | (pz > (z + step) * V.size ? 4 : 0);
    // the part in which the point lies comes first, then the others: most of them are too far away by then
    for (let q = 0; q < 8; q++) {
      const o = q ^ near;
      if (!(parts & (1 << o))) continue;
      const X = x + (o & 1 ? step : 0),
        Y = y + (o & 2 ? step : 0),
        Z = z + (o & 4 ? step : 0);
      if (this.far(X, Y, Z, half) < this.best)
        this.walk((v & 0xffffff) + bits(parts & ((1 << o) - 1)), X, Y, Z, half, f);
    }
    return undefined;
  }
  // how far the point is from a part, outside of it; 0 inside
  far(x, y, z, size) {
    const s = this.V.size,
      a = Math.max(x * s - this.px, this.px - x * s - size, 0),
      b = Math.max(y * s - this.py, this.py - y * s - size, 0),
      c = Math.max(z * s - this.pz, this.pz - z * s - size, 0);
    return Math.sqrt(a * a + b * b + c * c);
  }
  // The nearest box to a point of the world, nearer than `most`; below zero inside of it. Gives the distance and leaves the box in this.node, null when
  // there is none. off: a set of boxes that do not count
  dist(x, y, z, most, off) {
    this.node = null;
    if (!this.V.nodes.length) return most;
    this.into(x, y, z);
    const k = this.at.scale;
    this.best = most / k;
    this.left = ASK;
    if (this.far(0, 0, 0, this.top) >= this.best) return most;
    let got = most;
    this.walk(0, 0, 0, 0, this.top, (X, Y, Z, size) => {
      const s = this.V.size,
        out = this.far(X, Y, Z, size),
        side = (p, q) => Math.min(p - q * s, q * s + size - p),
        d = (out || -Math.min(side(this.px, X), side(this.py, Y), side(this.pz, Z))) * k;
      if (d >= got) return;
      const b = this.box(X, Y, Z, size);
      if (off && off.has(b)) return;
      this.node = b;
      got = d;
      this.best = Math.max(out, 1e-9);
    });
    return got;
  }
  // every box that comes nearer than r to the point
  each(x, y, z, r, f) {
    if (!this.V.nodes.length) return;
    this.into(x, y, z);
    this.best = r / this.at.scale;
    this.left = ASK;
    if (this.far(0, 0, 0, this.top) >= this.best) return;
    this.walk(0, 0, 0, 0, this.top, (X, Y, Z, size) => {
      if (this.far(X, Y, Z, size) < this.best) f(this.box(X, Y, Z, size));
    });
  }
  // the highest box under a point of the world, not higher than y and not lower than low; null when there is none
  under(x, y, z, low) {
    const s = this.V.size,
      f = this.V.old ? -1 : 1;
    this.into(x, y, z);
    const X = Math.floor(this.px / s),
      Z = Math.floor(this.pz / s),
      from = Math.floor(this.py / s);
    for (let i = 0, n = Math.min(2000, Math.ceil((y - low) / this.at.scale / s) + 1); i < n; i++)
      if (this.full(X, from - i * f, Z)) {
        const b = this.box(X, from - i * f, Z, s);
        if (b.y + b.h <= y) return b;
      }
    return null;
  }
  // is this cube of the place full
  full(x, y, z) {
    const { V } = this,
      all = LEAF << V.deep;
    if (!V.nodes.length || x < 0 || y < 0 || z < 0 || x >= all || y >= all || z >= all) return false;
    let i = 0;
    for (let d = V.deep - 1; ; d--) {
      const v = V.nodes[i],
        parts = v >>> 24;
      if (v === FULL) return true;
      if (!parts) {
        const n = (x & 3) | ((y & 3) << 2) | ((z & 3) << 4);
        return !!((V.leaves[(v & 0xffffff) * 2 + (n >> 5)] >>> (n & 31)) & 1);
      }
      if (d < 0) return false;
      const o = ((x >> (d + 2)) & 1) | (((y >> (d + 2)) & 1) << 1) | (((z >> (d + 2)) & 1) << 2);
      if (!(parts & (1 << o))) return false;
      i = (v & 0xffffff) + bits(parts & ((1 << o) - 1));
    }
  }
}

export { LEAF, SIDE, list, open, build, Voxels };
