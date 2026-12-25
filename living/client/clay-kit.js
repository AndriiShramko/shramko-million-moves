// Modelling: small forms put together to one mesh, as one does with clay. A piece has a colour and a mark: [is it glossy, does it shine, does it take the
// colour of its copy (dye), is it a window pane].
import { lin, rnd } from './clay.js';
import { THREE as T } from './three.js';

const made = new Map(),
  keep = (k, f) => {
    let g = made.get(k);
    if (!g) made.set(k, (g = f()));
    return g;
  },
  E = new T.Euler(),
  Q = new T.Quaternion(),
  V = new T.Vector3(),
  W = new T.Vector3();
// a block with round edges. fine: how many steps round
function block(w, h, d, r, fine = 1) {
  const H = [w / 2, h / 2, d / 2],
    P = [],
    N = [],
    I = [];
  r = Math.min(r, ...H.map((v) => v * 0.98));
  const cut = (x) => (fine > 1 ? [-x, -x + r * 0.35, -x + r, x - r, x - r * 0.35, x] : [-x, -x + r, x - r, x]);
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
      const b = (a + 1) % 3,
        c = (a + 2) % 3,
        U = cut(H[b]),
        L = cut(H[c]),
        o = P.length / 3;
      for (const v of L)
        for (const u of U) {
          const p = [0, 0, 0];
          p[a] = s * H[a];
          p[b] = u;
          p[c] = v;
          const e = p.map((k, i) => Math.max(-H[i] + r, Math.min(H[i] - r, k))),
            n = p.map((k, i) => k - e[i]),
            l = Math.hypot(...n) || 1;
          for (let i = 0; i < 3; i++) {
            P.push(e[i] + (n[i] / l) * r);
            N.push(n[i] / l);
          }
        }
      for (let j = 0; j < L.length - 1; j++)
        for (let i = 0; i < U.length - 1; i++) {
          const k = o + j * U.length + i,
            f = k + U.length;
          if (s > 0) I.push(k, k + 1, f + 1, k, f + 1, f);
          else I.push(k, f + 1, k + 1, k, f, f + 1);
        }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
const seam = (g, w, h) => {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let y = 0; y <= h; y++)
    for (const m of ['X', 'Y', 'Z']) {
      const a = y * (w + 1),
        v = n['get' + m](a) + n['get' + m](a + w);
      n['set' + m](a, v);
      n['set' + m](a + w, v);
    }
  return g;
};
// a ball that somebody has pressed: p > 2 makes it squarer, t narrower at the top, f(x, y, z) moves its skin
const pressed = (p, t, w, h, f) => {
  const g = new T.SphereGeometry(1, w, h),
    at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i),
      y = at.getY(i),
      z = at.getZ(i);
    const r = Math.pow(Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p, -1 / p);
    x *= r;
    y *= r;
    z *= r;
    const k = 1 - t * y,
      s = f ? f(x, y, z) : 1;
    at.setXYZ(i, x * k * s, y * s, z * k * s);
  }
  return seam(g, w, h);
};
// all pieces as one. bends: does it lean with the town, behind: what lies wholly behind this z is in a wall, and is left out
function joined(L, bends, behind) {
  const p = [],
    n = [],
    c = [],
    k = [],
    ix = [],
    N = new T.Matrix3();
  for (const [g, m, col, mark] of L) {
    const from = p.length / 3,
      a = g.attributes;
    N.getNormalMatrix(m);
    for (let i = 0; i < a.position.count; i++) {
      V.fromBufferAttribute(a.position, i).applyMatrix4(m);
      W.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize();
      p.push(V.x, V.y, V.z);
      n.push(W.x, W.y, W.z);
      c.push(col.r, col.g, col.b);
      k.push(...mark);
    }
    const l = g.index ? g.index.array : Array.from({ length: a.position.count }, (_, i) => i);
    for (let i = 0; i < l.length; i += 3) {
      const t = [l[i] + from, l[i + 1] + from, l[i + 2] + from];
      if (t.some((k) => p[k * 3 + 2] > behind)) ix.push(...t);
    }
  }
  const g = new T.BufferGeometry(),
    set = (name, l, s) => g.setAttribute(name, new T.Float32BufferAttribute(l, s));
  set('position', p, 3);
  set('normal', n, 3);
  set('color', c, 3);
  set('mark', k, 4);
  set('bends', new Float32Array(p.length / 3).fill(bends), 1);
  g.setIndex(ix);
  return g;
}
function kit(fine = 1) {
  const L = [],
    round = (n) => Math.max(5, Math.round(n * fine));
  let base = new T.Matrix4();
  const K = {
    // o: rx ry rz turned, s size (one number or three), m the mark
    put(g, c, x = 0, y = 0, z = 0, o = {}) {
      const s = Array.isArray(o.s) ? o.s : [o.s || 1, o.s || 1, o.s || 1],
        m = new T.Matrix4()
          .compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), W.set(...s))
          .premultiply(base);
      L.push([g, m, lin(c), o.m || [0, 0, 0, 0]]);
      return K;
    },
    at(x, y, z, ry, s, f) {
      const old = base;
      base = old
        .clone()
        .multiply(new T.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), W.set(s, s, s)));
      f();
      base = old;
      return K;
    },
    box: (c, x, y, z, w, h, d, r = 0.1, o = {}) =>
      K.put(
        keep(['b', w, h, d, r, fine > 0.8].join(), () => block(w, h, d, r, fine > 0.8 ? 2 : 1)),
        c,
        x,
        y,
        z,
        o,
      ),
    ball(c, x, y, z, r, o = {}) {
      const n = round(o.n || 14),
        k = o.q || [1, 1, 1];
      return K.put(
        keep('s' + n, () => new T.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.7)))),
        c,
        x,
        y,
        z,
        { ...o, s: k.map((v) => v * r) },
      );
    },
    lump(c, x, y, z, r, o = {}) {
      const i = Math.floor(rnd() * 3),
        n = round(o.n || 18),
        a = o.a === undefined ? 0.06 : o.a;
      const g = keep(['l', i, n, a].join(), () =>
        pressed(
          2,
          0,
          n,
          Math.max(4, Math.round(n * 0.66)),
          (X, Y, Z) =>
            1 + a * (Math.sin(X * 3 + i) * Math.sin(Y * 2.6 + i * 2) + 0.6 * Math.sin(Z * 4.6 + i) * Math.sin(X * 4)),
        ),
      );
      return K.put(g, c, x, y, z, { ry: rnd() * 6, ...o, s: (o.q || [1, 1, 1]).map((v) => v * r) });
    },
    roll(c, a, b, r, o = {}) {
      const A = new T.Vector3(...a),
        d = new T.Vector3(...b).sub(A),
        l = d.length(),
        e = new T.Euler().setFromQuaternion(
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()),
          'YXZ',
        ),
        n = round(10),
        pr = [];
      for (let i = 0; i <= 2; i++) pr.push([Math.sin((i * Math.PI) / 4) * r, -Math.cos((i * Math.PI) / 4) * r]);
      for (let i = 0; i <= 2; i++) pr.push([Math.cos((i * Math.PI) / 4) * r, l + Math.sin((i * Math.PI) / 4) * r]);
      return K.put(
        keep(
          ['r', r.toFixed(3), l.toFixed(3), n].join(),
          () =>
            new T.LatheGeometry(
              pr.map((p) => new T.Vector2(Math.max(0.0001, p[0]), p[1])),
              n,
            ),
        ),
        c,
        ...a,
        { ...o, rx: e.x, ry: e.y, rz: e.z },
      );
    },
    tube: (c, pts, r, o = {}) =>
      K.put(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
          round(pts.length * 4),
          r,
          round(8),
        ),
        c,
        0,
        0,
        0,
        o,
      ),
    lathe: (c, pr, x, y, z, o = {}) =>
      K.put(
        keep(
          'L' + fine + JSON.stringify(pr),
          () =>
            new T.LatheGeometry(
              new T.SplineCurve(pr.map((p) => new T.Vector2(...p)))
                .getPoints(round(18))
                .map((p) => p.setX(Math.max(0.0001, p.x))),
              round(24),
            ),
        ),
        c,
        x,
        y,
        z,
        o,
      ),
    ring: (c, x, y, z, r, tube, o = {}) =>
      K.put(
        keep(['t', r, tube, fine].join(), () => new T.TorusGeometry(r, tube, round(8), round(26)).rotateX(Math.PI / 2)),
        c,
        x,
        y,
        z,
        o,
      ),
    // a thin plate: only what one sees of it from the front
    plate(c, x, y, z, w, h, d, o = {}) {
      return K.put(
        keep(['p', w, h, d].join(), () => {
          const g = new T.BoxGeometry(w, h, d);
          g.setIndex([...g.index.array].slice(0, 30)); // the last side is the back
          return g;
        }),
        c,
        x,
        y,
        z,
        o,
      );
    },
    done: (bends = 0, behind = -1e9) => joined(L, bends, behind),
  };
  return K;
}

export { block, kit, pressed };
