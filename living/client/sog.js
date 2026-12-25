// Reads splats from the SOG files of a scanned place: a list (meta.json) and some pictures without loss whose colours are numbers (webp.js). The format is
// that of PlayCanvas (https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/sog/), its first and its second version.
// The files come from strangers: every number of the list is looked at before it is used, and whatever does not fit is an Error, never a wrong picture.
// How a splat changes with the side one looks from (shN) is left out: it is half of the download and hardly seen on streets and walls.
import { webp } from './webp.js';

const WORDS = 8, // numbers of 32 bits for each splat, as the graphics card reads them (scan-draw.js)
  MOST = 3000000, // splats in one file
  SH0 = 0.28209479177387814,
  bad = (why) => {
    throw new Error('sog: ' + why);
  },
  number = (v, most) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most,
  numbers = (l, n, most) => Array.isArray(l) && l.length === n && l.every((v) => number(v, most)),
  // a file beside the list, never an address
  FILE = /^[\w-]{1,60}\.webp$/;

// the list, looked over: { n, old, means, scales, quats, sh0 } with the names of the pictures
function list(m) {
  if (!m || typeof m !== 'object') bad('no list');
  const { means, scales, quats, sh0 } = m,
    old = !(m.version >= 2),
    n = old ? means && Array.isArray(means.shape) && means.shape[0] : m.count;
  if (m.version > 2) bad('a newer version');
  if (!Number.isInteger(n) || n < 1 || n > MOST) bad('how many there are');
  for (const [k, e, files] of [
    ['means', means, 2],
    ['scales', scales, 1],
    ['quats', quats, 1],
    ['sh0', sh0, 1],
  ])
    if (!e || !Array.isArray(e.files) || e.files.length !== files || !e.files.every((f) => FILE.test(f))) bad(k);
  if (!numbers(means.mins, 3, 40) || !numbers(means.maxs, 3, 40)) bad('where they are');
  if (old) {
    if (!numbers(scales.mins, 3, 40) || !numbers(scales.maxs, 3, 40)) bad('how big they are');
    if (!numbers(sh0.mins, 4, 1e4) || !numbers(sh0.maxs, 4, 1e4)) bad('their colours');
  } else if (!numbers(scales.codebook, 256, 40) || !numbers(sh0.codebook, 256, 1e4)) bad('a book of numbers');
  if (quats.encoding && quats.encoding !== 'quaternion_packed') bad('how they are turned');
  return { n, old, means, scales, sh0, files: [...means.files, scales.files[0], quats.files[0], sh0.files[0]] };
}

// a number as the half as long kind of the graphics card
const F = new Float32Array(1),
  I = new Uint32Array(F.buffer);
function half(v) {
  F[0] = v;
  const i = I[0],
    s = (i >>> 16) & 0x8000,
    e = ((i >>> 23) & 255) - 112;
  if (e >= 31) return s | 0x7bff; // as big as it gets
  if (e <= 0) return e < -10 ? s : s | (((i & 0x7fffff) | 0x800000) >> (14 - e));
  return s | (e << 10) | ((i >>> 13) & 0x3ff);
}

// L: what list() gave, pictures: the bytes of its files, in the same order. Gives { n, data }: WORDS numbers for each splat: its place (3 numbers with a
// point), its colour (red, green, blue, how thick), how big it is (3 halves), and how it is turned (as in the file, the graphics card works that out)
function sog(L, pictures) {
  const { n, old, means, scales, sh0 } = L,
    side = pictures.map((b) => webp(b, MOST * 2)),
    [low, high, big, turn, tone] = side.map((p) => p.data);
  if (side.some((p) => p.w * p.h < n)) bad('a picture that is too small');
  const data = new Uint32Array(n * WORDS),
    place = new Float32Array(data.buffer),
    span = means.maxs.map((v, i) => (v - means.mins[i]) / 65535),
    book = (o, i, f) =>
      Array.from({ length: 256 }, (_, v) => f(old ? o.mins[i] + ((o.maxs[i] - o.mins[i]) * v) / 255 : o.codebook[v])),
    size = [0, 1, 2].map((i) => book(scales, i, (v) => half(Math.exp(v)))),
    byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255))),
    dye = [0, 1, 2].map((i) => book(sh0, i, (v) => byte(0.5 + v * SH0))),
    thick = old ? book(sh0, 3, (v) => byte(1 / (1 + Math.exp(-v)))) : null;
  for (let i = 0, k = 0, o = 0; i < n; i++, k += 4, o += WORDS) {
    for (let a = 0; a < 3; a++) {
      const v = means.mins[a] + span[a] * (low[k + a] | (high[k + a] << 8));
      place[o + a] = Math.sign(v) * (Math.exp(Math.min(Math.abs(v), 14)) - 1);
    }
    const a = thick ? thick[tone[k + 3]] : tone[k + 3];
    data[o + 3] = dye[0][tone[k]] | (dye[1][tone[k + 1]] << 8) | (dye[2][tone[k + 2]] << 16) | (a << 24);
    data[o + 4] = size[0][big[k]] | (size[1][big[k + 1]] << 16);
    data[o + 5] = size[2][big[k + 2]];
    // the fourth byte says which of the four parts was left out because it is the biggest; anything else is no turn at all
    const q = turn[k + 3] < 252 ? 0xfc808080 : turn[k] | (turn[k + 1] << 8) | (turn[k + 2] << 16) | (turn[k + 3] << 24);
    data[o + 6] = q >>> 0;
  }
  return { n, data };
}

// ---------- the numbers of one splat again, for whoever measures (voxels.js) and for the checks ----------
const whole = (h) => {
  const e = (h >> 10) & 31,
    m = h & 1023;
  return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024));
};
// its three sides as arrows [x, y, z], each as long as the splat is big that way
function sides(data, o) {
  const s = [whole(data[o + 4] & 0xffff), whole(data[o + 4] >>> 16), whole(data[o + 5] & 0xffff)],
    t = data[o + 6],
    [a, b, c] = [0, 8, 16].map((k) => (((t >>> k) & 255) / 255 - 0.5) * Math.SQRT2),
    d = Math.sqrt(Math.max(0, 1 - a * a - b * b - c * c)),
    [x, y, z, w] = [
      [a, b, c, d],
      [d, b, c, a],
      [b, d, c, a],
      [b, c, d, a],
    ][(t >>> 24) & 3];
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)].map((v) => v * s[0]),
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)].map((v) => v * s[1]),
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)].map((v) => v * s[2]),
  ];
}

// the same splat, k times as big
function grow(data, o, k) {
  const f = (h) => half(whole(h) * k);
  data[o + 4] = (f(data[o + 4] & 0xffff) | (f(data[o + 4] >>> 16) << 16)) >>> 0;
  data[o + 5] = f(data[o + 5] & 0xffff);
}

export { WORDS, list, sog, half, sides, grow };
