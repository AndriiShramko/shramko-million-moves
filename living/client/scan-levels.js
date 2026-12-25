// Which splats of a big place are drawn: the place is cut into pieces, and each piece is there in several levels, from every splat (level 0) to few big ones.
// A computer can draw only so many (scan.js says how many), so the pieces that look coarsest from where the eye is get finer ones first.
// The list of the pieces is lod-meta.json of SuperSplat; the idea to spend a budget by the size on the screen is that of ShramkoGSFPV (view-lod.ts).
const NODES = 60000,
  FILES = 4000,
  LEVELS = 16,
  DEEP = 48,
  NAME = /^[\w-]{1,40}(?:\/[\w-]{1,40}){0,3}\/meta\.json$/,
  bad = (why) => {
    throw new Error('levels: ' + why);
  },
  whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

// the list, looked over: { files: names, levels, pieces: [{ mid, r, of: for each level [file, first, how many] or null }] }.
// Places are turned the way the game counts them: y goes up
function list(m) {
  if (!m || !whole(m.lodLevels, 1, LEVELS) || !Array.isArray(m.filenames)) bad('no list');
  if (
    !m.filenames.length ||
    m.filenames.length > FILES ||
    !m.filenames.every((f) => typeof f === 'string' && NAME.test(f))
  )
    bad('the names of the files');
  const pieces = [],
    three = (l) => Array.isArray(l) && l.length === 3 && l.every((v) => typeof v === 'number' && Math.abs(v) < 1e7);
  let seen = 0;
  const go = (n, deep) => {
    if (!n || typeof n !== 'object' || ++seen > NODES || deep > DEEP) bad('the tree is too big');
    if (n.lods && typeof n.lods === 'object') {
      const b = n.bound || {};
      if (!three(b.min) || !three(b.max)) bad('where a piece is');
      const of = [];
      for (let l = 0; l < m.lodLevels; l++) {
        const e = n.lods[l];
        if (e === undefined || e === null || !e.count) {
          of.push(null);
          continue;
        }
        if (!whole(e.file, 0, m.filenames.length - 1) || !whole(e.offset, 0, 3e6) || !whole(e.count, 1, 3e6))
          bad('a level of a piece');
        of.push([e.file, e.offset, e.count]);
      }
      if (of.some(Boolean)) {
        const [x, y, z] = b.min.map((v, i) => (v + b.max[i]) / 2);
        pieces.push({ mid: [-x, -y, z], r: Math.hypot(...b.min.map((v, i) => b.max[i] - v)) / 2, of });
      }
    }
    if (n.children !== undefined && !Array.isArray(n.children)) bad('the tree');
    for (const c of n.children || []) go(c, deep + 1);
  };
  go(m.tree, 0);
  if (!pieces.length) bad('nothing is in it');
  return { files: m.filenames.slice(), levels: m.lodLevels, pieces };
}
// A place that comes as one file has no levels, so they are made here: it is cut into pieces of 4096 splats that follow each other in the file (they lie near
// each other there), and a coarser level is every second, fourth … one of them, each a little bigger. data: what sog() gave, WORDS numbers for a splat.
// Gives the pieces, and what would be the files of each level
const CUT = 4096,
  WORDS = 8;
function cut(data, grow) {
  const n = data.length / WORDS,
    at = new Float32Array(data.buffer, data.byteOffset, data.length),
    pieces = [],
    ready = [data];
  for (let i = 0; i < n; i += CUT) {
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity],
      many = Math.min(CUT, n - i);
    for (let k = i; k < i + many; k++)
      for (let a = 0; a < 3; a++) {
        const v = at[k * WORDS + a];
        if (v < lo[a]) lo[a] = v;
        if (v > hi[a]) hi[a] = v;
      }
    const [x, y, z] = lo.map((v, a) => (v + hi[a]) / 2);
    pieces.push({ mid: [-x, -y, z], r: Math.hypot(...lo.map((v, a) => hi[a] - v)) / 2 + 0.1, of: [[0, i, many]] });
  }
  for (let l = 1; l < 6; l++) {
    const step = 1 << l,
      out = new Uint32Array(pieces.reduce((s, p) => s + Math.ceil(p.of[0][2] / step), 0) * WORDS);
    let to = 0;
    for (const p of pieces) {
      const [, first, many] = p.of[0];
      p.of.push([l, to, Math.ceil(many / step)]);
      for (let k = first; k < first + many; k += step, to++) {
        out.set(data.subarray(k * WORDS, (k + 1) * WORDS), to * WORDS);
        grow(out, to * WORDS, step ** 0.45);
      }
    }
    ready.push(out);
  }
  return { L: { files: ready.map((_, l) => 'level' + l), levels: ready.length, pieces }, ready };
}

// the biggest first
class Heap {
  constructor() {
    this.l = [];
  }
  put(v, k) {
    const l = this.l;
    let i = l.length;
    l.push(null);
    while (i) {
      const p = (i - 1) >> 1;
      if (l[p][0] >= v) break;
      l[i] = l[p];
      i = p;
    }
    l[i] = [v, k];
  }
  take() {
    const l = this.l,
      top = l[0],
      e = l.pop();
    if (!l.length) return top;
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= l.length) break;
      if (k + 1 < l.length && l[k + 1][0] > l[k][0]) k++;
      if (l[k][0] <= e[0]) break;
      l[i] = l[k];
      i = k;
    }
    l[i] = e;
    return top;
  }
}

// How coarse a piece looks: about how far its splats lie from each other, seen from the eye. What lies beside the picture counts less, and what lies
// behind it least, but never nothing: a drone turns round in half a second
function coarse(p, n, eye, dir, cos) {
  const x = p.mid[0] - eye[0],
    y = p.mid[1] - eye[1],
    z = p.mid[2] - eye[2],
    d = Math.hypot(x, y, z),
    near = Math.max(1.5, d - p.r),
    ahead = d > p.r * 1.2 ? (x * dir[0] + y * dir[1] + z * dir[2]) / d : 1,
    k = ahead > cos ? 1 : ahead > cos - 0.35 ? 0.5 : 0.2;
  return ((Math.min(p.r, 60) / Math.sqrt(n)) * k) / near;
}
const under = (of, l) => {
  for (let k = l - 1; k >= 0; k--) if (of[k]) return k;
  return -1;
};
// L: what list() gave, view: { eye, dir, cos (of half the picture, corner to corner) } in the measure of the place, budget: how many splats.
// Gives the level of each piece, -1 for one that is not drawn at all. fine: smaller than that on the screen nobody sees it
function choose(L, view, budget, fine = 0.0011) {
  const { pieces } = L,
    out = new Int8Array(pieces.length).fill(-1),
    H = new Heap(),
    first = [];
  let sum = 0;
  pieces.forEach((p, i) => {
    let l = p.of.length - 1;
    while (!p.of[l]) l--;
    first.push([coarse(p, 1, view.eye, view.dir, view.cos), i, l]);
  });
  // even the coarsest picture of all may be too much: then the smallest pieces are left out
  first.sort((a, b) => b[0] - a[0]);
  for (const [, i, l] of first) {
    const p = pieces[i],
      n = p.of[l][2];
    if (sum + n > budget) continue;
    out[i] = l;
    sum += n;
    H.put(coarse(p, n, view.eye, view.dir, view.cos), i);
  }
  while (H.l.length) {
    const [v, i] = H.take();
    if (v < fine) break;
    const p = pieces[i],
      l = under(p.of, out[i]);
    if (l < 0) continue;
    const more = p.of[l][2] - p.of[out[i]][2];
    if (sum + more > budget) continue;
    out[i] = l;
    sum += more;
    H.put(coarse(p, p.of[l][2], view.eye, view.dir, view.cos), i);
  }
  return { levels: out, sum };
}
// the level from which the walls and the heights are measured when nobody has published them: the finest one of not more than `most` splats
function survey(L, most) {
  const sum = Array(L.levels).fill(0);
  for (const p of L.pieces) p.of.forEach((e, l) => (sum[l] += e ? e[2] : 0));
  for (let l = 0; l < L.levels; l++) if (sum[l] && sum[l] <= most) return l;
  return L.levels - 1;
}

export { list, cut, choose, survey };
