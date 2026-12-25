// Reads a picture of the lossless kind of WebP (VP8L) into its bytes. The files of a scanned place (sog.js) are numbers packed as such pictures: every bit
// has to come out as it went in. The browser does not promise that: a canvas mixes the colours with the alpha, and some browsers change what one reads
// back from it, so that nobody can be told apart by their graphics card. So it is read here, by the format as its makers describe it
// (https://developers.google.com/speed/webp/docs/webp_lossless_bitstream_specification). No page and no picture is needed, a check runs it in Node.
// The file comes from strangers: whatever does not fit the format ends with an Error, and no number of it makes a loop or a table without an end.
const LENGTHS = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  // near places have short numbers: rows up in the high four bits, 8 minus the columns to the left in the low ones
  NEAR = [
    0x18, 0x07, 0x17, 0x19, 0x28, 0x06, 0x27, 0x29, 0x16, 0x1a, 0x26, 0x2a, 0x38, 0x05, 0x37, 0x39, 0x15, 0x1b, 0x36,
    0x3a, 0x25, 0x2b, 0x48, 0x04, 0x47, 0x49, 0x14, 0x1c, 0x35, 0x3b, 0x46, 0x4a, 0x24, 0x2c, 0x58, 0x45, 0x4b, 0x34,
    0x3c, 0x03, 0x57, 0x59, 0x13, 0x1d, 0x56, 0x5a, 0x23, 0x2d, 0x44, 0x4c, 0x55, 0x5b, 0x33, 0x3d, 0x68, 0x02, 0x67,
    0x69, 0x12, 0x1e, 0x66, 0x6a, 0x22, 0x2e, 0x54, 0x5c, 0x43, 0x4d, 0x65, 0x6b, 0x32, 0x3e, 0x78, 0x01, 0x77, 0x79,
    0x53, 0x5d, 0x11, 0x1f, 0x64, 0x6c, 0x42, 0x4e, 0x76, 0x7a, 0x21, 0x2f, 0x75, 0x7b, 0x31, 0x3f, 0x63, 0x6d, 0x52,
    0x5e, 0x00, 0x74, 0x7c, 0x41, 0x4f, 0x10, 0x20, 0x62, 0x6e, 0x30, 0x73, 0x7d, 0x51, 0x5f, 0x40, 0x72, 0x7e, 0x61,
    0x6f, 0x50, 0x71, 0x7f, 0x60, 0x70,
  ],
  ROOT = 8, // so many bits are looked up at once
  GROUPS = 8192, // sets of codes in one picture; real ones have some hundred
  BLACK = 0xff000000;
const bad = (why) => {
  throw new Error('webp: ' + why);
};

// ---------- bits, the lowest first ----------
class Bits {
  constructor(bytes) {
    this.b = bytes;
    this.at = 0;
    this.end = bytes.length * 8;
  }
  // the next bits without taking them, at least 25 of them; behind the end they are 0
  peek() {
    const b = this.b,
      i = this.at >> 3;
    return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> (this.at & 7);
  }
  read(n) {
    const v = this.peek() & ((1 << n) - 1);
    this.at += n;
    if (this.at > this.end) bad('it ends too early');
    return v;
  }
}

// ---------- codes of different length ----------
// lengths: of the code of each sign, 0 for a sign that does not occur
class Code {
  constructor(lengths) {
    const count = new Uint32Array(16),
      first = (this.first = new Uint32Array(17)),
      from = (this.from = new Uint32Array(17));
    let used = 0;
    for (const l of lengths) if (l) count[l]++;
    for (let l = 1, code = 0; l < 16; l++) {
      first[l] = code;
      from[l] = used;
      used += count[l];
      code = (code + count[l]) * 2;
      if (l === 15 && used > 1 && code !== 65536) bad('a code that is not whole');
    }
    if (!used) bad('a code without signs');
    this.count = count;
    const next = from.slice(),
      signs = (this.signs = new Uint16Array(used)),
      fast = (this.fast = new Uint16Array(1 << ROOT));
    this.one = -1;
    for (let s = 0; s < lengths.length; s++) if (lengths[s]) signs[next[lengths[s]]++] = s;
    if (used === 1) {
      this.one = signs[0]; // needs no bit at all
      return;
    }
    for (let l = 1; l <= ROOT; l++)
      for (let i = 0; i < count[l]; i++) {
        let code = first[l] + i,
          back = 0;
        for (let k = 0; k < l; k++, code >>= 1) back = (back << 1) | (code & 1);
        for (let k = back; k < 1 << ROOT; k += 1 << l) fast[k] = (signs[from[l] + i] << 4) | l;
      }
  }
  read(bits) {
    if (this.one >= 0) return this.one;
    const v = bits.peek(),
      f = this.fast[v & ((1 << ROOT) - 1)];
    if (f && f >> 4 < 4096) {
      bits.at += f & 15;
      return f >> 4;
    }
    for (let l = 1, code = 0; l < 16; l++) {
      code = (code << 1) | ((v >>> (l - 1)) & 1);
      const i = code - this.first[l];
      if (i >= 0 && i < this.count[l]) {
        bits.at += l;
        return this.signs[this.from[l] + i];
      }
    }
    return bad('a code that nobody has given');
  }
}
function code(bits, size) {
  const l = new Uint8Array(size);
  if (bits.read(1)) {
    const two = bits.read(1),
      a = bits.read(bits.read(1) ? 8 : 1),
      b = two ? bits.read(8) : a;
    if (a >= size || b >= size) bad('a sign that there is not');
    l[a] = l[b] = 1;
    return new Code(l);
  }
  const how = new Uint8Array(19),
    n = 4 + bits.read(4);
  for (let i = 0; i < n; i++) how[LENGTHS[i]] = bits.read(3);
  const C = new Code(how);
  let left = size,
    was = 8;
  if (bits.read(1)) left = 2 + bits.read(2 + 2 * bits.read(3));
  if (left > size) bad('too many signs');
  for (let i = 0; i < size && left; left--) {
    const c = C.read(bits);
    if (bits.at > bits.end) bad('it ends too early');
    if (c < 16) {
      l[i++] = c;
      if (c) was = c;
      continue;
    }
    const times = c === 16 ? 3 + bits.read(2) : c === 17 ? 3 + bits.read(3) : 11 + bits.read(7);
    if (i + times > size) bad('too many signs');
    l.fill(c === 16 ? was : 0, i, i + times);
    i += times;
  }
  return new Code(l);
}

// ---------- the dots ----------
const parts = (size, bits) => Math.ceil(size / (1 << bits));
// a length or a distance: small ones are the sign itself, big ones a sign and some bits more
function far(bits, s) {
  if (s < 4) return s + 1;
  const more = (s - 2) >> 1;
  return ((2 + (s & 1)) << more) + bits.read(more) + 1;
}
// one picture as numbers 0xAARRGGBB. whole: the picture itself, which may use several sets of codes; the small ones that help to read it have one
function dots(bits, w, h, whole) {
  const keep = bits.read(1) ? bits.read(4) : 0;
  if (keep > 11) bad('the memory for colours is too big');
  let split = 0,
    which = null,
    groups = 1;
  if (whole && bits.read(1)) {
    split = 2 + bits.read(3);
    which = dots(bits, parts(w, split), parts(h, split), false);
    for (let i = 0; i < which.length; i++) {
      which[i] = (which[i] >>> 8) & 0xffff;
      if (which[i] >= groups) groups = which[i] + 1;
    }
    if (groups > GROUPS) bad('too many sets of codes');
  }
  const G = [],
    wide = parts(w, split);
  for (let i = 0; i < groups; i++)
    G.push([256 + 24 + (keep ? 1 << keep : 0), 256, 256, 256, 40].map((n) => code(bits, n)));
  const out = new Uint32Array(w * h),
    seen = keep ? new Uint32Array(1 << keep) : null,
    note = (v) => {
      seen[Math.imul(0x1e35a7bd, v) >>> (32 - keep)] = v;
    };
  let g = G[0],
    x = 0,
    y = 0;
  const mask = split ? (1 << split) - 1 : -1;
  for (let i = 0; i < out.length;) {
    if (which && !(x & mask)) g = G[which[(y >> split) * wide + (x >> split)]];
    const s = g[0].read(bits);
    if (s < 256) {
      const r = g[1].read(bits),
        b = g[2].read(bits),
        a = g[3].read(bits),
        v = ((a << 24) | (r << 16) | (s << 8) | b) >>> 0;
      out[i++] = v;
      if (keep) note(v);
      if (++x === w) {
        x = 0;
        y++;
        if (bits.at > bits.end) bad('it ends too early');
      }
      continue;
    }
    if (s >= 280) {
      const v = seen[s - 280];
      out[i++] = v;
      note(v);
      if (++x === w) {
        x = 0;
        y++;
      }
      continue;
    }
    const n = far(bits, s - 256),
      d = far(bits, g[4].read(bits)),
      p = d > 120 ? 0 : NEAR[d - 1],
      back = d > 120 ? d - 120 : Math.max(1, (p >> 4) * w + 8 - (p & 15));
    if (back > i || i + n > out.length) bad('a copy from outside of the picture');
    for (let k = 0; k < n; k++, i++) {
      out[i] = out[i - back];
      if (keep) note(out[i]);
    }
    x += n;
    y += Math.floor(x / w);
    x %= w;
    if (which) g = G[which[Math.min(which.length - 1, (y >> split) * wide + (x >> split))]];
  }
  if (bits.at > bits.end) bad('it ends too early');
  return out;
}

// ---------- what was done to the picture before it was packed, undone ----------
const add = (a, b) =>
    (((((a & 0xff00ff00) >>> 0) + ((b & 0xff00ff00) >>> 0)) & 0xff00ff00) |
      (((a & 0x00ff00ff) + (b & 0x00ff00ff)) & 0x00ff00ff)) >>>
    0,
  half = (a, b) => ((((a ^ b) & 0xfefefefe) >>> 1) + (a & b)) >>> 0,
  clip = (v) => (v < 0 ? 0 : v > 255 ? 255 : v),
  each = (f) => ((f(24) << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0,
  of = (v, k) => (v >>> k) & 255;
function closer(l, t, tl) {
  let a = 0,
    b = 0;
  for (let k = 0; k < 32; k += 8) {
    a += Math.abs(of(t, k) - of(tl, k));
    b += Math.abs(of(l, k) - of(tl, k));
  }
  return a < b ? l : t;
}
// what a dot is likely to be, from the left, top left, top and top right ones
const GUESS = [
  () => BLACK,
  (l) => l,
  (l, tl, t) => t,
  (l, tl, t, tr) => tr,
  (l, tl) => tl,
  (l, tl, t, tr) => half(half(l, tr), t),
  (l, tl) => half(l, tl),
  (l, tl, t) => half(l, t),
  (l, tl, t) => half(tl, t),
  (l, tl, t, tr) => half(t, tr),
  (l, tl, t, tr) => half(half(l, tl), half(t, tr)),
  (l, tl, t) => closer(l, t, tl),
  (l, tl, t) => each((k) => clip(of(l, k) + of(t, k) - of(tl, k))),
  (l, tl, t) => {
    const m = half(l, t);
    return each((k) => clip(of(m, k) + (((of(m, k) - of(tl, k)) / 2) | 0)));
  },
  () => BLACK,
  () => BLACK,
];
function guessed(p, w, h, { bits, map }) {
  const wide = parts(w, bits);
  p[0] = add(p[0], BLACK);
  for (let x = 1; x < w; x++) p[x] = add(p[x], p[x - 1]);
  for (let y = 1; y < h; y++) {
    let i = y * w;
    p[i] = add(p[i], p[i - w]);
    for (let x = 1; x < w; x++) {
      const f = GUESS[(map[(y >> bits) * wide + (x >> bits)] >>> 8) & 15];
      i++;
      p[i] = add(p[i], f(p[i - 1], p[i - w - 1], p[i - w], p[i - w + 1]));
    }
  }
}
const part = (a, b) => (((a << 24) >> 24) * ((b << 24) >> 24)) >> 5;
function mixed(p, w, h, { bits, map }) {
  const wide = parts(w, bits);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const c = map[(y >> bits) * wide + (x >> bits)],
        v = p[i],
        r = ((v >>> 16) + part(c, v >>> 8)) & 255,
        b = (v + part(c >>> 8, v >>> 8) + part(c >>> 16, r)) & 255;
      p[i] = ((v & 0xff00ff00) | (r << 16) | b) >>> 0;
    }
}
function greener(p) {
  for (let i = 0; i < p.length; i++) {
    const v = p[i],
      g = (v >>> 8) & 255;
    p[i] = ((v & 0xff00ff00) | ((((v >>> 16) + g) & 255) << 16) | ((v + g) & 255)) >>> 0;
  }
}
// few colours: a dot is a number in a list, and several small numbers lie in one dot
function listed(p, w, h, { bits, map }) {
  const wide = parts(w, bits),
    size = 8 >> bits,
    many = (1 << bits) - 1,
    out = new Uint32Array(w * h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const v = (p[y * wide + (x >> bits)] >>> 8) & 255,
        n = bits ? (v >> ((x & many) * size)) & ((1 << size) - 1) : v;
      out[i] = n < map.length ? map[n] : 0;
    }
  return out;
}

// where the packed picture lies in the file: a file of boxes with a name of four letters each
function box(b) {
  const word = (i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]),
    size = (i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  if (b.length < 25 || word(0) !== 'RIFF' || word(8) !== 'WEBP') bad('this is no such file');
  for (let i = 12; i + 8 <= b.length;) {
    const n = size(i + 4);
    if (i + 8 + n > b.length) bad('it ends too early');
    if (word(i) === 'VP8L') return b.subarray(i + 8, i + 8 + n);
    if (word(i) === 'VP8 ') bad('it is not of the lossless kind');
    i += 8 + n + (n & 1);
  }
  return bad('there is no picture in it');
}
// bytes: the file, most: so many dots at most. Gives { w, h, data: red, green, blue, alpha of each dot }
function webp(bytes, most = 1 << 24) {
  const bits = new Bits(box(bytes));
  if (bits.read(8) !== 0x2f) bad('it is not of the lossless kind');
  const w = bits.read(14) + 1,
    h = bits.read(14) + 1;
  bits.read(1);
  if (bits.read(3)) bad('a newer version');
  if (w * h > most) bad('the picture is too big');
  const steps = [];
  let wide = w;
  for (const had = new Set(); bits.read(1);) {
    const kind = bits.read(2);
    if (had.has(kind)) bad('the same step twice');
    had.add(kind);
    if (kind === 2) steps.push([greener, wide]);
    else if (kind === 3) {
      const n = bits.read(8) + 1,
        map = dots(bits, n, 1, false);
      for (let i = 1; i < n; i++) map[i] = add(map[i], map[i - 1]);
      const o = { bits: n > 16 ? 0 : n > 4 ? 1 : n > 2 ? 2 : 3, map };
      steps.push([listed, wide, o]);
      wide = parts(wide, o.bits);
    } else {
      const b = 2 + bits.read(3);
      steps.push([kind ? mixed : guessed, wide, { bits: b, map: dots(bits, parts(wide, b), parts(h, b), false) }]);
    }
  }
  let p = dots(bits, wide, h, true);
  for (const [f, at, o] of steps.reverse()) p = f(p, at, h, o) || p;
  const data = new Uint8Array(w * h * 4);
  for (let i = 0, k = 0; i < p.length; i++, k += 4) {
    const v = p[i];
    data[k] = v >>> 16;
    data[k + 1] = v >>> 8;
    data[k + 2] = v;
    data[k + 3] = v >>> 24;
  }
  return { w, h, data };
}

export { webp };
