// The land of the Crater Ring: the crater with its layers of earth and its water, the mouths of the tunnel, and the meadow around.
import { at } from './arena-road.js';
import { clamp, group, HALF, K, R } from './arena-state.js';
import { BED, CX, CZ, LAKE, ROOF } from './karting.js';
import * as KART from './karting.js';
import { col, quad } from './mesh.js';
import { CUT, TUNNEL } from './ribbon.js';
import * as W from './ribbon.js';
import { THREE as T } from './three.js';

// the crater is drawn in M rings of N pieces, each ring DR wide
const LAYER = ['#c9924f', '#bd7a42', '#a8603c', '#8f4c44', '#734254', '#5a3a60', '#46336a'],
  N = 120,
  DR = 0.75,
  M = Math.ceil(44 / DR);
let water = null;
const spot = (j, i, Y) => {
  const a = ((i % N) / N) * Math.PI * 2,
    r = Math.min(44, j * DR);
  return [CX + BED.x + r * Math.cos(a), Y, CZ + BED.z + r * Math.sin(a)];
};

// the crater, in steps, with the colours of deep earth; where the road goes into the rock its wall stays open
function crater(earth) {
  const y = [],
    F = {},
    paint = (Y, steep, i) =>
      col(
        Y > -0.05 ? '#86ad5c' : LAYER[clamp(Math.floor(-Y / 4), 0, 6)],
        (steep ? 0.74 : 1) * (0.93 + W.hash(i, Math.round(Y * 3)) * 0.14),
      ),
    low = (r, a) => {
      const v = KART.bowl(BED.x + r * Math.cos(a), BED.z + r * Math.sin(a));
      return v === null ? 0 : v;
    };
  for (let j = 0; j <= M; j++) {
    y.push([]);
    for (let i = 0; i <= N; i++) y[j].push(j === M ? 0 : low(j * DR, ((i % N) / N) * Math.PI * 2));
  }
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const q = [y[j][i], y[j][i + 1], y[j + 1][i + 1], y[j + 1][i]],
        hi = Math.max(...q),
        lo = Math.min(...q),
        mid = spot(j + 0.5, i + 0.5, 0);
      if (hi <= LAKE + 0.01) continue;
      if (hi - lo > 1) {
        R.find(mid[0], -23.5, mid[2], K.dark[0], K.dark[1], F);
        if (F.i >= 0 && F.fl & TUNNEL && Math.abs(F.lat) < F.hw + 0.9 && lo < F.y + ROOF && hi > F.y) {
          const cap = F.y + ROOF - 0.3;
          if (hi <= cap) continue;
          for (let v = 0; v < 4; v++) q[v] = Math.max(q[v], cap);
        }
      }
      quad(
        earth,
        spot(j, i, q[0]),
        spot(j, i + 1, q[1]),
        spot(j + 1, i + 1, q[2]),
        spot(j + 1, i, q[3]),
        paint((hi + lo) / 2, hi - lo > 1, i),
      );
    }
}
// the mouths of the tunnel: a ring of stone where one drives in, a flat stone over the place where the light begins again
function mouths(earth) {
  const i0 = [...R.fl.keys()].find((i) => R.fl[i] & TUNNEL),
    i1 = [...R.fl.keys()].reverse().find((i) => R.fl[i] & TUNNEL);
  for (const [i, back] of [
    [i0, -1],
    [i1, 1],
  ]) {
    const s = i * R.step,
      hw = R.hw[i],
      n = 9,
      p = (q, r, z) => {
        const t = (q / n) * Math.PI,
          e = {};
        R.at(s + z * back, -Math.cos(t) * (hw + 0.35 + r), e);
        return [e.x, e.y + Math.pow(Math.sin(t), 0.62) * (ROOF + r * 0.8), e.z];
      };
    for (let q = 0; q < n; q++) {
      const c = col(q % 2 ? '#ffd23f' : '#f4f1ea');
      quad(earth, p(q, -0.1, 0.8), p(q + 1, -0.1, 0.8), p(q + 1, 1.1, 0.8), p(q, 1.1, 0.8), c);
      quad(
        earth,
        p(q, 1.1, 0.8),
        p(q + 1, 1.1, 0.8),
        p(q + 1, 1.1, -0.6),
        p(q, 1.1, -0.6),
        c.map((v) => v * 0.8),
      );
    }
    if (back > 0) {
      const o = {},
        a = at(R, s + 0.4, -hw - 0.6, ROOF - 0.4, o),
        b = at(R, s + 0.4, hw + 0.6, ROOF - 0.4, {});
      quad(earth, a, b, [b[0], 0.02, b[2]], [a[0], 0.02, a[2]], col('#a9683c'));
    }
  }
}
// grass, the sand of the streets at the border, and the grey yard beside the start
function meadow() {
  const N = 512,
    cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d'),
    d = c.createImageData(N, N),
    H = W.hash;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x >> 1,
        v = y >> 1,
        h = H(u, v),
        h2 = H(u >> 3, (v >> 3) | 512),
        X = x / 4 - 64,
        Z = y / 4 - 64,
        edge = Math.max(Math.abs(X), Math.abs(Z)) > 62,
        yard = X > -50 && X < -37 && Z > -24 && Z < 24,
        i = (y * N + x) * 4,
        k = edge
          ? [205 - h * 14, 184 - h * 12, 142 - h * 12]
          : yard
            ? [168 + h * 10, 170 + h * 10, 174 + h * 10]
            : [124 + h * 12 + h2 * 12, 165 + h * 10 + h2 * 9, 88 + h * 12];
      d.data[i] = k[0];
      d.data[i + 1] = k[1];
      d.data[i + 2] = k[2];
      d.data[i + 3] = 255;
    }
  c.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(cv);
  t.encoding = T.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

// the meadow around, with a hole for the crater and one for the way up. One picture for all of it
function field() {
  const shape = new T.Shape(
      [
        [-HALF, -HALF],
        [HALF, -HALF],
        [HALF, HALF],
        [-HALF, HALF],
      ].map((e) => new T.Vector2(e[0], -e[1])),
    ),
    hole = (l) => shape.holes.push(new T.Path(l.map((e) => new T.Vector2(e[0], -e[1]))));
  hole(
    Array.from({ length: N }, (_, i) => {
      const p = spot(M, i, 0);
      return [p[0] - CX, p[2] - CZ];
    }),
  );
  const cut = [...R.fl.keys()].filter((i) => R.fl[i] & CUT),
    side = (i, q) => {
      const e = {};
      R.at(i * R.step, (R.hw[i] + 0.3) * q, e);
      return [e.x - CX, e.z - CZ];
    };
  cut.push(cut[cut.length - 1] + 1);
  hole([...cut.map((i) => side(i, -1)), ...cut.reverse().map((i) => side(i, 1))]);
  const g = new T.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(CX, 0, CZ);
  {
    const p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, (p.getX(i) - CX + HALF) / (2 * HALF), 1 - (p.getZ(i) - CZ + HALF) / (2 * HALF));
  }
  const land = new T.Mesh(g, new T.MeshLambertMaterial({ map: meadow() }));
  land.receiveShadow = true;
  land.position.y = -0.06;
  group.add(land); // a little lower than the asphalt, so that they never flicker through each other
}
function pond() {
  water = new T.Mesh(
    new T.CircleGeometry(19, 40),
    new T.MeshBasicMaterial({ color: new T.Color('#25c4c9').convertSRGBToLinear() }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(CX + BED.x, LAKE + 0.35, CZ + BED.z);
  group.add(water);
}

export { crater, field, mouths, pond, water };
