// A QR code as an SVG, without a library: bytes only, error correction M, versions 1 to 10 (up to 213 characters). For the owner's page (owner.js),
// whose one-time link goes from the computer to the phone. Written after ISO/IEC 18004; test/owner.js reads the codes back.
'use strict';
// version: [codewords for correction in one block, blocks of the first kind, data codewords in each, blocks of the second kind (one codeword more)]
const M = [
  null,
  [10, 1, 16, 0],
  [16, 1, 28, 0],
  [26, 1, 44, 0],
  [18, 2, 32, 0],
  [24, 2, 43, 0],
  [16, 4, 27, 0],
  [18, 4, 31, 0],
  [22, 2, 38, 2],
  [22, 3, 36, 2],
  [26, 4, 43, 1],
];
const PLACES = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];
const EXP = [],
  LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 256) x ^= 285;
}
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

// the codewords that repair a block: what is left of it when it is divided by the generator
function repair(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const h = [...g, 0];
    for (let j = 0; j < g.length; j++) h[j + 1] ^= mul(g[j], EXP[i]);
    g = h;
  }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = r[i];
    if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], f);
  }
  return r.slice(data.length);
}

function words(bytes) {
  let v = 1;
  const room = (k) => M[k][1] * M[k][2] + M[k][3] * (M[k][2] + 1);
  while (v <= 10 && bytes.length + (v > 9 ? 3 : 2) > room(v)) v++;
  if (v > 10) throw new Error('too long for this code');
  const bits = [],
    put = (x, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1);
    };
  put(4, 4);
  put(bytes.length, v > 9 ? 16 : 8);
  for (const b of bytes) put(b, 8);
  const all = room(v) * 8;
  for (let i = 0; i < 4 && bits.length < all; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const d = [];
  for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; d.length < room(v); i++) d.push(i % 2 ? 17 : 236);
  const [n, a, size, b] = M[v],
    blocks = [];
  let at = 0;
  for (let i = 0; i < a + b; i++) {
    const k = size + (i >= a ? 1 : 0);
    blocks.push(d.slice(at, at + k));
    at += k;
  }
  const fix = blocks.map((x) => repair(x, n)),
    out = [];
  for (let i = 0; i <= size; i++) for (const x of blocks) if (i < x.length) out.push(x[i]);
  for (let i = 0; i < n; i++) for (const x of fix) out.push(x[i]);
  return { v, out };
}

const MASKS = [
  (r, c) => (r + c) % 2,
  (r) => r % 2,
  (r, c) => c % 3,
  (r, c) => (r + c) % 3,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2,
  (r, c) => ((r * c) % 2) + ((r * c) % 3),
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];
const bch = (x, poly, n) => {
  let d = x << n;
  const top = 31 - Math.clz32(poly);
  while (d && 31 - Math.clz32(d) >= top) d ^= poly << (31 - Math.clz32(d) - top);
  return (x << n) | d;
};

function matrix(text) {
  const { v, out } = words(Buffer.from(text, 'utf8')),
    n = 17 + 4 * v,
    m = Array.from({ length: n }, () => new Array(n).fill(0)),
    used = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (r, c, x) => {
    if (r >= 0 && c >= 0 && r < n && c < n) {
      m[r][c] = x ? 1 : 0;
      used[r][c] = true;
    }
  };
  for (const [y, x] of [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ])
    for (let r = -1; r < 8; r++)
      for (let c = -1; c < 8; c++) {
        const k = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(y + r, x + c, k !== 2 && k < 4);
      }
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const P = PLACES[v],
    end = P[P.length - 1];
  for (const r of P)
    for (const c of P) {
      if ((r === 6 && (c === 6 || c === end)) || (c === 6 && r === end)) continue;
      for (let i = -2; i < 3; i++)
        for (let j = -2; j < 3; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
    }
  // the places of the two marks (which mask, which version) are kept free before the data goes in
  const format = (mask) => {
    const f = bch(mask, 0x537, 10) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const b = (f >> i) & 1;
      if (i < 6) set(i, 8, b);
      else if (i < 8) set(i + 1, 8, b);
      else set(n - 15 + i, 8, b);
      if (i < 8) set(8, n - 1 - i, b);
      else if (i < 9) set(8, 7, b);
      else set(8, 14 - i, b);
    }
    set(n - 8, 8, 1);
  };
  format(0);
  if (v > 6) {
    const f = bch(v, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const b = (f >> i) & 1,
        r = Math.floor(i / 3),
        c = (i % 3) + n - 11;
      set(r, c, b);
      set(c, r, b);
    }
  }
  const free = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const x of [c, c - 1]) if (!used[r][x]) free.push([r, x]);
    }
  }
  free.forEach(([r, c], i) => {
    m[r][c] = i < out.length * 8 ? (out[i >> 3] >> (7 - (i & 7))) & 1 : 0;
  });
  // of the eight masks the one that is easiest to read
  let best = null;
  for (let k = 0; k < 8; k++) {
    format(k);
    for (const [r, c] of free) if (MASKS[k](r, c) === 0) m[r][c] ^= 1;
    const bad = penalty(m, n);
    if (!best || bad < best.bad) best = { bad, m: m.map((l) => [...l]) };
    for (const [r, c] of free) if (MASKS[k](r, c) === 0) m[r][c] ^= 1;
  }
  return best.m;
}
function penalty(m, n) {
  let bad = 0,
    dark = 0;
  const lines = [...m.map((l) => l.join('')), ...m.map((l, c) => m.map((r) => r[c]).join(''))];
  for (const l of lines) {
    for (const run of l.match(/0{5,}|1{5,}/g) || []) bad += run.length - 2;
    for (let i = 0; i + 11 <= n; i++) {
      const s = l.slice(i, i + 11);
      if (s === '10111010000' || s === '00001011101') bad += 40;
    }
  }
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      dark += m[r][c];
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) bad += 3;
    }
  return bad + 10 * Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5);
}
// black on white in every theme: a camera has to read it
function svg(text) {
  const m = matrix(text),
    n = m.length + 8;
  let d = '';
  m.forEach((l, r) =>
    l.forEach((x, c) => {
      if (x) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    }),
  );
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
module.exports = { matrix, svg };
