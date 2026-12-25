// The people of a clay town: five kinds of them, big heads and small round eyes, so that one sees them well from the air. They walk along the lines `walks` of
// the plan. Where each one is comes from the clock alone, so nobody has to send anything.
import { clay, deep, lin, rnd } from './clay.js';
import { kit, pressed } from './clay-kit.js';
import { pairs } from './town-build.js';
import { THREE as T } from './three.js';

const DARK = '#231a17',
  ROLES = {
    woman: {
      bot: '',
      skin: '#f0c09c',
      hair: '#6a3c26',
      shoe: '#5a3428',
      acc: '#f0dcae',
      dress: 1,
      arms: ['hip', 'down'],
    },
    man: {
      bot: '#5a4c40',
      skin: '#e6ab84',
      hair: '#4a3224',
      shoe: '#3a2c26',
      acc: '#d8a13c',
      hat: '#6e6250',
      arms: ['down', 'down'],
    },
    child: { bot: '#4c7f7c', skin: '#f5cdaa', hair: '#c4682c', shoe: '#b5483c', acc: '#b5483c', arms: ['down', 'up'] },
    granny: {
      bot: '',
      skin: '#ecb994',
      hair: '#dcd6cc',
      shoe: '#4c3a34',
      acc: '#c8574a',
      dress: 1,
      arms: ['cross', 'cross'],
    },
    pilot: {
      bot: '#454c58',
      skin: '#edb48c',
      hair: '#2e2622',
      shoe: '#d8d0c0',
      acc: '#d8622e',
      arms: ['hold', 'hold'],
    },
  },
  ARMS = {
    down: [
      [0.26, -0.48, 0.02],
      [0.32, -0.96, 0.14],
    ],
    hip: [
      [0.6, -0.42, -0.06],
      [0.2, -0.72, 0.28],
    ],
    hold: [
      [0.32, -0.5, 0.14],
      [0, -0.46, 0.9],
    ],
    cross: [
      [0.34, -0.48, 0.1],
      [0, -0.6, 0.8],
    ],
    up: [
      [0.62, 0.05, 0.1],
      [0.95, 0.5, 0.15],
    ],
  },
  SHIRT = [
    [0, 0],
    [0.86, 0.01],
    [1, 0.2],
    [0.95, 0.55],
    [0.76, 0.86],
    [0.36, 1],
    [0, 1.02],
  ],
  DRESS = [
    [0, -0.28],
    [1.4, -0.28],
    [1.42, -0.22],
    [1.12, -0.06],
    [0.74, 0.42],
    [0.8, 0.68],
    [0.62, 0.9],
    [0.3, 1],
    [0, 1.02],
  ],
  DYE = { m: [0.2, 0, 1, 0] },
  step = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mix = (a, b, t) => a + (b - a) * t;

// the head of one of them, its middle at the height y
function head(K, c, role, y, size, fine) {
  const [a, b, d] = [size, 0.86 * size, 0.86 * size],
    W = Math.round(40 * fine),
    H = Math.round(28 * fine),
    face = (x, v) => d * Math.pow(Math.max(0.02, 1 - Math.abs(x / a) ** 3 - Math.abs(v / b) ** 3), 1 / 3),
    // hair and hats: a skin over the head that ends at the line hf in front and hb behind
    shell = (col, hf, hb, t, slope = 0) =>
      K.put(
        pressed(3, -0.02, Math.round(60 * fine), Math.round(44 * fine), (X, Y, Z) => {
          const line = mix(hb, hf, step(-0.15, 0.6, Z)) + slope * X;
          return 0.9 + (t + 0.1) * step(0, 0.12, Y - line);
        }),
        col,
        0,
        y,
        0,
        { s: [a, b, d], m: [0.15, 0, 0, 0] },
      ),
    on = (col, x, v, rx, ry, deepness, o = {}) => {
      const z = face(x, v),
        n = new T.Vector3(x / a / a, v / b / b, z / d / d).normalize();
      K.ball(col, x, y + v, z + (o.out || 0), 1, {
        q: [rx, ry, deepness],
        ry: Math.atan2(n.x, n.z),
        rx: -Math.asin(n.y),
        n: o.n || 12,
        m: o.m,
      });
    },
    k = size;
  K.put(pressed(3, -0.02, W, H), c.skin, 0, y, 0, { s: [a, b, d], m: [0.1, 0, 0, 0] });
  for (const s of [-1, 1]) {
    K.ball(c.skin, s * a * 0.98, y - 0.04, -0.02, 0.17 * k, { q: [0.5, 1.1, 0.8], n: 9 });
    on('#e88f78', s * a * 0.6, -0.34 * k, 0.13 * k, 0.1 * k, 0.025);
    if (role === 'pilot') continue;
    on(DARK, s * 0.42 * k, -0.12 * k, 0.125 * k, 0.156 * k, 0.06 * k, { m: [0.9, 0, 0, 0] });
    on('#ffffff', s * 0.42 * k + 0.045 * k, -0.06 * k, 0.034 * k, 0.034 * k, 0.02, {
      out: 0.055 * k,
      n: 7,
      m: [0, 0.3, 0, 0],
    });
    K.tube(
      role === 'granny' ? '#b8b0a6' : c.hair,
      [-1, 0, 1].map((t) => [
        s * (0.42 + t * 0.15) * k,
        y + (0.2 - 0.03 * t * t) * k,
        face((0.42 + t * 0.15) * k, 0.2 * k) + 0.015,
      ]),
      0.032 * k,
    );
  }
  on('#e6a284', 0, -0.27 * k, 0.06 * k, 0.055 * k, 0.06, { n: 9 });
  if (role === 'woman') shell(c.hair, 0.3, -0.95, 0.12, 0.32);
  if (role === 'man') {
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const t = i / 5,
          r = 0.4 * (0.27 * (1 - t) + 0.07);
        on(c.hair, s * 0.4 * (0.14 + t * 0.86), -0.4 - 0.09 * Math.sin(t * 3.3), r * 1.15, r, r, { out: 0.015, n: 8 });
      }
    shell(c.hair, 0.5, -0.12, 0.07);
    shell(c.hat, 0.46, 0.3, 0.22);
    K.ball(c.hat, 0, y + b * 0.47, d * 0.82, 1, { q: [a * 0.72, 0.11, d * 0.52], rx: 0.16, n: 18 });
  }
  if (role === 'child') {
    shell(c.hair, 0.3, -0.4, 0.12, -0.25);
    for (const s of [-1, 1])
      K.lump(c.hair, s * a * 1.22, y + b * 0.22, -0.08, 0.27, {
        q: [0.8, 1.35, 0.8],
        rz: s * 0.45,
        a: 0.05,
        ry: 0,
        n: 12,
      });
  }
  if (role === 'granny') {
    shell(c.hair, 0.2, 0, 0.06);
    shell(c.acc, 0.5, -1.15, 0.17);
    K.ball(c.acc, 0, y - b, d * 0.7, 0.12, { n: 9 });
    for (const s of [-1, 1]) K.roll(c.acc, [s * 0.05, y - b, d * 0.72], [s * 0.24, y - b - 0.26, d * 0.8], 0.08);
  }
  if (role === 'pilot') {
    shell(c.hair, 0.42, -0.3, 0.12, 0.2);
    shell(c.acc, 0.5, 0.32, 0.2);
    K.box('#2e3034', 0, y - 0.1, -0.02, a * 2.06, 0.2, d * 2.02, 0.09);
    K.box('#e9e3d6', 0, y - 0.1, face(0, -0.1) + 0.02, a * 1.5, 0.42, 0.52, 0.12, { m: [0.4, 0, 0, 0] });
    K.box('#26282c', 0, y - 0.1, face(0, -0.1) + 0.28, a * 1.2, 0.26, 0.1, 0.045, { m: [1, 0, 0, 0] });
    for (const s of [-1, 1])
      K.ball('#5aa0b4', s * 0.3, y - 0.1, face(0, -0.1) + 0.33, 0.08, { q: [1, 1, 0.4], n: 8, m: [1, 0.5, 0, 0] });
  }
}
// a whole person, about three high, looking to z+. What takes the colour of its copy is what they wear on top
function person(role, fine = 1) {
  const K = kit(fine * 0.8),
    c = ROLES[role],
    kid = role === 'child',
    wide = 0.58 * { woman: 0.88, man: 1.16, child: 0.95, granny: 1.22, pilot: 1 }[role],
    leg = kid ? 0.5 : 0.62,
    low = leg + 0.04,
    tall = 0.98,
    y = low + tall * 0.84;
  for (const s of [-1, 1]) {
    const x = (s * 0.27 * wide) / 0.58;
    K.roll(c.dress ? c.skin : c.bot, [x, 0.16, 0], [x * 0.92, low + 0.18, 0], 0.23);
    K.ball(c.shoe, x * 1.05, 0.18, 0.14, 1, { q: [0.29, 0.2, 0.42], n: 12, m: [0.3, 0, 0, 0] });
    if (!c.dress) K.ball('#fff8ea', x * 1.05, 0.08, 0.14, 1, { q: [0.31, 0.085, 0.44], n: 12 });
  }
  K.lathe(
    '#ffffff',
    (c.dress ? DRESS : SHIRT).map(([r, h]) => [r * wide, h * tall]),
    0,
    low,
    0,
    { s: [1, 1, 0.78], ...DYE },
  );
  c.arms.forEach((k, i) => {
    const s = i ? 1 : -1,
      [e, h] = ARMS[k],
      l = 0.92,
      sw = wide * 0.7,
      close = k === 'hold' ? 0.27 : k === 'cross' ? 0.13 : 0,
      hand = [close ? s * close : s * (sw + h[0] * l), y + h[1] * l, h[2] * l];
    K.tube(
      '#ffffff',
      [[s * sw * 0.86, y, 0], [s * (sw + e[0] * l), y + e[1] * l, e[2] * l + (close ? 0.12 : 0)], hand],
      0.17,
      DYE,
    );
    K.ball(c.skin, ...hand, 0.18, { q: [0.9, 1.1, 0.8], n: 10 });
  });
  const f = wide * 0.78;
  if (role === 'pilot') {
    K.box('#33363c', 0, y - 0.38, 0.95, 0.66, 0.3, 0.2, 0.09, { rx: -0.5, m: [0.4, 0, 0, 0] });
    for (const s of [-1, 1]) K.ball(c.acc, s * 0.17, y - 0.12, 1.08, 0.05, { n: 7 });
    K.roll('#33363c', [0.24, y - 0.26, 0.9], [0.3, y + 0.1, 0.92], 0.025);
  }
  if (role === 'man' || kid)
    for (let i = 0; i < 3; i++)
      K.ball(kid ? '#fff4e2' : c.acc, 0, low + tall * (0.22 + i * 0.21), f * (1.02 - i * 0.07), 0.06, { n: 8 });
  if (role === 'man')
    K.ring('#c8574a', 0, low + 0.94, 0.02, 0.3, 0.085).roll(
      '#c8574a',
      [0.1, low + 0.9, f * 0.55],
      [0.17, low + 0.65, f * 0.9],
      0.075,
    );
  if (role === 'woman') K.ring(c.acc, 0, low + 0.42, 0, wide * 0.76, 0.07, { s: [1, 1, 0.78] });
  if (role === 'granny') K.box('#f3e6cc', 0, low + 0.12, f * 0.98, wide * 0.95, 0.54, 0.16, 0.07, { rx: -0.14 });
  if (role === 'pilot' || kid) K.ring('#ffffff', 0, low + 0.93, -0.03, 0.33, 0.12, DYE);
  const size = kid ? 1.08 : 1;
  head(K, c, role, low + tall - 0.06 + 0.86 * size * 0.92, size, fine);
  return K.done(0);
}
const TONES = [
    '#b5483c',
    '#4a6a82',
    '#e2a835',
    '#6f8a62',
    '#7c8450',
    '#7a6a94',
    '#5f8a86',
    '#a85a3e',
    '#c98a9a',
    '#e8d8b4',
  ],
  SIZE = { woman: 0.8, man: 0.82, child: 0.58, granny: 0.68, pilot: 0.8 },
  APART = 9, // metres of a line for each one who walks there
  CLOSE = 26;
// walks: lines along which people go to and fro
function walkers(walks) {
  const names = Object.keys(ROLES),
    stuff = clay({ size: 0.6, deep: 0.55, thing: 1 }),
    all = [],
    kinds = names.map((k) =>
      [
        [0.62, 14],
        [0.32, 60],
      ].map(([fine, most]) => {
        const g = person(k, fine),
          o = new T.InstancedMesh(g, stuff, most);
        g.setAttribute(
          'dye',
          new T.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(T.DynamicDrawUsage),
        );
        o.instanceMatrix.setUsage(T.DynamicDrawUsage);
        Object.assign(o, {
          count: 0,
          castShadow: true,
          receiveShadow: true,
          frustumCulled: false,
          customDepthMaterial: deep,
        });
        o.userData.air = true;
        all.push({ mesh: o });
        return o;
      }),
    ),
    people = [];
  for (const w of walks) {
    const p = pairs(w),
      long = [0];
    for (let i = 1; i < p.length; i++)
      long.push(long[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const l = long[long.length - 1];
    for (let i = 0; i < l / APART; i++) {
      const r = rnd();
      people.push({
        p,
        long,
        l,
        from: rnd() * 2 * l,
        fast: 0.7 + rnd() * 0.8,
        off: (rnd() - 0.5) * 3.4,
        kind: r < 0.3 ? 0 : r < 0.56 ? 1 : r < 0.74 ? 2 : r < 0.9 ? 3 : 4,
        dye: lin(TONES[Math.floor(rnd() * TONES.length)]),
        beat: rnd() * 6,
      });
    }
  }
  const M = new T.Matrix4(),
    Q = new T.Quaternion(),
    E = new T.Euler(),
    P = new T.Vector3(),
    S = new T.Vector3();
  let seen = [],
    seenAt = -9;
  const where = (o, t) => {
    let s = (o.from + t * o.fast) % (2 * o.l);
    const back = s > o.l;
    if (back) s = 2 * o.l - s;
    let i = 1;
    while (i < o.long.length - 1 && o.long[i] < s) i++;
    const a = o.p[i - 1],
      b = o.p[i],
      l = o.long[i] - o.long[i - 1] || 1,
      u = (s - o.long[i - 1]) / l,
      dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    o.x = a[0] + (b[0] - a[0]) * u - dz * o.off;
    o.z = a[1] + (b[1] - a[1]) * u + dx * o.off;
    o.turn = Math.atan2(dx, dz) + (back ? Math.PI : 0);
  };
  return {
    all,
    tend(e, far, now) {
      const t = Math.floor(now * 12) / 12; // twelve pictures a second, as such films are made
      if (t === seenAt && seen.length) return;
      const reach = 150 * far;
      if (Math.floor(t * 2) !== Math.floor(seenAt * 2) || !seen.length) {
        for (const o of people) where(o, t);
        seen = people.filter((o) => Math.hypot(o.x - e.x, e.y, o.z - e.z) < reach);
      }
      seenAt = t;
      const n = kinds.map(() => [0, 0]);
      for (const o of seen) {
        where(o, t);
        const near = Math.hypot(o.x - e.x, e.y, o.z - e.z) < CLOSE * far && n[o.kind][0] < 14 ? 0 : 1,
          m = kinds[o.kind][near],
          i = n[o.kind][near]++;
        if (i >= (near ? 60 : 14)) continue;
        const k = Math.sin(t * 7 * o.fast + o.beat),
          s = SIZE[names[o.kind]];
        M.compose(
          P.set(o.x, 0.1 + Math.abs(k) * 0.12, o.z),
          Q.setFromEuler(E.set(0, o.turn, k * 0.09, 'YXZ')),
          S.set(s, s, s),
        );
        m.setMatrixAt(i, M);
        m.geometry.attributes.dye.setXYZ(i, o.dye.r, o.dye.g, o.dye.b);
      }
      kinds.forEach((l, j) =>
        l.forEach((m, i) => {
          m.count = Math.min(n[j][i], i ? 60 : 14);
          m.instanceMatrix.needsUpdate = m.geometry.attributes.dye.needsUpdate = true;
        }),
      );
    },
  };
}

export { person, ROLES, SIZE, TONES, walkers };
