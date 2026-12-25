// Things out of boxes: a look from the server becomes meshes.
import { formed } from './forms.js';
import { dressed } from './style.js';
import { THREE as T } from './three.js';

const lit = new T.MeshLambertMaterial({ vertexColors: true }),
  glow = new T.MeshBasicMaterial({ vertexColors: true }),
  box = new T.BoxGeometry(1, 1, 1),
  C = new T.Color();
// a program may paint its thing another colour: one more pair of materials for a colour, not for a thing
const tints = new Map(),
  tinted = (c) => {
    if (!c) return [dressed(lit), dressed(glow)];
    let m = tints.get(c);
    if (!m) {
      if (tints.size > 90) return [dressed(lit), dressed(glow)];
      const k = new T.Color(c).convertSRGBToLinear();
      m = [
        new T.MeshLambertMaterial({ vertexColors: true, color: k }),
        new T.MeshBasicMaterial({ vertexColors: true, color: k }),
      ];
      tints.set(c, m);
    }
    return m.map(dressed);
  };
function merged(bs) {
  // many boxes, one mesh
  if (bs.some((b) => b[9] || b[10])) return formed(bs);
  const n = bs.length,
    p = new Float32Array(n * 72),
    nn = new Float32Array(n * 72),
    c = new Float32Array(n * 72),
    ix = new Uint16Array(n * 36),
    bp = box.attributes.position.array,
    bn = box.attributes.normal.array,
    bi = box.index.array;
  bs.forEach((b, i) => {
    C.set(b[6]).convertSRGBToLinear();
    for (let k = 0; k < 24; k++) {
      const o = i * 72 + k * 3;
      p[o] = b[0] + bp[k * 3] * b[3];
      p[o + 1] = b[1] + b[4] / 2 + bp[k * 3 + 1] * b[4];
      p[o + 2] = b[2] + bp[k * 3 + 2] * b[5];
      nn[o] = bn[k * 3];
      nn[o + 1] = bn[k * 3 + 1];
      nn[o + 2] = bn[k * 3 + 2];
      c[o] = C.r;
      c[o + 1] = C.g;
      c[o + 2] = C.b;
    }
    for (let k = 0; k < 36; k++) ix[i * 36 + k] = i * 24 + bi[k];
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('normal', new T.BufferAttribute(nn, 3));
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  g.setIndex(new T.BufferAttribute(ix, 1));
  return g;
}
const parts = new Map();
function shape(look) {
  // still boxes together, every moving box by itself
  const key = JSON.stringify(look);
  let q = parts.get(key);
  if (q) return q;
  const still = look.filter((b) => !b[7]),
    glows = look.filter((b) => b[7] === 'glow'),
    moves = look.filter((b) => b[7] && b[7] !== 'glow' && b[7] !== 'words');
  q = {
    words: look.filter((b) => b[8]),
    still: still.length ? merged(still) : null,
    glow: glows.length ? merged(glows) : null,
    moves: moves.map((b) => ({
      k: b[7],
      at: [b[0], b[1], b[2]],
      h: b[4],
      g: merged([
        [0, b[7] === 'step' ? -b[4] : b[7] === 'flap' ? 0 : -b[4] / 2, 0, b[3], b[4], b[5], b[6], '', '', b[9], b[10]],
      ]),
    })),
  };
  parts.set(key, q);
  return q;
}
// words on a box are written with the font of the browser, as large as fit: on its two wide sides, or on its top when it lies flat
const inks = new Map(),
  FONT = "800 100px system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
function inked(str, w, h, ink) {
  const key = str + '|' + ink + '|' + Math.round((w / h) * 16);
  let m = inks.get(key);
  if (m) return m;
  const cv = document.createElement('canvas'),
    H0 = 128,
    W0 = Math.max(48, Math.min(2048, Math.round((H0 * w) / h)));
  cv.width = W0;
  cv.height = H0;
  const c = cv.getContext('2d');
  c.font = FONT;
  const k = Math.min((H0 * 0.8) / 100, (W0 * 0.94) / (c.measureText(str).width || 1));
  c.setTransform(k, 0, 0, k, W0 / 2, H0 / 2);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = ink;
  c.fillText(str, 0, 5);
  const t = new T.CanvasTexture(cv);
  t.encoding = T.sRGBEncoding;
  t.anisotropy = 4;
  m = new T.MeshBasicMaterial({ map: t, alphaTest: 0.45, transparent: false });
  if (inks.size > 500) inks.clear();
  inks.set(key, m);
  return m;
}
function sign(b) {
  const x = b[0],
    y = b[1],
    z = b[2],
    w = b[3],
    h = b[4],
    d = b[5],
    bare = b[7] === 'words',
    out = [],
    e = 0.03;
  C.set(b[6]);
  const ink = bare ? b[6] : C.r * 0.3 + C.g * 0.59 + C.b * 0.11 > 0.55 ? '#1c1f26' : '#ffffff';
  const plane = (pw, ph, px, py, pz, rx, ry) => {
    const m = new T.Mesh(new T.PlaneGeometry(pw, ph), inked(String(b[8]), pw, ph, ink));
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, 0);
    out.push(m);
  };
  if (h < Math.min(w, d) * 0.5) plane(w, d, x, y + h + e, z, -Math.PI / 2, 0);
  else if (w >= d) {
    plane(w, h, x, y + h / 2, z + d / 2 + e, 0, 0);
    plane(w, h, x, y + h / 2, z - d / 2 - e, 0, Math.PI);
  } else {
    plane(d, h, x + w / 2 + e, y + h / 2, z, 0, Math.PI / 2);
    plane(d, h, x - w / 2 - e, y + h / 2, z, 0, -Math.PI / 2);
  }
  return out;
}
function body(look, tint) {
  const s = shape(look),
    g = new T.Group(),
    mv = [],
    [lit1, glow1] = tinted(tint);
  for (const b of s.words) for (const m of sign(b)) g.add(m);
  if (s.still) {
    const m = new T.Mesh(s.still, lit1);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  if (s.glow) g.add(new T.Mesh(s.glow, glow1));
  for (const q of s.moves) {
    const m = new T.Mesh(q.g, q.k === 'blink' ? glow1 : lit1);
    m.castShadow = q.k !== 'blink';
    m.position.set(q.at[0], q.at[1] + (q.k === 'step' ? q.h : q.k === 'flap' ? 0 : q.h / 2), q.at[2]);
    m.userData = { k: q.k, y: m.position.y, s: q.at[0] >= 0 ? 1 : -1, z: q.at[2] };
    g.add(m);
    mv.push(m);
  }
  g.userData.mv = mv;
  return g;
}
// one: makes a single figure, when it is not the usual one (models.js)
function many(look, n, ext, id, tint, one = body) {
  if (!(n > 1)) return one(look, tint);
  const g = new T.Group(),
    mv = [];
  for (let i = 0; i < n; i++) {
    const b = one(look, tint),
      a = i * 2.4 + id,
      r = i ? ext * (1.5 + Math.sqrt(i) * 1.1) : 0;
    b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    b.rotation.y = Math.sin(id + i * 5) * 0.5;
    b.userData.ph = i * 1.7;
    g.add(b);
    for (const m of b.userData.mv) {
      m.userData.ph = i * 1.7;
      mv.push(m);
    }
  }
  g.userData.mv = mv;
  g.userData.herd = g.children.slice();
  return g;
}
const empty = (g) => {
  while (g.children.length) {
    const c = g.children.pop();
    c.parent = null;
    if (c.dispose) c.dispose();
  }
};
// what stands still and never thinks is drawn as one mesh for all things of a kind on a level: a thousand houses cost the screen little.
// A still thing with moving parts (a mill, a beacon) stays a thing of its own, so that its parts turn
const formOf = (d) => d.form || (d.form = shape(d.look));

export { body, box, C, empty, formOf, lit, many, merged, parts, shape, tinted };
