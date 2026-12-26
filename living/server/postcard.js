// The picture that a shared link shows in a chat or a post: 1200 x 630, the place drawn by photo.js and the names of the thing and its world on it. Our own
// drawing, so nobody can put a foreign picture under the name of the game. What photo.js can not show (a scanned place, a world on another server) is said
// in words over a plain evening sky.
// The server has half a processor. So: one picture at a time, in small pieces between the steps of the world; each is kept as a file under the
// sign of what it shows; a new one of the same thing at most once a minute; so many for everybody in a minute, of which one player gets a part; and the folder has a ceiling, the oldest go first.
'use strict';
const fs = require('fs'),
  path = require('path');
const { shot, packed } = require('./photo.js');
const W = 1200,
  H = 630,
  BAND = 214, // so high is the dark part below, where the words stand
  MINUTE = 60000,
  EACH = 20, // new pictures in a minute, for everybody together
  WAIT = 12, // so many may stand in line
  OWN = 4, // the things of one player get at most this part of both, and only from the first half: the other half is for whoever had none in this minute
  FILES = 1500,
  BYTES = 150e6,
  SMALL = 0.66,
  INK = [35, 38, 46],
  PAPER = [255, 253, 247],
  WARM = [255, 210, 122];
const rest = () => new Promise(setImmediate);

// ---------- words ----------
// large letters (card-font.json, made once from a real font), read when the first card is drawn
let font = null;
const letters = () => (font = font || JSON.parse(fs.readFileSync(path.join(__dirname, 'card-font.json'), 'utf8')));
const letter = (ch) => letters().g[ch] || letters().g[ch.toUpperCase()] || null;
// how wide words come out when a letter is as large as it was made
const long = (text) => [...text].reduce((n, ch) => n + (letter(ch) || [letters().space])[0], 0);
// k: how large. The edge of a letter is laid through the middle between two points: round and calm
function write(px, text, x, y, k, c) {
  let at = x;
  for (const ch of text) {
    const g = letter(ch);
    if (g) glyph(px, g, at + g[1] * k, y + g[2] * k, k, c);
    at += (g ? g[0] : letters().space) * k;
  }
}
function glyph(px, [, , , w, h, rows], x, y, k, c) {
  const bits = Buffer.from(rows, 'base64'),
    row = Math.ceil(w / 8),
    on = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : (bits[j * row + (i >> 3)] >> (7 - (i & 7))) & 1),
    x0 = Math.max(0, Math.floor(x - 1)),
    y0 = Math.max(0, Math.floor(y - 1)),
    hard = Math.max(1, k * 1.2);
  for (let Y = y0; Y < Math.min(H, y + h * k + 1); Y++)
    for (let X = x0; X < Math.min(W, x + w * k + 1); X++) {
      const u = (X + 0.5 - x) / k - 0.5,
        v = (Y + 0.5 - y) / k - 0.5,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j,
        s = (on(i, j) * (1 - a) + on(i + 1, j) * a) * (1 - b) + (on(i, j + 1) * (1 - a) + on(i + 1, j + 1) * a) * b,
        t = Math.max(0, Math.min(1, (s - 0.5) * hard + 0.5));
      if (t) mix(px, (Y * W + X) * 3, c, t);
    }
}
function mix(px, i, c, t) {
  for (let n = 0; n < 3; n++) px[i + n] += (c[n] - px[i + n]) * t;
}
// as large as it fits, between two sizes; still too long: cut
function fitted(text, wide, most, least) {
  let t = text,
    k = Math.min(most, wide / Math.max(1, long(t)));
  if (k >= least) return [t, k];
  while (t && long(t + '…') * least > wide) t = [...t].slice(0, -1).join('');
  return [t.trimEnd() + '…', least];
}

// ---------- the picture ----------
// an evening sky over two hills
function evening() {
  const px = Buffer.alloc(W * H * 3),
    up = [94, 86, 134],
    low = [250, 176, 112];
  for (let y = 0; y < H; y++) {
    const t = Math.min(1, y / 400);
    for (let x = 0; x < W; x++) {
      const one = 380 + 60 * Math.sin(x / 210 + 0.6) + 16 * Math.sin(x / 67),
        two = 450 + 44 * Math.sin(x / 160 + 2.4),
        sun = Math.hypot(x - 860, y - 300) < 74,
        c = y > two ? [96, 74, 92] : y > one ? [150, 98, 100] : sun ? [255, 226, 160] : null,
        i = (y * W + x) * 3;
      for (let n = 0; n < 3; n++) px[i + n] = c ? c[n] : up[n] + (low[n] - up[n]) * t;
    }
  }
  return px;
}
// the part of the drawing that comes on the card. What is high needs room above it, so the middle of the place moves down a little
async function place(e) {
  const p = await shot(e.w, null, { x: e.x, z: e.z, r: e.r, soft: true, wide: W }),
    free = H - BAND * 0.6,
    down = Math.min(free * 0.72, free * 0.5 + (e.top * 0.3 * W) / (2 * e.r + 1)),
    top = Math.round(Math.max(0, Math.min(p.h - H, p.mid - down))),
    px = Buffer.alloc(W * H * 3, p.px.subarray(0, 3));
  p.px.copy(px, 0, top * p.w * 3, Math.min(p.h, top + H) * p.w * 3);
  return px;
}
// a question is longer than a name: on up to three lines, cut between two words, and only what still is too long loses its end
function lines(text, wide, k, most) {
  const l = [''];
  for (const w of text.split(' ')) {
    const t = l[l.length - 1];
    if (t && long(`${t} ${w}`) * k > wide && l.length < most) l.push(w);
    else l[l.length - 1] = t ? `${t} ${w}` : w;
  }
  return l.map((t) => fitted(t, wide, k, k)[0]);
}
// e: what links.js found, with its name and its line in the language of the link (doors/head.js, face)
async function draw(e) {
  const px = e.plain || e.calm ? evening() : await place(e),
    wide = W - 96,
    whole = long(e.name) * 0.95 <= wide,
    [one, k] = fitted(e.name, wide, 1.5, 0.95),
    size = e.work && !whole ? 1.05 : k,
    text = e.work && !whole ? lines(e.name, wide, size, 3) : [one],
    step = Math.round(56 * size),
    band = BAND + (text.length - 1) * step;
  await rest();
  for (let y = H - band; y < H; y++) {
    const t = Math.min(0.9, ((y - H + band) / BAND) * 1.9);
    for (let x = 0; x < W; x++) mix(px, (y * W + x) * 3, INK, t);
  }
  for (const [i, t] of text.entries()) {
    await rest();
    write(px, t, 48, Math.round(H - 86 - 44 * size) - (text.length - 1 - i) * step, size, PAPER);
  }
  await rest();
  const brand = 'Shramko Million Moves',
    side = Math.ceil(long(brand) * SMALL);
  write(px, brand, W - 48 - side, H - 74, SMALL, WARM);
  const [line, s] = fitted(e.line, W - 140 - side, SMALL, 0.56);
  write(px, line, 48, H - 74, s, PAPER);
  await rest();
  return packed(W, H, px, 6);
}

// ---------- the folder ----------
class Postcards {
  // o: dir where the files lie, room() so many bytes are free on the disk, least that must stay free, draw, now
  constructor(o) {
    Object.assign(
      this,
      { room: () => Infinity, least: 0, draw, now: Date.now, files: FILES, bytes: BYTES, each: EACH },
      o,
    );
    this.have = new Map(); // kind-id, and .ru for a picture in another language than English -> { sig, size, at }, the oldest first
    this.tried = new Map(); // kind-id -> when it was drawn the last time
    this.coming = new Map();
    this.makers = new Map(); // whose things were drawn in this minute -> how many
    this.line = Promise.resolve();
    this.size = 0;
    this.from = 0;
    this.made = 0;
    this.last = 0;
    this.read();
  }
  read() {
    fs.mkdirSync(this.dir, { recursive: true });
    const l = [];
    for (const f of fs.readdirSync(this.dir)) {
      const m = /^([a-z]+-[a-z0-9-]+(?:\.[a-z]{2})?)\.([0-9a-f]{12})\.png$/.exec(f),
        s = fs.statSync(path.join(this.dir, f));
      if (m) l.push([m[1], { sig: m[2], size: s.size, at: s.mtimeMs }]);
      else if (s.isFile()) fs.rmSync(path.join(this.dir, f)); // half a file of a server that was stopped
    }
    for (const [k, v] of l.sort((a, b) => a[1].at - b[1].at)) this.put(k, v);
  }
  file(k, v) {
    return path.join(this.dir, `${k}.${v.sig}.png`);
  }
  drop(k) {
    const v = this.have.get(k);
    if (!v) return;
    this.have.delete(k);
    this.size -= v.size;
    fs.rmSync(this.file(k, v), { force: true });
  }
  put(k, v) {
    this.drop(k);
    this.have.set(k, v);
    this.size += v.size;
    while (this.have.size > this.files || (this.size > this.bytes && this.have.size > 1))
      this.drop(this.have.keys().next().value);
  }
  // may a new one be drawn now
  may(k, by) {
    const now = this.now();
    if (now - this.from >= MINUTE) {
      this.from = now;
      this.made = 0;
      this.makers.clear();
      for (const [q, at] of this.tried) if (now - at >= MINUTE) this.tried.delete(q);
    }
    const had = this.makers.get(by) || 0,
      part = had ? 2 : 1;
    return (
      !this.tried.has(k) &&
      had < Math.max(1, this.each / OWN) &&
      this.made < this.each / part &&
      this.coming.size < WAIT / part &&
      this.room() > this.least
    );
  }
  // the file with the picture of this thing (links.js): the one of today; an older one while a new one may not be drawn yet; or nothing
  async get(e) {
    const k = `${e.kind}-${e.id}${!e.lang || e.lang === 'en' ? '' : '.' + e.lang}`,
      v = this.have.get(k);
    if (v && v.sig === e.sig) return this.file(k, v);
    if (!this.coming.has(k)) {
      const by = e.by || e.kind;
      if (!this.may(k, by)) return v ? this.file(k, v) : '';
      this.made++;
      this.makers.set(by, (this.makers.get(by) || 0) + 1);
      this.tried.set(k, this.now());
      const p = this.line.then(() => this.make(k, e)).finally(() => this.coming.delete(k));
      this.coming.set(k, p);
      this.line = p;
    }
    await this.coming.get(k);
    const n = this.have.get(k);
    return n ? this.file(k, n) : '';
  }
  async make(k, e) {
    const t = performance.now(),
      f = path.join(this.dir, k + '.new');
    try {
      const b = await this.draw(e);
      await fs.promises.writeFile(f, b);
      const v = { sig: e.sig, size: b.length, at: this.now() };
      await fs.promises.rename(f, this.file(k, v));
      this.put(k, v);
      this.last = Math.round(performance.now() - t);
    } catch (err) {
      console.log('postcard', k, err.message);
    }
  }
}
module.exports = { Postcards, draw, W, H };
