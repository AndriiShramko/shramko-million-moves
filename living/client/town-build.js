// From the plan of a town (server/town.js) to its houses, roads and ground. All of it is computed on the page of whoever looks, once.
import { lin, rnd, shops, soil, wall } from './skins.js';
import { THREE as T } from './three.js';

const FLOOR = 3.6, // metres from floor to floor, and from window to window
  WINDOW = 3.3,
  STREET = 4.6; // how high the shops are
const pairs = (l) => Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]]),
  area = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2,
  facing = (p, up) => (area(p) > 0 === up ? p : p.slice().reverse()),
  inside = (p, x, z) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i],
        b = p[j];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
// the same outline, d metres farther out
const wider = (p, d) =>
  p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length],
      c = p[(i + 1) % p.length],
      out = (q, r) => {
        const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
        return [(r[1] - q[1]) / l, (q[0] - r[0]) / l];
      },
      m = out(a, b),
      n = out(b, c),
      k = Math.max(0.45, 1 + m[0] * n[0] + m[1] * n[1]);
    return [b[0] + ((m[0] + n[0]) / k) * d, b[1] + ((m[1] + n[1]) / k) * d];
  });

// many flat pieces that become one mesh
class Heap {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  // a piece of wall from a to b, between two heights; u0 to v1: which part of the skin
  wall(a, b, y0, y1, u0, u1, v0, v1, c) {
    const k = this.p.length / 3,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (a[1] - b[1]) / l,
      nz = (b[0] - a[0]) / l,
      low = y0 < 1 ? 0.62 : 1; // dark where it meets the ground
    this.p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
    for (let q = 0; q < 4; q++) {
      const d = q < 2 ? low : 1;
      this.n.push(nx, 0, nz);
      this.c.push(c.r * d, c.g * d, c.b * d);
    }
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a flat outline at one height, with yards cut out
  flat(p, holes, y, c, size, up = 1) {
    const v = (l) => l.map((q) => new T.Vector2(q[0], q[1])),
      all = [p, ...holes].flat(),
      k = this.p.length / 3;
    for (const q of all) {
      this.p.push(q[0], y, q[1]);
      this.n.push(0, up, 0);
      this.u.push(q[0] / size, q[1] / size);
      this.c.push(c.r, c.g, c.b);
    }
    for (const t of T.ShapeUtils.triangulateShape(v(p), holes.map(v))) {
      const [A, B, C] = t.map((i) => all[i]),
        w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      this.i.push(k + t[0], k + t[w < 0 === up > 0 ? 1 : 2], k + t[w < 0 === up > 0 ? 2 : 1]);
    }
  }
  // a band along a line, w wide. dash: painted in pieces of that length
  band(p, w, y, c, off = 0, dash = 0) {
    let run = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        piece = (s, t) => {
          const k = this.p.length / 3;
          for (const [d, o] of [
            [s, off - w / 2],
            [t, off - w / 2],
            [t, off + w / 2],
            [s, off + w / 2],
          ]) {
            const x = a[0] + dx * d - dz * o,
              z = a[1] + dz * d + dx * o;
            this.p.push(x, y, z);
            this.n.push(0, 1, 0);
            this.u.push(x / 9, z / 9);
            this.c.push(c.r, c.g, c.b);
          }
          this.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
        },
        more = Math.min(w * 0.3, 2.5); // so that no gap stays in a bend
      if (!dash) piece(-more, l + more);
      else
        for (let s = (dash * 2 - (run % (dash * 2))) % (dash * 2); s < l; s += dash * 2)
          piece(s, Math.min(l, s + dash));
      run += l;
    }
  }
  mesh(m, casts = true) {
    const g = new T.BufferGeometry(),
      set = (k, l, n) => g.setAttribute(k, new T.Float32BufferAttribute(l, n));
    set('position', this.p, 3);
    set('normal', this.n, 3);
    set('uv', this.u, 2);
    set('color', this.c, 3);
    g.setIndex(this.i);
    const o = new T.Mesh(g, m);
    o.castShadow = casts;
    o.receiveShadow = true;
    o.userData.air = true; // it is large and stays: nobody has to ask in every picture whether it is too small to see (looks.js)
    return o;
  }
}

// the ledge under the roof, the band over the shops, what stands on a roof
function trims(H, o) {
  const { p, holes, h, street, kind, c } = o,
    big = Math.abs(area(p)) > 60 && !holes.length,
    pale = c.clone().multiply(lin(kind === 'glass' ? '#6b747b' : '#d9cfba')),
    band = (d, y0, y1) => {
      const q = wider(p, d);
      q.forEach((a, i) => {
        const b = q[(i + 1) % q.length];
        H.trim.wall(b, a, y0, y1, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) / 4, 0, (y1 - y0) / 4, pale);
      });
      H.trim.flat(q, [], y1, pale, 4);
      H.trim.flat(q, [], y0, pale, 4, -1);
    };
  if (big && kind !== 'glass') {
    band(0.75, h - 0.5, h);
    band(0.4, h - 1, h - 0.5);
  }
  if (big && street) band(0.28, street - 0.25, street + 0.1);
  const roof = new T.Color()
    .setHSL(rnd() < 0.3 ? 0.03 : 0.1, 0.06 + rnd() * 0.22, 0.72 + rnd() * 0.2)
    .convertSRGBToLinear()
    .multiplyScalar(2.6);
  H.roof.flat(p, holes, h + (big && kind !== 'glass' ? 0.03 : 0), roof, 5);
  const hut = roof.clone().multiplyScalar(0.16);
  const n = Math.min(9, Math.abs(area(p)) / 160),
    mx = p.reduce((s, q) => s + q[0], 0) / p.length,
    mz = p.reduce((s, q) => s + q[1], 0) / p.length;
  for (let k = 0; k < n && n > 1.5; k++) {
    const x = mx + (rnd() - 0.5) * 30,
      z = mz + (rnd() - 0.5) * 30,
      w = 0.6 + rnd() * 2,
      d = 0.6 + rnd() * 2,
      top = h + 1 + rnd() * 2.2,
      q = [
        [x - w, z - d],
        [x + w, z - d],
        [x + w, z + d],
        [x - w, z + d],
      ];
    if (!q.every((e) => inside(p, ...e)) || holes.some((e) => q.some((f) => inside(e, ...f)))) continue;
    q.forEach((a, i) => H.trim.wall(q[(i + 1) % 4], a, h, top, 0, 0.5, 0, 0.5, hut));
    H.trim.flat(q, [], top, hut, 4);
  }
}
function house(H, [h, what, tint, outer, ...yards]) {
  const [kind, street] = what.split(' '),
    p = facing(pairs(outer), true),
    holes = yards.map((y) => facing(pairs(y), false)),
    c = new T.Color().setHSL(0.09 + rnd() * 0.03, 0.12 + rnd() * 0.12, 0.78 + rnd() * 0.16).convertSRGBToLinear(),
    g0 = street && h > 7 ? STREET : 0,
    floors = Math.max(1, Math.round((h - g0) / FLOOR));
  if (kind === 'glass') c.setRGB(1, 1, 1);
  if (tint) c.lerp(lin(tint), 0.35);
  for (const r of [p, ...holes])
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) return;
      // whole windows only; on a piece that is too narrow for one stands bare wall
      const n = Math.round(l / WINDOW),
        o = Math.floor(rnd() * 4) / 4;
      if (g0) H.low.wall(b, a, 0, g0, n ? o : 0, n ? o + n / 8 : 0.004, 0, 1, c);
      H[kind].wall(b, a, g0, h, o, n ? o + n / 4 : o + 0.02, 0, floors / 3, c);
    });
  trims(H, { p, holes, h, street: g0, kind, c });
}
const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
function roads(H, list) {
  const one = new T.Color(1, 1, 1),
    paint = lin('#dcdcd6');
  list.forEach(([w, kind, ...l], i) => {
    const p = pairs(l),
      y = 0.09 + (i % 7) * 0.004 + (kind === 'avenue' ? 0.03 : 0);
    H[kind === 'square' ? 'pave' : 'road'].band(p, w, y, one);
    if (kind !== 'avenue') return;
    const lanes = Math.max(2, Math.round(w / 3.4));
    for (let k = 1; k < lanes; k++) H.line.band(p, 0.16, y + 0.02, paint, -w / 2 + (k * w) / lanes, 3);
    for (const o of [-w / 2 + 0.25, w / 2 - 0.25]) H.line.band(p, 0.14, y + 0.02, paint, o);
  });
}
const breath = () => new Promise((r) => setTimeout(r, 0)); // the picture goes on between two pieces of work

// d: the plan. words: what stands over the shops. Gives a group that stands with its middle at the middle of the plan
async function raise(d, words) {
  const g = new T.Group(),
    kinds = [...new Set(d.houses.map((h) => h[1].split(' ')[0]))],
    H = Object.fromEntries(
      [...kinds, 'low', 'roof', 'trim', 'road', 'pave', 'line', 'park'].map((k) => [k, new Heap()]),
    ),
    std = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
  let n = 0;
  for (const h of d.houses) {
    house(H, h);
    if (++n % 60 === 0) await breath();
  }
  roads(H, d.roads);
  for (const e of d.green) H.park.flat(pairs(e), [], 0.08, new T.Color(1, 1, 1), 7);
  for (const k of kinds) {
    g.add(H[k].mesh(wall(k)));
    await breath();
  }
  g.add(H.low.mesh(shops(words)));
  await breath();
  const tar = soil('asphalt'),
    stone = soil('paving');
  await breath();
  g.add(H.roof.mesh(std({ ...tar, roughness: 0.95 })), H.trim.mesh(std({ roughness: 0.85 })));
  g.add(
    H.park.mesh(std({ ...soil('grass'), roughness: 1, ...over(1) }), false),
    H.pave.mesh(std({ ...stone, roughness: 0.8, ...over(2) }), false),
    H.road.mesh(std({ ...tar, roughness: 0.88, ...over(2) }), false),
    H.line.mesh(std({ roughness: 0.7, ...over(4) }), false),
  );
  return g;
}

// the paved ground under all towns of a place, far beyond their last house
function ground() {
  const far = 5000,
    g = new T.PlaneGeometry(far, far),
    m = new T.Mesh(g, new T.MeshStandardMaterial({ ...soil('paving'), roughness: 0.9, color: lin('#d5d3d0') })),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1000, uv.getY(i) * 1000);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.receiveShadow = true;
  m.userData.air = true;
  return m;
}

export { ground, inside, pairs, raise };
