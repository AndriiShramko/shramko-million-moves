// Eyes for a chat. A chat can not open the page, so it asks for a picture of a part of the world and looks at it:
// every box of every thing, the floors, the walls and the water, drawn in a slanted view like the page shows them.
// No library: boxes turned by quarter turns become plain rectangles on the screen, a depth buffer decides what is in front.
'use strict';
const zlib = require('zlib'),
  fs = require('fs'),
  path = require('path');
const { L, bare, clamp, num, lev, text: clean } = require('./laws.js'),
  { SOIL } = require('./open.js'),
  Splat = require('./splat.js'),
  Plan = require('./plan.js'),
  Course = require('../client/course.js'),
  W1 = require('../client/ribbon.js'),
  Grounds = require('../client/grounds.js');
// everything that a player wrote or named stands in quotes here, with its own quote marks escaped: a caption is read by an AI, and what a thing says must never sound like the game
const q = (s) => JSON.stringify(clean(s, 160));
// so many boxes a picture has at most; what comes then is not even looked at
const full = (boxes) => boxes.length >= 40000;
const LH = 12,
  MAXW = 960,
  MAXH = 1100,
  KZ = 0.62,
  KY = 0.78;
// the colour of a cell of ground inside a world: its law says it, otherwise it is grass, or the calm ground of an inner world
const grass = (W, r, x, z) => (r && r.feel.ground) || (W.id && SOIL) || ((x + z) & 1 ? '#9ccc7a' : '#96c674');
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc = (b) => {
  let c = ~0;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};
const rows = (w, h, rgb) => {
  const row = w * 3 + 1,
    raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * row + 1, y * w * 3, (y + 1) * w * 3);
  return raw;
};
function png(w, h, rgb, packed) {
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 'ascii');
    data.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', packed || zlib.deflateSync(rows(w, h, rgb), { level: 1 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
// the same, packed away from the main thread
const packed = (w, h, rgb, level) =>
  new Promise((ok, no) => zlib.deflate(rows(w, h, rgb), { level }, (e, b) => (e ? no(e) : ok(png(w, h, rgb, b)))));
const rgb = (c) => {
  const n = parseInt(String(c || '#888888').slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const turn = (k, x, z) => (k === 1 ? [z, -x] : k === 2 ? [-x, -z] : k === 3 ? [-z, x] : [x, z]);
// letters as small bitmaps (font.json, made once from a real font): each is [width, 16 rows of bits]
const FONT = (() => {
  try {
    const f = JSON.parse(fs.readFileSync(path.join(__dirname, 'font.json'), 'utf8')),
      g = new Map();
    for (const k of Object.keys(f.g)) {
      const q = f.g[k],
        r = [];
      for (let y = 0; y < f.h; y++) r.push(parseInt(q[1].slice(y * 4, y * 4 + 4), 36));
      g.set(k, [q[0] + 1, r]);
    }
    return { h: f.h, space: f.space, g };
  } catch (e) {
    return null;
  }
})();
const VIEW = bare({ south: 0, west: 1, north: 2, east: 3, top: 0 }),
  WALLS = bare({
    wood: '#a9773f',
    stone: '#9aa0a6',
    iron: '#5d6470',
    light: '#f4f4f4',
    hedge: '#3f8a3a',
    bridge: '#b08a57',
  });

// the ground under a square: where it begins, how thick, its colour. Of a real place only its heights are known here: grey is what nobody can walk on
function land(W, tint, x, z) {
  const up = Splat.rise(W, x, z),
    shut = Splat.shut(W, x, z);
  return up || shut ? [up - 1, 1, shut ? '#8d8a86' : tint] : [-0.3, 0.3, tint];
}
// W: the world, base: the first cell of a level, o: { x, z, r, level: 'sky' | 'under' | number, view }; soft: in small pieces, a promise; wide: so many pixels wide
// and not packed, for a card (postcard.js): { px, w, h, mid: the line of the middle }
function shot(W, base, o) {
  const view = VIEW[o.view] === undefined ? 'south' : o.view,
    kv = VIEW[view],
    top = view === 'top',
    kz = top ? 1 : KZ,
    ky = top ? 0 : KY;
  const R = Math.round(clamp(num(o.r, 16), 3, 30)),
    cx = Math.floor(o.x) + 0.5,
    cz = Math.floor(o.z) + 0.5,
    half = R + 0.5;
  const one =
      o.level !== undefined &&
      o.level !== null &&
      o.level !== '' &&
      o.level !== 'sky' &&
      o.level !== 'under' &&
      o.level !== 'all',
    lo = one ? lev(o.level, 0) : o.level === 'under' ? -L.LEVELS : 0,
    hi = one ? lo : o.level === 'under' ? -1 : L.LEVELS;
  const said = [],
    tags = [],
    boxes = [],
    add = (x, y, z, w, h, d, c, k, t) => {
      if (!full(boxes)) boxes.push([x, y, z, w, h, d, c, k || 0, t || '']);
    };
  const inside = (x, z, e) => Math.abs(x - cx) <= half + e && Math.abs(z - cz) <= half + e;
  // the ground: grass inside worlds, a road between them
  if (lo <= 0 && hi >= 0)
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const x = Math.floor(cx) + dx,
          z = Math.floor(cz) + dz;
        if (x < 0 || z < 0 || x >= L.W || z >= L.H) continue;
        const own = W.ownerAt(x + 0.5, z + 0.5),
          r = own && W.rule(own),
          [px, pz] = turn(kv, dx, dz);
        const [y, h, tint] = land(W, own ? grass(W, r, x, z) : '#d9c59a', x + 0.5, z + 0.5);
        add(px, y, pz, 1, h, 1, tint);
      }
  const town = lo <= 0 && hi >= 0 ? Plan.draw(W, { cx, cz, half, turn, kv, full: () => full(boxes) }, add) : '';
  let used = new Set([0]);
  // only the plots that the picture touches are looked at
  const plots = W.seen({ x: cx, z: cz, r: half });
  for (const g of plots)
    for (const b of W.stack(g.px, g.pz)) {
      const lv = b.lv,
        fl = b.floor,
        md = b.made;
      if (lv < lo || lv > hi) continue;
      for (let k = 0; k < 1024; k++) {
        const x = g.px * 32 + (k & 31),
          z = g.pz * 32 + (k >> 5),
          f = fl && fl.get(k),
          q = md && md.get(k);
        if ((!f && !q) || !inside(x + 0.5, z + 0.5, 0)) continue;
        const [px, pz] = turn(kv, x + 0.5 - cx, z + 0.5 - cz);
        used.add(lv);
        if (f) add(px, lv * LH - 0.25, pz, 1, 0.25, 1, f[0] || '#9c8f78');
        if (!q || (W.broken.size && W.broken.has(b.cell(k)))) continue;
        if (b.moat && b.moat[k]) add(px, lv * LH - 0.2, pz, 1, 0.22, 1, '#4aa3df');
        else if (q.k === 'bridge') add(px, lv * LH, pz, 1, 0.2, 1, WALLS.bridge);
        else if ((b.wall && b.wall[k] > 0) || q.k === 'light')
          add(px, lv * LH, pz, 1, q.h || 2, 1, q.c || WALLS[q.k] || WALLS.wood);
      }
    }
  const thing = (u, look, x, z, lv, size, tint, a, upY) => {
    const t = tint ? rgb(tint) : null,
      ku = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4,
      [px, pz] = turn(kv, x - cx, z - cz),
      k = (ku + kv) & 3,
      y0 = lv * LH + Splat.rise(W, x, z, lv) + upY;
    // a rolled or leaning thing: every box is cut into small cubes and each cube is turned (the renderer knows only upright boxes)
    if (u.roll || u.lean) {
      const ro = ((u.roll || 0) * Math.PI) / 180,
        le = ((u.lean || 0) * Math.PI) / 180,
        cr = Math.cos(ro),
        sr = Math.sin(ro),
        cl = Math.cos(le),
        sl = Math.sin(le);
      for (const b of full(boxes) ? [] : look) {
        let c = rgb(b[6]);
        if (t) c = [(c[0] * t[0]) / 255, (c[1] * t[1]) / 255, (c[2] * t[2]) / 255];
        let e = Math.max(Math.min(b[3], b[4], b[5]), Math.max(b[3], b[4], b[5]) / 14, 0.15),
          nx = Math.ceil(b[3] / e),
          ny = Math.ceil(b[4] / e),
          nz = Math.ceil(b[5] / e);
        while (nx * ny * nz > 120) {
          e *= 1.3;
          nx = Math.ceil(b[3] / e);
          ny = Math.ceil(b[4] / e);
          nz = Math.ceil(b[5] / e);
        }
        const g = Math.max(b[3] / nx, b[4] / ny, b[5] / nz) * 1.08;
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++)
            for (let m = 0; m < nz; m++) {
              const X = b[0] - b[3] / 2 + ((i + 0.5) * b[3]) / nx,
                Y = b[1] + ((j + 0.5) * b[4]) / ny,
                Z = b[2] - b[5] / 2 + ((m + 0.5) * b[5]) / nz,
                x1 = X * cr + Y * sr,
                y1 = -X * sr + Y * cr,
                y2 = y1 * cl - Z * sl,
                z2 = y1 * sl + Z * cl,
                [lx, lz] = turn(k, x1, z2);
              add(
                px + lx * size,
                y0 + (y2 - g / 2) * size,
                pz + lz * size,
                g * size,
                g * size,
                g * size,
                c,
                b[7] === 'glow' || b[7] === 'blink' ? 1 : 0,
              );
            }
      }
      return;
    }
    for (const b of full(boxes) ? [] : look) {
      const [lx, lz] = turn(k, b[0], b[2]),
        w = k & 1 ? b[5] : b[3],
        d = k & 1 ? b[3] : b[5];
      let c = rgb(b[6]);
      if (t) c = [(c[0] * t[0]) / 255, (c[1] * t[1]) / 255, (c[2] * t[2]) / 255];
      add(
        px + lx * size,
        y0 + b[1] * size,
        pz + lz * size,
        w * size,
        b[4] * size,
        d * size,
        c,
        b[7] === 'glow' || b[7] === 'blink' ? 1 : b[7] === 'words' ? 2 : 0,
        b[8],
      );
    }
  };
  const host = W.ownerAt(cx, cz) || '',
    others = new Map();
  for (const g of W.seen({ x: cx, z: cz, r: half + 64 }))
    for (const u of g.units) {
      const mt = u.ride ? W.units.get(u.ride) || null : null,
        olv = mt ? mt.lv : u.lv;
      if (u.out || u.by || olv < lo || olv > hi) continue;
      const T = u.T,
        e = Math.min(T.ext, 13) * (u.size || 1) + (T.crowd > 1 ? T.ext * 6 : 0);
      if (!inside(u.x, u.z, e)) continue;
      used.add(olv);
      if (host && u.p !== host && W.ownerAt(u.x, u.z) === host) {
        const pl = W.players.get(u.p),
          k =
            (pl && W.body(pl) === u ? 'the person' : JSON.stringify(T.name || T.kind || 'thing')) +
            ' of ' +
            (pl ? q(pl.name) : 'the valley');
        others.set(k, (others.get(k) || 0) + 1);
      }
      const mk = mt ? (mt.size || 1) * (mt.fit || 1) : 1,
        seat = mt ? mt.T.seat || [0, mt.T.look.reduce((s, b) => Math.max(s, b[1] + b[4]), 0.5), 0] : [0, 0, 0],
        mw = mt ? (mt.face !== undefined ? mt.face : mt.T.solid ? 0 : mt.a) : 0,
        sit = mt
          ? (mt.T.up || 0) + (mt.hi || 0) - (u.hi || 0) + (mt.T.flies && mt.lv >= 0 ? 2.6 : 0) + seat[1] * mk
          : 0,
        ox = mt ? mt.x + (seat[0] * Math.cos(mw) + seat[2] * Math.sin(mw)) * mk : u.x,
        oz = mt ? mt.z + (-seat[0] * Math.sin(mw) + seat[2] * Math.cos(mw)) * mk : u.z;
      const look = u.pose && T.poses && T.poses[u.pose] ? T.poses[u.pose] : T.look,
        n = T.crowd > 1 ? T.crowd : 1,
        law = T.speed > 0 ? W.rule(W.ownerAt(u.x, u.z) || '') : null,
        size = (u.size || 1) * (u.fit || 1) * (law && law.feel.size ? law.feel.size : 1);
      for (const b of look)
        if (b[8] && said.length < 16)
          said.push(
            `${q(b[8])} on ${q(T.name)} #${u.id} at ${Math.round(u.x)},${Math.round(u.z)}${u.lv ? ' level ' + u.lv : ''}`,
          );
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + u.id,
          r = i ? T.ext * (1.5 + Math.sqrt(i) * 1.1) : 0;
        thing(
          u,
          look,
          ox + Math.cos(a) * r,
          oz + Math.sin(a) * r,
          olv,
          size,
          u.tint,
          u.face !== undefined ? u.face : T.solid ? 0 : u.a + (i ? Math.sin(u.id + i * 5) * 0.5 : 0),
          (T.up || 0) + (u.hi || 0) + (T.flies && u.lv >= 0 ? 2.6 : 0) + sit,
        );
      }
      // the label over a thing: a small white plate that always looks at the camera
      if (u.label && tags.length < 24) {
        tags.push(`${q(u.label)} over ${q(T.name)} #${u.id}`);
        let top = 1;
        for (const b of look) top = Math.max(top, b[1] + b[4]);
        const [qx, qz] = turn(kv, u.x - cx, u.z - cz);
        add(
          qx,
          u.lv * LH +
            (Splat.rise(W, u.x, u.z, u.lv) + top * size) +
            (T.up || 0) +
            (u.hi || 0) +
            (T.flies && u.lv >= 0 ? 2.6 : 0) +
            0.35,
          qz,
          Math.max(1, [...u.label].length * 0.42 + 0.4),
          0.95,
          0.06,
          rgb('#ffffff'),
          0,
          u.label,
        );
      }
    }
  // the animals, cars and things in the sky that belong to nobody (beings.js)
  const wild = new Map();
  if (W.beings && lo <= 0 && hi >= 0)
    for (const e of W.beings.near(cx, cz, half * 1.42 + 2)) {
      if (!inside(e.s.x, e.s.z, 1) || wild.size > 40) continue;
      const K = W.beings.kinds[e.c.kind],
        n = K.way === 'flock' ? K.many || 5 : 1,
        tilt = e.s.roll ? { roll: (e.s.roll * 180) / Math.PI } : {};
      for (let i = 0; i < n; i++)
        thing(
          tilt,
          W.beings.ways.look(e.c),
          e.s.x + (i ? Math.cos(i * 2.4) * (0.6 + i * 0.28) : 0),
          e.s.z + (i ? Math.sin(i * 2.4) * (0.6 + i * 0.28) : 0),
          0,
          K.size || 1,
          '',
          e.s.a + i * 0.7 * (e.s.air ? 0 : 1),
          e.s.y,
        );
      wild.set(K.words.en.name, (wild.get(K.words.en.name) || 0) + 1);
    }
  // the roads of races: cut into small pieces, a channel for boats is blue, a way through the air is a chain of rings
  const roads = [];
  for (const g of plots)
    for (const m of W.moves.values()) {
      const d = m.race;
      if (
        !d ||
        d.draft ||
        roads.some((e) => e.m === m) ||
        !d.road.some((p) => p[0] >> 5 === g.px && p[2] >> 5 === g.pz)
      )
        continue;
      roads.push({
        m,
        t: `${q(d.name)} (${d.ride}), its start at ${Math.round(d.road[0][0])},${Math.round(d.road[0][2])}`,
      });
      if (roads.length > 6) break;
      const K = Course.build(d),
        Rd = K.main,
        f = K.frame,
        e = {},
        sky = d.V.way === 'space',
        c1 = d.V.way === 'water' ? '#2ba9d9' : (Grounds.ground(d.ground).tone || ['#50545e'])[0],
        rim = d.color || (d.V.way === 'water' ? '#d9c48a' : '#f4f1ea');
      const put = (s, lat, up, w, c) => {
        Rd.at(s, lat, e);
        const y = (e.y + up) * f.s,
          lv = Math.floor((y + 0.02) / LH),
          X = f.x + e.x * f.s,
          Z = f.z + e.z * f.s;
        if (lv < lo || lv > hi || !inside(X, Z, 0)) return;
        const [px, pz] = turn(kv, X - cx, Z - cz);
        add(px, y - 0.12, pz, w, sky ? w : 0.14, w, c);
      };
      const st = (sky ? 5 : 0.55) / f.s;
      for (let s = 0; s < Rd.len; s += st) {
        Rd.at(s, 0, e);
        const w = e.hw;
        if (sky) {
          for (let a = 0; a < 12; a++)
            put(s, Math.cos((a / 6) * Math.PI) * w, Math.sin((a / 6) * Math.PI) * w, 0.35, d.color || '#6fe3ff');
          continue;
        }
        if (e.fl & W1.GAP) continue;
        const n = Math.max(2, Math.ceil((w * 2 * f.s) / 0.55));
        for (let i = 0; i <= n; i++)
          put(s, ((i / n) * 2 - 1) * w, i === 0 || i === n ? 0.5 : 0, 0.62, i === 0 || i === n ? rim : c1);
      }
    }
  const ways = roads.length ? ` Roads of races in this picture: ${roads.map((e) => e.t).join('; ')}.` : '';
  const talk = [];
  for (let i = W.said.length - 1; i >= 0 && talk.length < 8; i--) {
    const s = W.said[i];
    if (W.t - s.t > 30) break;
    if (inside(s.x, s.z, 0)) talk.push(`${q(s.who)} of ${q(s.by)}: ${q(s.text)}`);
  }
  for (const g of plots)
    for (const id of [g.owner, ...g.hoard]) {
      const p = W.players.get(id),
        T = !W.id && p && p.treasure;
      if (!T || (T.state !== 'safe' && T.state !== 'ground') || !T.look) continue;
      const lv = T.lv || 0;
      if (lv < lo || lv > hi || !inside(T.x, T.z, 1)) continue;
      thing({ id: 0 }, T.look, T.x, T.z, lv, 1, '', 0, 0);
    }
  // the stairs: a pale square in the middle of every world, on every level where something is. In an inner world only where there is more than the ground
  for (let j = Math.max(0, (cz - half - 32) >> 5); j <= (cz + half) >> 5; j++)
    for (let i = Math.max(0, (cx - half - 32) >> 5); i <= (cx + half) >> 5; i++)
      for (const lv of W.id && used.size < 2 ? [] : used) {
        const q = { x: i * 32 + 16, z: j * 32 + 16 };
        if (lv < lo || lv > hi || !inside(q.x + 0.5, q.z + 0.5, 2)) continue;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const [px, pz] = turn(kv, q.x + dx + 0.5 - cx, q.z + dz + 0.5 - cz);
            add(px, lv * LH - 0.1, pz, 1, 0.14, 1, '#efe9d6');
          }
      }
  // only what lies inside the picture decides its height
  const deep = lo <= 0 && hi >= 0 && W.scan ? boxes.reduce((n, b) => Math.min(n, b[1] + b[4]), 0) : 0,
    yLo = (one ? lo : o.level === 'under' ? Math.min(...used, -1) : 0) * LH - 0.5 + (o.level === 'under' ? 0 : deep);
  let yHi = yLo + 4;
  for (const b of boxes) if (Math.abs(b[0]) <= half + 2 && Math.abs(b[2]) <= half + 2) yHi = Math.max(yHi, b[1] + b[4]);
  yHi = Math.min(yHi + 0.5, yLo + 125);
  const span = 2 * half,
    s = o.wide ? o.wide / span : clamp(Math.min(MAXW / span, MAXH / (span * kz + (yHi - yLo) * ky)), 2, 30),
    Ww = Math.max(8, Math.round(span * s)),
    Hh = Math.max(8, Math.round((span * kz + (yHi - yLo) * ky) * s)),
    oy = (yHi - yLo) * ky * s;
  const hr = W.rule(host),
    dusk = !!hr && hr.feel.time === 'night',
    bg =
      (one && lo < 0) || o.level === 'under'
        ? [58, 46, 37]
        : ((b0, l) => (l ? b0.map((v, i) => Math.round(v + (l[i] - v) * 0.55)) : b0))(
            dusk ? [24, 29, 62] : [196, 226, 243],
            hr && hr.feel.light ? rgb(hr.feel.light) : null,
          ),
    px = Buffer.alloc(Ww * Hh * 3, Buffer.from(bg)),
    zb = new Float32Array(Ww * Hh).fill(-1e9);
  const sy = (z, y) => oy + (z + half) * s * kz - (y - yLo) * s * ky;
  // one picture may cost the server only so much: a world of a hundred thousand huge boxes is drawn as far as the budget goes
  let ink = 12e6;
  const fill = (x0, x1, ya, yb, da, db, c, k) => {
    let r0 = Math.round(ya),
      r1 = Math.round(yb);
    if (r1 <= r0) r1 = r0 + 1;
    if (x1 <= x0) x1 = x0 + 1;
    const a = Math.max(0, x0),
      b = Math.min(Ww, x1),
      R0 = c[0] * k,
      G0 = c[1] * k,
      B0 = c[2] * k;
    if (b <= a || ink <= 0) return;
    ink -= (b - a) * Math.max(0, Math.min(Hh, r1) - Math.max(0, r0));
    for (let y = Math.max(0, r0); y < Math.min(Hh, r1); y++) {
      const dep = da + (db - da) * ((y - r0) / (r1 - r0));
      let i = y * Ww + a;
      for (let x = a; x < b; x++, i++)
        if (dep + 0.002 >= zb[i]) {
          zb[i] = dep;
          px[i * 3] = R0;
          px[i * 3 + 1] = G0;
          px[i * 3 + 2] = B0;
        }
    }
  };
  // words on one face of a box, the way the page writes them: as high as the face lets, never wider than it
  const write = (str, X0, X1, Y0, Y1, da, db, c) => {
    if (!FONT || Y1 - Y0 < 5 || X1 - X0 < 8) return false;
    const gl = [...str].map((ch) => FONT.g.get(ch) || FONT.g.get(ch.toUpperCase()) || null);
    let tw = 0;
    for (const g of gl) tw += g ? g[0] : FONT.space;
    if (!tw) return false;
    const k = Math.min(((Y1 - Y0) * 0.86) / 11, ((X1 - X0) * 0.94) / tw);
    if (k < 0.55) return false;
    const ox = (X0 + X1) / 2 - (tw * k) / 2,
      oy = (Y0 + Y1) / 2 - 7.5 * k;
    for (let y = Math.max(0, Math.floor(oy)); y < Math.min(Hh, Math.ceil(oy + FONT.h * k)); y++) {
      const fy = Math.floor((y + 0.5 - oy) / k);
      if (fy < 0 || fy >= FONT.h) continue;
      const dep = da + (db - da) * clamp((y - Y0) / (Y1 - Y0), 0, 1) + 0.03;
      let gx = 0;
      for (const g of gl) {
        if (g && g[1][fy]) {
          const bits = g[1][fy],
            a = Math.max(0, Math.floor(ox + gx * k)),
            e = Math.min(Ww, Math.ceil(ox + (gx + g[0]) * k));
          for (let x = a; x < e; x++) {
            const fx = Math.floor((x + 0.5 - ox) / k - gx);
            if (fx >= 0 && fx < g[0] && (bits >> fx) & 1) {
              const i = y * Ww + x;
              if (dep + 0.002 >= zb[i]) {
                zb[i] = dep;
                px[i * 3] = c[0];
                px[i * 3 + 1] = c[1];
                px[i * 3 + 2] = c[2];
              }
            }
          }
        }
        gx += g ? g[0] : FONT.space;
      }
    }
    return true;
  };
  const draw = (from, most) => {
    const stop = ink - most;
    let i = from;
    for (; i < boxes.length && ink > 0 && ink > stop; i++) {
      const b = boxes[i];
      const c = typeof b[6] === 'string' ? rgb(b[6]) : b[6],
        x0 = Math.round((b[0] - b[3] / 2 + half) * s),
        x1 = Math.round((b[0] + b[3] / 2 + half) * s),
        z0 = b[2] - b[5] / 2,
        z1 = b[2] + b[5] / 2,
        Y = b[1] + b[4];
      if (b[7] !== 2) {
        fill(x0, x1, sy(z0, Y), sy(z1, Y), Y * kz + z0 * ky, Y * kz + z1 * ky, c, 1);
        if (ky > 0) fill(x0, x1, sy(z1, Y), sy(z1, b[1]), Y * kz + z1 * ky, b[1] * kz + z1 * ky, c, b[7] ? 1 : 0.74);
      }
      if (b[8]) {
        const flat = b[4] < Math.min(b[3], b[5]) * 0.5,
          pen = b[7] === 2 ? c : c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140 ? [28, 31, 38] : [255, 255, 255];
        let done = false;
        if (flat) done = write(b[8], x0, x1, sy(z0, Y), sy(z1, Y), Y * kz + z0 * ky, Y * kz + z1 * ky, pen);
        else if (ky > 0 && b[3] >= b[5])
          done = write(b[8], x0, x1, sy(z1, Y), sy(z1, b[1]), Y * kz + z1 * ky, b[1] * kz + z1 * ky, pen);
        if (!done && b[7] === 2 && ky > 0)
          fill(x0, x1, sy(z1, Y), sy(z1, b[1]), Y * kz + z1 * ky, b[1] * kz + z1 * ky, c, 1);
      }
    }
    return i;
  };
  const edge = turn((4 - kv) & 3, -half, -half),
    side = top ? 'straight from above' : 'from the ' + view;
  const text = () =>
    `Picture ${Ww}x${Hh}: ${2 * R + 1} by ${2 * R + 1} cells around ${Math.floor(cx)},${Math.floor(cz)}, ${one ? 'only level ' + lo : o.level === 'under' ? 'the underground' : 'the ground and the sky'}, seen ${side}; one step is ${+s.toFixed(1)} pixels${kv ? '' : `, the left edge is x=${Math.round(cx + edge[0])}, the far edge is z=${Math.round(cz + edge[1])}`}. ${W.id ? (used.size > 1 ? 'The cream squares are the stairs between the levels, every 32 steps. ' : '') : 'The cream square in the middle of a level is the stairs; the chest beside it is the treasure of the owner of that world (every player has one, at home nobody can take it). '}${said.length ? 'Words on boxes (written in the picture too where they are big enough to read): ' + said.join('; ') + '.' : 'No box in this picture carries words.'}${town}${ways}${tags.length ? ' Labels over things (drawn as small white plates): ' + tags.join('; ') + '.' : ''}${talk.length ? ' Said here in the last half a minute (a picture has no sound): ' + talk.join('; ') + '.' : ''}${
      others.size
        ? ' In this world there are things of other players too (free things and people cross every border): ' +
          [...others]
            .slice(0, 6)
            .map(([k, n]) => k + (n > 1 ? ' x' + n : ''))
            .join('; ') +
          '.'
        : ''
    }${wild.size ? ' Animals and cars that belong to nobody, passing by: ' + [...wild].map(([k, n]) => k + (n > 1 ? ' x' + n : '')).join(', ') + '.' : ''}${dusk ? ' It is always night in this world.' : ''}${hr && hr.feel.light ? ' The light of this world is tinted ' + hr.feel.light + ': its sky has that tint here and on the page.' : ''}${hr && hr.feel.weather ? ' Weather of this world: ' + hr.feel.weather + ' (a picture leaves the weather out, the page shows it).' : ''}${ink <= 0 || full(boxes) ? ' The picture is not whole: there is too much to draw at once, ask for one level or a smaller r.' : ''}`;
  if (!o.soft) {
    draw(0, Infinity);
    return { png: png(Ww, Hh, px), text: text(), w: Ww, h: Hh };
  }
  // on the live server a picture is drawn in small pieces between the steps of the world, and packed away from the main thread
  return (async () => {
    for (let i = 0; i < boxes.length && ink > 0;) {
      i = draw(i, 5e5);
      await new Promise(setImmediate);
    }
    if (o.wide) return { px, w: Ww, h: Hh, mid: sy(0, 0) };
    return { png: await packed(Ww, Hh, px, 1), text: text(), w: Ww, h: Hh };
  })();
}
// how wide words come out in this font, where a letter is 11 high
const inkWide = (s) =>
  FONT
    ? [...String(s || '')].reduce((n, ch) => {
        const g = FONT.g.get(ch) || FONT.g.get(ch.toUpperCase());
        return n + (g ? g[0] : FONT.space);
      }, 0)
    : 0;
module.exports = { shot, png, packed, inkWide };
