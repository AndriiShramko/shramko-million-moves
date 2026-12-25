// What is modelled only around the eye: windows, ledges, awnings, trees, cars, lamps, people. Each kind is one form that the graphics card draws many times;
// which of its places are drawn is chosen anew when the eye has moved. A slow computer sees them less far (looks.js).
import { clay, deep, lin, rnd } from './clay.js';
import { walkers } from './clay-folk.js';
import { kit } from './clay-kit.js';
import { THREE as T } from './three.js';

const CELL = 32,
  WIDE = 9; // numbers for one place: x y z, turned, size, colour, light behind it
class Near {
  constructor(g, m, most, reach, casts = true) {
    Object.assign(this, { l: [], cells: new Map(), most, reach, x: 1e9, z: 0, k: 0 });
    const o = (this.mesh = new T.InstancedMesh(g, m, most)),
      many = (name, n) =>
        g.setAttribute(
          name,
          new T.InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(T.DynamicDrawUsage),
        );
    many('dye', 3);
    many('shut', 1);
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.count = 0;
    o.castShadow = casts;
    o.receiveShadow = true;
    o.frustumCulled = false;
    o.customDepthMaterial = deep;
    o.userData.air = true;
  }
  add(x, y, z, turn, size, c, light) {
    const key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL),
      i = this.l.length / WIDE;
    this.l.push(x, y, z, turn, size, c.r, c.g, c.b, light);
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push(i);
  }
  // k: how far this computer sees them, 1 is all the way
  tend(x, y, z, k) {
    const reach = this.reach * k;
    if (Math.hypot(x - this.x, z - this.z) < Math.min(12, reach * 0.12) && k === this.k) return false;
    Object.assign(this, { x, z, k });
    const got = [],
      l = this.l,
      far = reach * reach;
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++)
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++)
        for (const e of this.cells.get(i + ',' + j) || []) {
          const d = (l[e * WIDE] - x) ** 2 + (l[e * WIDE + 1] - y) ** 2 + (l[e * WIDE + 2] - z) ** 2;
          if (d < far) got.push([d, e]);
        }
    if (got.length > this.most) got.sort((a, b) => a[0] - b[0]);
    const o = this.mesh,
      m = o.instanceMatrix.array,
      { dye, shut } = o.geometry.attributes,
      n = Math.min(this.most, got.length);
    for (let i = 0; i < n; i++) {
      const q = got[i][1] * WIDE,
        s = Math.sin(l[q + 3]) * l[q + 4],
        c = Math.cos(l[q + 3]) * l[q + 4];
      m.set([c, 0, -s, 0, 0, l[q + 4], 0, 0, s, 0, c, 0, l[q], l[q + 1], l[q + 2], 1], i * 16);
      dye.array.set([l[q + 5], l[q + 6], l[q + 7]], i * 3);
      shut.array[i] = l[q + 8];
    }
    o.count = n;
    o.instanceMatrix.needsUpdate = dye.needsUpdate = shut.needsUpdate = true;
    return true;
  }
}
const DYE = { m: [0, 0, 1, 0] },
  PANE = { m: [1, 0, 0, 1] },
  LIGHT = { m: [1, 1, 0, 0] },
  GLOSS = { m: [0.5, 0, 0, 0] },
  FRAME = '#f0e2c6';
function glass(w, h, frame) {
  const K = kit(0.5),
    e = 0.24;
  for (const s of [-1, 1]) {
    K.box(frame, s * (w - e / 2), 0, 0.02, e + 0.06, h * 2, 0.4, 0.11);
    K.box(frame, 0, s * (h - e / 2), 0.02, w * 2, e + 0.06, 0.4, 0.11);
  }
  K.plate('#ffffff', 0, 0, 0, w * 2 - 0.3, h * 2 - 0.3, 0.16, PANE);
  K.plate('#f7eedd', 0, 0, 0.1, 0.11, h * 2 - 0.4, 0.12);
  K.plate('#f7eedd', 0, 0.3, 0.1, w * 2 - 0.4, 0.11, 0.12);
  return K;
}
const FORMS = {
  window: () => glass(0.95, 1.32, FRAME).box('#b9ad99', 0, -1.45, 0.16, 2.3, 0.24, 0.62, 0.1).done(1, 0.05),
  shop: () => glass(1.5, 2, '#e8d9bc').done(1, 0.05),
  awning() {
    const K = kit(0.5);
    for (let i = 0; i < 6; i++) {
      const o = { rx: 0.42, m: i % 2 ? [0, 0, 0, 0] : [0, 0, 1, 0] },
        c = i % 2 ? '#f4e8d0' : '#ffffff';
      K.box(c, -1.38 + i * 0.55, 0.55, 0.8, 0.56, 0.16, 1.7, 0.07, o);
      K.ball(c, -1.38 + i * 0.55, 0.18, 1.55, 0.27, { q: [1, 0.9, 0.36], n: 10, m: o.m });
    }
    return K.done(1);
  },
  balcony() {
    const K = kit(0.5);
    K.box(FRAME, 0, 0, 0.6, 2.9, 0.26, 1.3, 0.1);
    K.box(FRAME, 0, 1, 1.15, 2.9, 0.18, 0.2, 0.08);
    for (let i = 0; i < 6; i++) K.plate('#e2d3b6', -1.2 + i * 0.48, 0.55, 1.12, 0.17, 0.8, 0.16);
    for (const s of [-1, 1]) K.box('#c9b897', s * 1.05, -0.32, 0.35, 0.3, 0.5, 0.7, 0.12);
    return K.done(1);
  },
  flowers() {
    const K = kit(0.5);
    K.box('#a87850', 0, 0.08, 0.5, 1.9, 0.36, 0.42, 0.1);
    for (let i = 0; i < 6; i++) {
      K.ball('#5f8a42', -0.78 + i * 0.31, 0.32, 0.5, 0.23, { n: 5 });
      K.ball('#ffffff', -0.78 + i * 0.31, 0.5, 0.58 + (i % 2) * 0.08, 0.15, { n: 5, ...DYE });
    }
    return K.done(1, 0.05);
  },
  corner: () => kit(0.5).box('#ffffff', 0, 0, 0, 1, 1.02, 0.95, 0.2, DYE).done(1),
  chimney: () =>
    kit(0.5)
      .box('#ffffff', 0, 0.9, 0, 1.2, 2.2, 1, 0.14, DYE)
      .box('#b9ad99', 0, 2, 0, 1.5, 0.3, 1.3, 0.1)
      .lathe(
        '#c8694a',
        [
          [0, 0],
          [0.25, 0],
          [0.2, 0.4],
          [0.26, 0.7],
          [0, 0.72],
        ],
        0.3,
        2.1,
        0,
      )
      .lathe(
        '#c8694a',
        [
          [0, 0],
          [0.25, 0],
          [0.2, 0.4],
          [0.26, 0.7],
          [0, 0.72],
        ],
        -0.3,
        2.1,
        0,
      )
      .done(1),
  dormer: () =>
    kit(0.5)
      .box('#e8d6b2', 0, 0.9, -0.5, 1.9, 2, 1.9, 0.16)
      .box(FRAME, 0, 1, 0.46, 1.3, 1.4, 0.16, 0.07)
      .box('#ffffff', 0, 1, 0.53, 0.95, 1.05, 0.12, 0.05, PANE)
      .box('#ffffff', -0.55, 2.1, -0.45, 1.5, 0.24, 2.3, 0.1, { rz: 0.62, ...DYE })
      .box('#ffffff', 0.55, 2.1, -0.45, 1.5, 0.24, 2.3, 0.1, { rz: -0.62, ...DYE })
      .done(1),
  lamp: () =>
    kit(0.6)
      .lathe(
        '#40464a',
        [
          [0, 0],
          [0.42, 0],
          [0.38, 0.4],
          [0.16, 0.8],
          [0.12, 3],
          [0.12, 6.6],
          [0.28, 6.8],
          [0, 6.85],
        ],
        0,
        0.1,
        0,
      )
      .ball('#fff0c4', 0, 7.35, 0, 0.55, LIGHT)
      .lathe(
        '#40464a',
        [
          [0, 0],
          [0.7, 0],
          [0.2, 0.42],
          [0, 0.5],
        ],
        0,
        7.7,
        0,
      )
      .done(0),
  car() {
    const K = kit(0.52),
      c = '#ffffff',
      p = { m: [0.5, 0, 1, 0] };
    K.box(c, 0, 0.95, 0, 2.1, 0.85, 4.1, 0.38, p).lump(c, 0, 1.5, -0.2, 1, {
      q: [0.95, 0.82, 1.32],
      a: 0.01,
      ry: 0,
      ...p,
    });
    K.box('#4f6472', 0, 1.75, -0.2, 1.96, 0.52, 1.5, 0.22, { m: [1, 0, 0, 0] });
    K.box('#4f6472', 0, 1.72, -0.2, 1.36, 0.54, 2.5, 0.24, { m: [1, 0, 0, 0] });
    for (const s of [-1, 1]) {
      for (const z of [-1.25, 1.3]) {
        K.ball('#3c3834', s, 0.5, z, 0.5, { q: [0.42, 1, 1], n: 14 }).ball('#d8d2c6', s * 1.13, 0.5, z, 0.27, {
          q: [0.5, 1, 1],
          n: 9,
        });
        K.lump(c, s * 0.94, 0.86, z, 0.6, { q: [0.42, 0.62, 1.1], a: 0.01, ry: 0, ...p });
      }
      K.ball('#fff6d8', s * 0.66, 1.02, 2, 0.27, { n: 10, m: [1, 0.6, 0, 0] }).ball(
        '#c8342a',
        s * 0.72,
        1,
        -2.02,
        0.17,
        { n: 8, m: [1, 0.4, 0, 0] },
      );
    }
    for (const z of [2.12, -2.12]) K.box('#d8d2c6', 0, 0.62, z, 2, 0.24, 0.26, 0.11, GLOSS);
    return K.done(0);
  },
  // a chestnut of the street, with its candles; and the same from far away
  tree() {
    const K = kit(0.5);
    K.tube(
      '#7f5a40',
      [
        [0, 0, 0],
        [0.15, 1.6, 0],
        [-0.1, 3.4, 0],
      ],
      0.34,
    );
    for (const s of [-1, 1])
      K.tube(
        '#7f5a40',
        [
          [0, 2.5, 0],
          [s * 0.8, 3.5, 0.2],
          [s * 1.5, 4.6, 0.2],
        ],
        0.18,
      );
    for (const [x, y, z, r] of [
      [0, 5.9, 0, 2],
      [1.6, 5, 0.3, 1.45],
      [-1.6, 5.2, 0.4, 1.5],
      [0.2, 4.8, 1.4, 1.35],
      [0.1, 5, -1.4, 1.35],
      [0.1, 7.2, -0.2, 1.35],
    ]) {
      K.lump('#d4d4d4', x, y, z, r * 0.92, { n: 14, ...DYE });
      for (let i = 0; i < 19; i++) {
        const h = 1 - (1.8 * (i + 0.5)) / 19,
          a = i * 2.4,
          w = Math.sqrt(1 - h * h);
        K.lump(
          i % 3 ? '#ffffff' : '#e6e6e6',
          x + Math.cos(a) * w * r,
          y + h * r,
          z + Math.sin(a) * w * r,
          0.48 + rnd() * 0.18,
          { n: 8, a: 0.1, ...DYE },
        );
        if (i % 6 === 1 && h > -0.2)
          K.lathe(
            '#fff3e0',
            [
              [0, 0],
              [0.16, 0.05],
              [0.1, 0.35],
              [0, 0.6],
            ],
            x + Math.cos(a) * w * (r + 0.36),
            y + h * (r + 0.3),
            z + Math.sin(a) * w * (r + 0.36),
          );
      }
    }
    return K.done(0);
  },
  bush() {
    const K = kit(0.5);
    K.roll('#7f5a40', [0, 0, 0], [0, 4, 0], 0.3);
    for (const [x, y, z, r] of [
      [0, 5.9, 0, 2],
      [1.6, 5, 0.3, 1.5],
      [-1.6, 5.2, 0.4, 1.5],
      [0.2, 4.8, 1.3, 1.4],
      [0.1, 7.1, -0.2, 1.35],
    ])
      K.lump('#f4f4f4', x, y, z, r, { a: 0.12, n: 14, ...DYE });
    return K.done(0);
  },
  // the light that a lamp throws on the ground
  pool() {
    const g = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    return g;
  },
};
const PAINT = ['#a83e34', '#5f8f9a', '#d8a840', '#e8dcc0', '#5c7a50', '#4a6488', '#c9c2b4'],
  LEAVES = ['#6f9444', '#86a44c', '#5f8648', '#7b9a40'];
const POOL = () => {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -8,
    uniforms: { night: { value: 0 } },
    vertexShader:
      'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'varying vec2 p; uniform float night; void main() { float d = 1.0 - min(1.0, length(p)); gl_FragColor = vec4(vec3(0.5, 0.31, 0.13) * d * d * night, 1.0); }',
  });
  return m;
};
// all kinds of one town. d: its plan
function crowd(d) {
  const plain = clay({ size: 0.45 }),
    pane = clay({ size: 0.45, window: 1 }),
    leaf = clay({ size: 0.5, deep: 1, gloss: 0.03 }),
    paint = clay({ size: 0.35, deep: 0.35, thing: 1, gloss: 0.2, shine: 60 }),
    N = {
      window: new Near(FORMS.window(), pane, 5200, 95, false),
      shop: new Near(FORMS.shop(), pane, 500, 130, false),
      awning: new Near(FORMS.awning(), plain, 400, 170),
      balcony: new Near(FORMS.balcony(), plain, 420, 130),
      flowers: new Near(FORMS.flowers(), plain, 500, 75, false),
      corner: new Near(FORMS.corner(), plain, 3400, 130, false),
      chimney: new Near(FORMS.chimney(), plain, 420, 260),
      dormer: new Near(FORMS.dormer(), pane, 420, 190),
      lamp: new Near(FORMS.lamp(), plain, 160, 260),
      pool: new Near(FORMS.pool(), POOL(), 160, 260, false),
      car: new Near(FORMS.car(), paint, 190, 170),
      tree: new Near(FORMS.tree(), leaf, 46, 62),
      bush: new Near(FORMS.bush(), leaf, 1300, 700),
    },
    each = (l, n, f) => {
      for (let i = 0; i < l.length; i += n) f(l[i], l[i + 1], l[i + 2], i / n);
    };
  each(d.trees, 2, (x, z, _, i) => {
    const s = 0.8 + rnd() * 0.35,
      c = lin(LEAVES[i % 4]),
      a = rnd() * 6.3;
    N.tree.add(x, 0, z, a, s, c, 0);
    N.bush.add(x, 0, z, a, s * 0.93, c, 0);
  });
  each(d.lamps, 2, (x, z) => {
    N.lamp.add(x, 0, z, 0, 1, lin('#ffffff'), 0);
    N.pool.add(x, 0.2, z, 0, 9, lin('#ffffff'), 0);
  });
  // the cars of a plan look to x+, the form looks to z+
  each(d.cars, 3, (x, z, a, i) =>
    N.car.add(x, 0.12, z, (a * Math.PI) / 180 + Math.PI / 2, 1, lin(PAINT[(i * 5) % 7]), 0),
  );
  const folk = d.walks && d.walks.length ? walkers(d.walks) : { all: [], tend() {} };
  let all = [],
    turn = 0;
  return {
    ...N,
    // when all of them have their places: the meshes, without the kinds that this town does not have
    ready() {
      all = Object.values(N).filter((k) => k.l.length);
      return [...all, ...folk.all].map((k) => k.mesh);
    },
    // once a picture. e: the eye, seen from the middle of the plan, far: 0 to 1, dark: how much of a night it is
    tend(e, far, dark, now) {
      // two kinds at most in one picture, each in its turn
      for (let i = 0, work = 0; i < all.length && work < 2; i++)
        if (all[turn++ % all.length].tend(e.x, e.y, e.z, far)) work++;
      N.pool.mesh.visible = dark > 0.05;
      N.pool.mesh.material.uniforms.night.value = dark;
      folk.tend(e, far, now);
    },
  };
}

export { crowd };
