// The ground of a world without an edge. The land is 1024 by 1024 plots of 32 by 32 cells on 17 levels. Nobody could keep all of it
// in memory, so only what somebody built is kept: a block for one plot on one level, made when the first wall, floor or house comes there.
// These are methods of World (world.js). An empty plot costs nothing at all.
'use strict';
const { L, clamp } = require('./laws.js');
const W = L.W,
  H = L.H,
  N = W * H,
  LV = L.LEVELS,
  NL = 2 * LV + 1,
  SIDE = L.SIDE,
  OLD = 6,
  FAR = 8192, // the places of a move over several fields are counted from so far outside its first plot
  AREA = L.PLOT * L.PLOT;
// a cell is one number: first the level (the ground keeps the plain numbers), then the row, then the column
const base = (lv) => (lv ? (((lv % NL) + NL) % NL) * N : 0),
  low = (c) => (c < N ? c : c % N),
  lvOf = (c) => {
    const k = c < N ? 0 : Math.floor(c / N);
    return k > LV ? k - NL : k;
  };
const ci = (x, z, lv) => base(lv) + clamp(Math.floor(z), 0, H - 1) * W + clamp(Math.floor(x), 0, W - 1),
  xOf = (c) => low(c) & (W - 1),
  zOf = (c) => low(c) >> 15;
// the place of a cell inside its block (row and column in 0..31), and the number of the block
const kOf = (c) => {
    const r = low(c);
    return ((r >> 10) & 992) | (r & 31);
  },
  blockOf = (c) => {
    const r = low(c);
    return (c < N ? 0 : Math.floor(c / N) * 1048576) + (((r >> 20) << 10) | ((r >> 5) & 1023));
  };
// the stairs in the middle of every plot, on every level: nobody builds on them, everybody may stand there
const middle = (k) => {
  const x = k & 31,
    z = k >> 5;
  return x > 14 && x < 18 && z > 14 && z < 18;
};

// The number of a plot. The first 36 are the old map, 6 by 6, row by row. Every next one lies in a square shell around them, to the right
// and down: shell s holds the numbers s*s to (s+1)*(s+1)-1, first its right column from the top, then its bottom row from the left.
const plotXY = (n) => {
  if (n < OLD * OLD) return [n % OLD, (n / OLD) | 0];
  const s = Math.floor(Math.sqrt(n)),
    k = n - s * s;
  return k < s ? [s, k] : [k - s, s];
};
const plotNo = (i, j) => {
  if (i < OLD && j < OLD) return j * OLD + i;
  const s = Math.max(i, j);
  return j < s ? s * s + j : s * s + s + i;
};

// what lies on the cells of a block: a cell keeps two bytes, the words about it (colour, kind, whose move) are kept once for all cells of one build
class Tiles {
  constructor() {
    this.ix = new Uint16Array(AREA);
    this.pal = [null];
    this.n = 0;
  }
  get(k) {
    return this.pal[this.ix[k]] || undefined;
  }
  set(k, v) {
    let i = this.pal.lastIndexOf(v);
    if (i < 1) {
      i = this.pal.indexOf(null, 1);
      if (i < 0) i = this.pal.length;
      this.pal[i] = v;
    }
    if (!this.ix[k]) this.n++;
    this.ix[k] = i;
  }
  delete(k) {
    if (!this.ix[k]) return false;
    this.ix[k] = 0;
    this.n--;
    return true;
  }
}
class Block {
  constructor(key) {
    this.key = key;
    this.px = key & 1023;
    this.pz = (key >> 10) & 1023;
    const l = key >> 20;
    this.lv = l > LV ? l - NL : l;
    this.c0 = l * N + this.pz * 32 * W + this.px * 32;
    this.floor = this.made = this.wall = this.moat = this.solid = this.real = null;
    this.ns = 0;
    if (l) {
      this.real = new Uint8Array(AREA);
      for (let k = 0; k < AREA; k++) if (middle(k)) this.real[k] = 1;
    }
  }
  cell(k) {
    return this.c0 + (k >> 5) * W + (k & 31);
  }
}
// floors and walls of the whole land, read like one Map from the number of a cell to what lies on it
class Field {
  constructor(w, name) {
    this.w = w;
    this.name = name;
  }
  get(c) {
    const b = this.w.blk(c),
      t = b && b[this.name];
    return t ? t.get(kOf(c)) : undefined;
  }
  has(c) {
    return this.get(c) !== undefined;
  }
  set(c, v) {
    const b = this.w.block1(c);
    (b[this.name] || (b[this.name] = new Tiles())).set(kOf(c), v);
    return this;
  }
  delete(c) {
    const b = this.w.blk(c),
      t = b && b[this.name];
    return !!t && t.delete(kOf(c));
  }
  *[Symbol.iterator]() {
    for (const b of this.w.blocks.values()) {
      const t = b[this.name];
      if (t && t.n) for (let k = 0; k < AREA; k++) if (t.ix[k]) yield [b.cell(k), t.pal[t.ix[k]]];
    }
  }
  *values() {
    for (const e of this) yield e[1];
  }
  get size() {
    let n = 0;
    for (const b of this.w.blocks.values()) if (b[this.name]) n += b[this.name].n;
    return n;
  }
}

const Cells = {
  // the block of a cell; the last one is remembered, because neighbours are asked one after another
  blk(c) {
    const k = blockOf(c);
    if (k === this.bk) return this.bb;
    this.bk = k;
    return (this.bb = this.blocks.get(k));
  },
  block1(c) {
    let b = this.blk(c);
    if (!b) {
      b = new Block(blockOf(c));
      this.blocks.set(b.key, b);
      this.bb = b;
    }
    return b;
  },
  // all levels of one plot where something is built
  *stack(px, pz) {
    for (let l = 0; l < NL; l++) {
      const b = this.blocks.get(l * 1048576 + ((pz << 10) | px));
      if (b) yield b;
    }
  },
  wallAt(c) {
    const b = this.blk(c);
    return b && b.wall ? b.wall[kOf(c)] : 0;
  },
  moatAt(c) {
    const b = this.blk(c);
    return b && b.moat ? b.moat[kOf(c)] : 0;
  },
  solidAt(c) {
    const b = this.blk(c);
    return b && b.solid ? b.solid[kOf(c)] : 0;
  },
  // the ground is everywhere. On the other levels one stands only where somebody built a floor, and in the middle of every world: there are the stairs, open to all
  realAt(c) {
    if (c < N) return true;
    const b = this.blk(c),
      k = kOf(c);
    return b ? !!b.real[k] : middle(k);
  },
  // the cells of stairs that no wall, water or building may take. On the open ground of an inner world only those in its middle: a sea there has no holes,
  // and nobody can be shut in, the way out is always there
  landing(c) {
    if (!middle(kOf(c))) return false;
    if (!this.id || c >= N) return true;
    const r = this.homeOf(this.players.get(this.id));
    return !!r && blockOf(c) === ((r.pz << 10) | r.px);
  },
  setWall(c, v) {
    const b = v ? this.block1(c) : this.blk(c);
    if (b && (v || b.wall)) (b.wall || (b.wall = new Float32Array(AREA)))[kOf(c)] = v;
  },
  setMoat(c, v) {
    const b = v ? this.block1(c) : this.blk(c);
    if (b && (v || b.moat)) (b.moat || (b.moat = new Uint8Array(AREA)))[kOf(c)] = v;
  },
  setSolid(c, id) {
    const b = id ? this.block1(c) : this.blk(c);
    if (!b || (!id && !b.solid)) return;
    const s = b.solid || (b.solid = new Int32Array(AREA)),
      k = kOf(c);
    b.ns += (id ? 1 : 0) - (s[k] ? 1 : 0);
    s[k] = id;
    if (!id) this.tidy(b);
  },
  setReal(c) {
    if (c >= N) this.block1(c).real[kOf(c)] = 1;
  },
  unreal(c) {
    if (c < N) return;
    const b = this.blk(c),
      k = kOf(c);
    if (b && !middle(k) && !(b.floor && b.floor.ix[k]) && !(b.made && b.made.ix[k])) b.real[k] = 0;
  },
  // a block with nothing in it is forgotten
  tidy(b) {
    if (b.ns || (b.floor && b.floor.n) || (b.made && b.made.n)) return;
    this.blocks.delete(b.key);
    if (this.bk === b.key) this.bb = undefined;
  },
  // all that one move has in a block goes; tells how many cells that were
  wipe(b, id) {
    let n = 0;
    for (const name of ['floor', 'made']) {
      const t = b[name];
      if (!t) continue;
      const gone = t.pal.map((v) => !!v && (v.m || v[1]) === id);
      if (!gone.includes(true)) continue;
      for (let k = 0; k < AREA; k++)
        if (gone[t.ix[k]]) {
          t.ix[k] = 0;
          t.n--;
          n++;
          if (name === 'made') {
            if (b.wall) b.wall[k] = 0;
            if (b.moat) b.moat[k] = 0;
            if (this.broken.size) this.broken.delete(b.cell(k));
          }
          this.unreal(b.cell(k));
        }
      gone.forEach((g, i) => {
        if (g) t.pal[i] = null;
      });
    }
    this.tidy(b);
    return n;
  },
};
module.exports = {
  Cells,
  Field,
  Tiles,
  Block,
  base,
  lvOf,
  ci,
  xOf,
  zOf,
  kOf,
  blockOf,
  middle,
  plotXY,
  plotNo,
  W,
  H,
  N,
  LV,
  NL,
  SIDE,
  OLD,
  FAR,
};
