// The ground of a plot and what stands on it for good: grass, roads, floors, walls, water, stairs, trees, the well.
import * as KART from './karting.js';
import { scene } from './scene.js';
import { body, box, C, empty, lit, merged } from './shapes.js';
import { CH, here, LH, P, target, TAU } from './state.js';
import { THREE as T } from './three.js';

// the land has no edge: the page holds only the plots around the place it looks at. A plot is 32 by 32 cells, empty or with a world; its number is row * 1024 + column
const PX = 10;
const far = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.MeshLambertMaterial({ color: 0x7fa35a }));
far.rotation.x = -Math.PI / 2;
scene.add(far);
// under the ground there is rock all around: only what was dug is seen
const rock = new T.Mesh(
  new T.PlaneGeometry(900, 900),
  new T.MeshLambertMaterial({ color: new T.Color(0x3a2e25).convertSRGBToLinear() }),
);
rock.rotation.x = -Math.PI / 2;
rock.receiveShadow = true;
rock.visible = false;
scene.add(rock);
const hash = (x, z) => {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// grass and roads: four pictures are enough for all empty plots, the fifth is the wild land outside
const sheet = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32 * PX;
    return cv;
  },
  matOf = (cv) => {
    const t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return new T.MeshLambertMaterial({ map: t });
  },
  tile = new T.PlaneGeometry(32, 32),
  sand = (h) => 'rgb(' + [205 - h * 14, 184 - h * 12, 142 - h * 12].map(Math.round) + ')';
const TURF = [0, 1, 2, 3, 4].map((n) => {
  const cv = sheet(),
    c = cv.getContext('2d');
  for (let z = 0; z < 32; z++)
    for (let x = 0; x < 32; x++) {
      const X = x + n * 32,
        h = hash(X, z),
        road = n < 4 && (x < 2 || x > 29 || z < 2 || z > 29);
      c.fillStyle = road
        ? sand(h)
        : 'rgb(' +
          [126 + h * 14 + hash(X >> 2, z >> 2) * 10, 166 + h * 12 + hash(X >> 2, z >> 2) * 8, 88 + h * 12].map(
            Math.round,
          ) +
          ')';
      c.fillRect(x * PX, z * PX, PX, PX);
      if (!road && h > 0.93) {
        c.fillStyle = h > 0.975 ? '#f3e7a0' : '#8fbf58';
        c.fillRect(x * PX + 4, z * PX + 3, 3, 3);
      }
    }
  return { cv, mat: matOf(cv) };
});
// a list of cells is told as places inside the plot: a start and a length, again and again
const each = (runs, f) => {
    for (let i = 0; i < runs.length; i += 2) for (let k = runs[i], e = k + runs[i + 1]; k < e; k++) f(k & 31, k >> 5);
  },
  many1 = (runs) => {
    let n = 0;
    for (let i = 1; i < runs.length; i += 2) n += runs[i];
    return n;
  };
// the ground of one plot: its own picture only where somebody lives or the square around the well lies
function paint(ch) {
  const d = ch.d,
    turf = TURF[ch.wild ? 4 : Math.floor(hash(ch.i, ch.j) * 4)],
    p = d && P.get(d.p),
    w = d && d.world,
    square = Math.abs(ch.x - 96) < 32 && Math.abs(ch.z - 96) < 32,
    key = d ? JSON.stringify([d.cv, d.p, d.by, p && p.color, w && [w.feel.ground, w.zones]]) : '';
  if (ch.painted === key) return;
  ch.painted = key;
  if (!square && !(d && (d.p || d.floor.some((f) => !f[0])))) {
    ch.ground.material = turf.mat;
    return;
  }
  if (!ch.own) {
    ch.own = sheet();
    ch.mat = matOf(ch.own);
  }
  ch.ground.material = ch.mat;
  const g2 = ch.own.getContext('2d');
  g2.setTransform(1, 0, 0, 1, 0, 0);
  g2.drawImage(turf.cv, 0, 0);
  // between two plots of one player there is no road: the grass goes on
  if (d && d.by) {
    const g = (x, z, w, h) => g2.drawImage(turf.cv, 40, 40, w * PX, h * PX, x * PX, z * PX, w * PX, h * PX),
      on = (b) => d.by & b;
    if (on(8)) g(0, 2, 2, 29);
    if (on(16)) g(31, 2, 1, 29);
    if (on(2)) g(2, 0, 29, 2);
    if (on(64)) g(2, 31, 29, 1);
    if (on(1) && on(2) && on(8)) g(0, 0, 2, 2);
    if (on(4) && on(2) && on(16)) g(31, 0, 1, 2);
    if (on(32) && on(64) && on(8)) g(0, 31, 2, 1);
    if (on(128) && on(64) && on(16)) g(31, 31, 1, 1);
  }
  g2.setTransform(1, 0, 0, 1, -ch.ox * PX, -ch.oz * PX);
  if (square)
    for (let z = ch.oz; z < ch.oz + 32; z++)
      for (let x = ch.ox; x < ch.ox + 32; x++)
        if (Math.hypot(x - 95.5, z - 95.5) < 9) {
          g2.fillStyle = sand(hash(x, z));
          g2.fillRect(x * PX, z * PX, PX, PX);
        }
  if (w && w.feel.ground) {
    const on = (v, a, b) => (v < -14 ? !!(d.by & a) : v > 14 ? !!(d.by & b) : true);
    for (let z = -16; z <= 15; z++)
      for (let x = -16; x <= 15; x++) {
        if (!on(x, 8, 16) || !on(z, 2, 64)) continue;
        g2.globalAlpha = 0.72 + hash(ch.x + x, ch.z + z) * 0.28;
        g2.fillStyle = w.feel.ground;
        g2.fillRect((ch.x + x) * PX, (ch.z + z) * PX, PX, PX);
      }
    g2.globalAlpha = 1;
  }
  for (const f of d ? d.floor : [])
    if (!f[0])
      each(f[2], (a, b) => {
        const x = ch.ox + a,
          z = ch.oz + b;
        g2.fillStyle = f[1];
        g2.fillRect(x * PX, z * PX, PX, PX);
        g2.fillStyle = hash(x, z) > 0.5 ? '#ffffff14' : '#00000010';
        g2.fillRect(x * PX, z * PX, PX, PX);
      });
  // the edge of the land of a player; between two of their plots there is none, the line goes on over the road
  if (p && !p.npc) {
    g2.strokeStyle = p.color;
    g2.lineWidth = 4;
    g2.setLineDash([18, 12]);
    if (!d.by) g2.strokeRect((ch.x - 14.5) * PX, (ch.z - 14.5) * PX, 30 * PX, 30 * PX);
    else {
      const [nw, n, ne, w1, e1, sw, s, se] = [1, 2, 4, 8, 16, 32, 64, 128].map((b) => d.by & b),
        A0 = -14.5,
        B0 = 15.5,
        A1 = -16,
        B1 = 16,
        seg = (x0, z0, x1, z1) => {
          g2.beginPath();
          g2.moveTo((ch.x + x0) * PX, (ch.z + z0) * PX);
          g2.lineTo((ch.x + x1) * PX, (ch.z + z1) * PX);
          g2.stroke();
        };
      if (!n) seg(w1 ? A1 : A0, A0, e1 ? B1 : B0, A0);
      if (!s) seg(w1 ? A1 : A0, B0, e1 ? B1 : B0, B0);
      if (!w1) seg(A0, n ? A1 : A0, A0, s ? B1 : B0);
      if (!e1) seg(B0, n ? A1 : A0, B0, s ? B1 : B0);
      /* a corner where one plot of the four is missing */ if (n && w1 && !nw) {
        seg(A1, A0, A0, A0);
        seg(A0, A1, A0, A0);
      }
      if (n && e1 && !ne) {
        seg(B1, A0, B0, A0);
        seg(B0, A1, B0, A0);
      }
      if (s && w1 && !sw) {
        seg(A1, B0, A0, B0);
        seg(A0, B1, A0, B0);
      }
      if (s && e1 && !se) {
        seg(B1, B0, B0, B0);
        seg(B0, B1, B0, B0);
      }
    }
    g2.setLineDash([]);
    g2.fillStyle = p.color + '55';
    g2.fillRect((ch.x - 1.5) * PX, (ch.z - 1.5) * PX, 30, 30);
  }
  for (const z of w ? w.zones : []) {
    if (z.level) continue;
    g2.beginPath();
    g2.arc(z.x * PX, z.z * PX, z.r * PX, 0, TAU);
    const zc = (p || {}).color || '#ffffff';
    g2.fillStyle = zc + '40';
    g2.fill();
    g2.lineWidth = 4;
    g2.strokeStyle = zc;
    g2.setLineDash([10, 7]);
    g2.stroke();
    g2.setLineDash([]);
  }
  ch.mat.map.needsUpdate = true;
}
const woods = new T.Group();
scene.add(woods);
const TREE = [
  [
    [0, 0, 0, 0.5, 1.3, 0.5, '#7a5230'],
    [0, 1.2, 0, 2.6, 1.1, 2.6, '#4c8a3c'],
    [0, 2.2, 0, 1.9, 1, 1.9, '#589a45'],
    [0, 3.1, 0, 1, 0.9, 1, '#66aa50'],
  ],
  [
    [0, 0, 0, 0.5, 1.6, 0.5, '#6f5337'],
    [0, 1.5, 0, 2.8, 1.8, 2.6, '#6fa243'],
    [0.5, 3.1, 0.2, 1.6, 0.9, 1.6, '#80b34e'],
  ],
  [
    [0, 0, 0, 1.3, 0.8, 1.1, '#9aa0a0'],
    [0.5, 0, 0.5, 0.8, 0.5, 0.8, '#868c8c'],
  ],
];
// trees stand where nobody lives, and thicker outside the land
let WOOD = null;
function plant() {
  here.bare = false;
  empty(woods);
  if (!WOOD) WOOD = TREE.map(merged);
  const X = Math.floor(target.x / 32) * 32,
    Z = Math.floor(target.z / 32) * 32,
    lists = [[], [], []];
  woods.position.set(X, 0, Z);
  for (const ch of CH.values()) {
    if (!ch.trees || KART.kept(ch.i, ch.j)) continue;
    for (let k = 0; k < (ch.wild ? 16 : 11); k++) {
      const a = hash(ch.i * 97 + k, ch.j * 61 + 5),
        b = hash(ch.i * 31 + 7, ch.j * 89 + k);
      lists[k % 5 === 4 ? 2 : k % 2].push([
        ch.ox - X + 4 + a * 24,
        ch.oz - Z + 4 + b * 24,
        (ch.wild ? 1.3 : 0.8) + a * 0.6,
        b * TAU,
      ]);
    }
  }
  const m4 = new T.Matrix4(),
    qt = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  lists.forEach((l, i) => {
    if (!l.length) return;
    const m = new T.InstancedMesh(WOOD[i], lit, l.length);
    l.forEach((q, n) =>
      m.setMatrixAt(
        n,
        m4.compose(new T.Vector3(q[0], 0, q[1]), qt.setFromAxisAngle(up, q[3]), new T.Vector3(q[2], q[2], q[2])),
      ),
    );
    m.castShadow = true;
    m.frustumCulled = false;
    woods.add(m);
  });
}
const WCOL = { wood: '#a9743f', stone: '#9ba0a6', iron: '#5b6673', light: '#efe6d2', hedge: '#3f8a3a' };
// walls, water, walkways and the floors of the sky and of the underground, a mesh for every level so that a level can be hidden
const wm = new T.MeshLambertMaterial(),
  wt = new T.MeshLambertMaterial({ transparent: true, opacity: 0.92 }),
  beam = new T.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.32, depthWrite: false }),
  pad = new T.MeshLambertMaterial({ color: 0xf2e6c8 });
function raise(ch) {
  ch.water = [];
  ch.roof = null;
  const d = ch.d,
    m4 = new T.Matrix4(),
    by = new Map(),
    at = (lv) => {
      ch.used.add(lv);
      let q = by.get(lv);
      if (!q) by.set(lv, (q = { w: [], m: [], b: [], f: [] }));
      return q;
    };
  for (const c of d.cells)
    at(c[0])[c[1] === 'moat' ? 'm' : c[1] === 'bridge' ? 'b' : 'w'].push([
      c[4],
      c[2],
      c[3] || WCOL[c[1]] || WCOL.stone,
    ]);
  for (const f of d.floor)
    if (f[0]) {
      at(f[0]).f.push([f[2], 0, f[1]]);
      if (f[0] > 0) {
        const r = ch.roof || (ch.roof = new Uint8Array(1024));
        each(f[2], (x, z) => {
          r[z * 32 + x] = 1;
        });
      }
    }
  const inst = (l, mat, lv, f) => {
    const n = l.reduce((s, c) => s + many1(c[0]), 0);
    if (!n) return null;
    const m = new T.InstancedMesh(box, mat, n);
    let i = 0;
    for (const c of l)
      each(c[0], (x, z) => {
        const r = f(c, x, z);
        m4.makeScale(r[0], r[1], r[0]);
        m4.setPosition(x + 0.5, r[2] + lv * LH, z + 0.5);
        m.setMatrixAt(i, m4);
        m.setColorAt(
          i++,
          C.set(r[3])
            .convertSRGBToLinear()
            .multiplyScalar(0.9 + hash(ch.ox + x, ch.oz + z) * 0.2),
        );
      });
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.userData.lv = lv;
    ch.g.add(m);
    return m;
  };
  for (const [lv, q] of by) {
    inst(q.w, wm, lv, (c, x, z) => {
      const h = c[1] + ((x + z) % 2 ? 0.25 : 0);
      return [1, h, h / 2, c[2]];
    });
    inst(q.b, wm, lv, () => [1, 0.14, 0.05, '#b98a5a']);
    const w = inst(q.m, wt, lv, () => [1.02, 0.1, 0, '#3f8fc4']);
    if (w) {
      w.castShadow = false;
      ch.water.push(w);
    }
    inst(q.f, wm, lv, (c) => [1, 0.3, -0.15, c[2]]);
  }
}
// the stairs in the middle of a world: drawn where the world has more than the ground
function stairs(ch) {
  const lo = Math.min(0, ...ch.used),
    hi = Math.max(0, ...ch.used);
  if (lo === hi) return;
  for (let lv = lo; lv <= hi; lv++) {
    if (lv) {
      const p = new T.Mesh(box, pad);
      p.scale.set(3, 0.3, 3);
      p.position.set(16.5, lv * LH - 0.15, 16.5);
      p.receiveShadow = true;
      p.userData.lv = lv;
      ch.g.add(p);
    }
    if (lv < hi) {
      const b = new T.Mesh(box, beam);
      b.scale.set(0.7, LH, 0.7);
      b.position.set(16.5, lv * LH + LH / 2, 16.5);
      b.userData.lv = lv < 0 ? lv : lv + 1;
      ch.g.add(b);
    }
  }
}
const well = body([
  [0, 0, 0, 2.2, 0.9, 2.2, '#a7aab0'],
  [0, 0.9, 0, 1.6, 0.06, 1.6, '#2c6fa3'],
  [-1, 0.9, 0, 0.18, 1.7, 0.18, '#7a5230'],
  [1, 0.9, 0, 0.18, 1.7, 0.18, '#7a5230'],
  [0, 2.5, 0, 2.8, 0.2, 1.8, '#b5482f'],
  [0, 2.7, 0, 2, 0.2, 1.1, '#b5482f'],
  [0, 1.5, 0, 0.5, 0.5, 0.5, '#8a5a2b', 'bob'],
]);
well.position.set(96, 0, 96);
scene.add(well);

export { far, paint, plant, raise, rock, stairs, tile, TURF, well, woods };
