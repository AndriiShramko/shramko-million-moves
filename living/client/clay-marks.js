// What makes a town that town: columns, clock towers, domes, gates, fountains. The word `marks` of a plan: [kind, x, z, degrees, how high it stands, size].
import { clay, deep } from './clay.js';
import { kit } from './clay-kit.js';
import { THREE as T } from './three.js';

const PALE = '#f1e8d6',
  GOLD = '#dca63a',
  STONE = '#cbbfa8',
  GL = { m: [0.8, 0.12, 0, 0] },
  SHINE = { m: [1, 0, 0, 0] },
  ONION = [
    [0, 6.4],
    [0.25, 5],
    [1.1, 3.9],
    [2.5, 2.4],
    [2.6, 1.1],
    [1.9, 0],
    [0, 0],
  ].reverse();
const KINDS = {
  // a high white column with a woman of gold, her arms up
  column(K) {
    K.lathe(
      STONE,
      [
        [0, 0],
        [11, 0],
        [11, 0.9],
        [8.6, 1],
        [8.6, 1.9],
        [6.4, 2],
        [6.4, 2.8],
        [0, 2.9],
      ],
      0,
      0,
      0,
    );
    K.box(PALE, 0, 6.2, 0, 6.6, 7, 6.6, 0.5);
    for (let i = 0; i < 4; i++)
      K.at(0, 0, 0, (i * Math.PI) / 2, 1, () => {
        for (const s of [-1, 1]) K.roll(PALE, [s * 3.1, 3, 3.6], [s * 3.1, 9, 3.6], 0.5);
        K.box('#6f8a92', 0, 5.6, 3.35, 2.4, 4.4, 0.3, 0.14, SHINE).ball(GOLD, 0, 8.6, 3.5, 0.55, GL);
      });
    K.box(PALE, 0, 10.2, 0, 8.6, 1.1, 8.6, 0.4).box(PALE, 0, 11.6, 0, 6, 2, 6, 0.6);
    K.lathe(
      PALE,
      [
        [0, 0],
        [1.9, 0],
        [1.9, 0.6],
        [1.45, 1],
        [1.3, 12],
        [1.2, 34],
        [1.7, 35],
        [0, 35.2],
      ],
      0,
      12.4,
      0,
    );
    for (const y of [15, 24, 33, 42]) K.ring(GOLD, 0, y, 0, 1.42, 0.16, GL);
    K.lathe(
      GOLD,
      [
        [0, 0],
        [2.5, 0.2],
        [2.7, 1],
        [1.7, 1.5],
        [0, 1.6],
      ],
      0,
      47.4,
      0,
      GL,
    ).ball(PALE, 0, 50, 0, 1.5);
    K.lathe(
      GOLD,
      [
        [0, 0],
        [1.5, 0.1],
        [1, 1.6],
        [0.62, 3.1],
        [0.7, 4],
        [0, 4.5],
      ],
      0,
      51.2,
      0,
      GL,
    ).ball('#f3cda4', 0, 56.3, 0, 0.62);
    K.lathe(
      '#6a3c26',
      [
        [0, 0.7],
        [0.5, 0.5],
        [0.72, 0],
        [0.6, -0.5],
        [0, -0.6],
      ].reverse(),
      0,
      56.4,
      -0.12,
    );
    for (const s of [-1, 1])
      K.tube(
        GOLD,
        [
          [s * 0.5, 55, 0],
          [s * 1.4, 56.4, 0],
          [s * 1.5, 58, 0],
        ],
        0.24,
        GL,
      ).ball('#f3cda4', s * 1.5, 58.2, 0, 0.26);
    K.tube(
      '#6f9444',
      [
        [-1.7, 58.2, 0.1],
        [-0.9, 59, 0.1],
        [0, 59.2, 0.1],
        [0.9, 59, 0.1],
        [1.7, 58.2, 0.1],
      ],
      0.2,
    );
  },
  // a tower with four clocks
  clock(K) {
    K.box('#e0c4a4', 0, 6, 0, 8, 13, 8, 0.4)
      .box(PALE, 0, 12.4, 0, 9, 0.8, 9, 0.3)
      .box('#e8d6b2', 0, 16.5, 0, 6.6, 8, 6.6, 0.4)
      .box(PALE, 0, 20.6, 0, 7.6, 0.7, 7.6, 0.3);
    for (let i = 0; i < 4; i++)
      K.at(0, 0, 0, (i * Math.PI) / 2, 1, () => {
        K.ball('#fff6e0', 0, 16.6, 3.4, 2.3, { q: [1, 1, 0.12], n: 24, m: [0.3, 0.35, 0, 0] }).put(
          new T.TorusGeometry(2.35, 0.25, 8, 28),
          GOLD,
          0,
          16.6,
          3.45,
          GL,
        );
        K.box('#2e2a28', 0, 17.2, 3.75, 0.22, 1.5, 0.12, 0.05).box('#2e2a28', 0.5, 16.6, 3.75, 1.2, 0.2, 0.12, 0.05);
        for (let k = 0; k < 12; k++)
          K.ball('#2e2a28', Math.sin(k * 0.5236) * 1.85, 16.6 + Math.cos(k * 0.5236) * 1.85, 3.68, 0.13, { n: 6 });
        for (const x of [-2, 0, 2])
          K.box('#efe4cd', x, 6, 4, 1.3, 7, 0.3, 0.12).box('#4f6472', x, 6, 4.12, 0.9, 6.4, 0.2, 0.08, SHINE);
      });
    K.lathe(
      '#6f7378',
      [
        [0, 0],
        [3.8, 0],
        [3, 1.6],
        [1.1, 4],
        [0.35, 8],
        [0, 9],
      ],
      0,
      21,
      0,
    ).ball(GOLD, 0, 30.3, 0, 0.5, GL);
  },
  // the high middle of a house, with a star on its needle
  star(K) {
    for (const [w, y, h] of [
      [13, 0, 8],
      [9.5, 8, 7],
      [6.4, 15, 6],
    ]) {
      K.box('#e3c9a0', 0, y + h / 2, 0, w, h, w * 0.8, 0.5).box(PALE, 0, y + h, 0, w + 1, 0.8, w * 0.8 + 1, 0.3);
      for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.4)
        for (const s of [-1, 1])
          K.box('#efe4cd', x, y + h / 2, s * w * 0.4, 1.4, h * 0.6, 0.4, 0.12).box(
            '#4f6472',
            x,
            y + h / 2,
            s * w * 0.4,
            1,
            h * 0.52,
            0.56,
            0.08,
            SHINE,
          );
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          K.lathe(
            PALE,
            [
              [0, 0],
              [0.5, 0],
              [0.3, 0.8],
              [0.6, 1.4],
              [0.2, 2.4],
              [0, 2.8],
            ],
            s * w * 0.47,
            y + h + 0.3,
            t * w * 0.37,
          );
    }
    K.lathe(
      '#c9a86a',
      [
        [0, 0],
        [2.4, 0],
        [1.6, 2],
        [0.4, 5],
        [0.2, 11],
        [0, 11.4],
      ],
      0,
      21,
      0,
      { m: [0.5, 0, 0, 0] },
    );
    const s = new T.Shape();
    for (let i = 0; i < 10; i++)
      s[i ? 'lineTo' : 'moveTo'](
        Math.sin(i * 0.6283) * (i % 2 ? 0.75 : 1.7),
        Math.cos(i * 0.6283) * (i % 2 ? 0.75 : 1.7),
      );
    K.put(
      new T.ExtrudeGeometry(s, {
        depth: 0.3,
        bevelEnabled: true,
        bevelSize: 0.12,
        bevelThickness: 0.2,
        bevelSegments: 2,
      }),
      GOLD,
      0,
      33.4,
      -0.15,
      GL,
    );
  },
  // columns before the door of a great house
  portico(K) {
    K.box(STONE, 0, 0.4, 1.6, 24, 0.8, 6, 0.25).box(STONE, 0, 0.9, 1.2, 22.6, 0.6, 4.6, 0.2);
    for (let i = 0; i < 6; i++)
      K.lathe(
        PALE,
        [
          [0, 0],
          [1.15, 0],
          [1.15, 0.4],
          [0.85, 0.7],
          [0.78, 5],
          [0.7, 13],
          [1.1, 13.6],
          [1.1, 14],
          [0, 14],
        ],
        -9.5 + i * 3.8,
        1.1,
        2,
      );
    K.box(PALE, 0, 15.8, 1.4, 23, 1.6, 4.4, 0.35);
    K.put(
      new T.ExtrudeGeometry(
        new T.Shape(
          [
            [-11.6, 0],
            [11.6, 0],
            [0, 4.4],
          ].map((p) => new T.Vector2(...p)),
        ),
        { depth: 3.6, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 2 },
      ),
      '#e8d6b2',
      0,
      16.9,
      -0.4,
    ).ball(GOLD, 0, 18.6, 3.7, 0.9, { q: [1, 1, 0.3], ...GL });
  },
  // a dome of glass over what lies below the square
  dome(K) {
    K.lathe(
      '#8fb3bf',
      [
        [0, 4.6],
        [3, 4.4],
        [6, 3],
        [7.4, 1],
        [7.5, 0],
      ].reverse(),
      0,
      0.3,
      0,
      SHINE,
    ).ring(PALE, 0, 0.35, 0, 7.6, 0.45);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      K.tube(
        PALE,
        [
          [Math.cos(a) * 7.5, 0.4, Math.sin(a) * 7.5],
          [Math.cos(a) * 6.1, 3.3, Math.sin(a) * 6.1],
          [Math.cos(a) * 3, 4.75, Math.sin(a) * 3],
          [0, 4.95, 0],
        ],
        0.17,
      );
    }
    K.ball(GOLD, 0, 5.1, 0, 0.45, GL);
  },
  gate(K) {
    for (const s of [-1, 1])
      K.box(PALE, s * 4.2, 4.5, 0, 3.6, 9, 5, 0.4).box(STONE, s * 4.2, 0.5, 0, 4.2, 1, 5.6, 0.25);
    K.put(new T.TorusGeometry(2.9, 0.75, 8, 20, Math.PI).scale(1, 1, 3), PALE, 0, 6, 0).box(
      PALE,
      0,
      10,
      0,
      12.6,
      2.4,
      5.4,
      0.4,
    );
    K.lathe(
      '#5f8f6a',
      [
        [0, 0],
        [3.4, 0],
        [3.1, 1.6],
        [1.4, 3],
        [0.6, 3.6],
        [0, 4],
      ],
      0,
      11.2,
      0,
    )
      .lathe(
        GOLD,
        [
          [0, 0],
          [0.7, 0],
          [0.5, 1.3],
          [0.35, 2],
          [0, 2.4],
        ],
        0,
        15,
        0,
        GL,
      )
      .ball('#f3cda4', 0, 17.7, 0, 0.42);
    for (const s of [-1, 1]) K.ball(GOLD, s * 0.9, 16.6, -0.2, 1, { q: [0.8, 0.9, 0.16], rz: -s * 0.5, ...GL });
  },
  fountain(K) {
    K.lathe(
      STONE,
      [
        [0, 0.2],
        [5.4, 0.2],
        [5.5, 1],
        [6, 1.1],
        [6.2, 0.5],
        [6.2, 0],
        [0, 0],
      ].reverse(),
      0,
      0,
      0,
    ).lathe(
      '#7fb4c4',
      [
        [0, 0],
        [5.4, 0],
        [0, 0.05],
      ],
      0,
      0.75,
      0,
      SHINE,
    );
    K.lathe(
      STONE,
      [
        [0, 0],
        [1, 0],
        [0.5, 1.6],
        [2.4, 2.4],
        [2.5, 2.7],
        [0, 2.5],
      ],
      0,
      0.6,
      0,
    );
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      K.tube(
        '#d3ebee',
        [
          [0, 3.2, 0],
          [Math.cos(a) * 1.2, 5, Math.sin(a) * 1.2],
          [Math.cos(a) * 2.9, 3.6, Math.sin(a) * 2.9],
          [Math.cos(a) * 3.6, 0.9, Math.sin(a) * 3.6],
        ],
        0.15,
        SHINE,
      );
      K.ball('#e6f4f4', Math.cos(a) * 3.6, 0.85, Math.sin(a) * 3.6, 0.42, { q: [1, 0.5, 1], n: 8 });
    }
  },
  // a round bed of flowers in rings
  flowers(K) {
    K.lathe(
      STONE,
      [
        [0, 0.3],
        [4.4, 0.3],
        [4.6, 0.75],
        [5, 0.7],
        [5.1, 0],
        [0, 0],
      ].reverse(),
      0,
      0,
      0,
    ).lathe(
      '#6f9444',
      [
        [4.4, 0],
        [3.4, 0.5],
        [0, 0.9],
      ],
      0,
      0.5,
      0,
    );
    ['#d8503e', '#f0c23a', '#fff3e0', '#d86a9a'].forEach((c, i) => {
      const r = 3.9 - i * 1.05,
        n = Math.max(3, Math.round(r * 5));
      for (let k = 0; k < n; k++)
        K.ball(c, Math.cos((k / n) * 6.283) * r, 0.98 + i * 0.16, Math.sin((k / n) * 6.283) * r, 0.36, {
          n: 7,
          q: [1, 0.75, 1],
        }).ball('#f4d060', Math.cos((k / n) * 6.283) * r, 1.24 + i * 0.16, Math.sin((k / n) * 6.283) * r, 0.12, {
          n: 5,
        });
    });
  },
  // a stall that sells coffee
  kiosk(K) {
    K.box('#4f8a86', 0, 1.6, 0, 4, 3.2, 3, 0.35)
      .box('#ffdf9a', 0, 2, 1.45, 2.8, 1.3, 0.3, 0.12, { m: [0.3, 0.35, 0, 0] })
      .box('#8a5c38', 0, 1.25, 1.75, 3.2, 0.2, 0.8, 0.08);
    for (let i = 0; i < 7; i++)
      K.box(i % 2 ? '#f4e8d0' : '#d8503e', -1.95 + i * 0.65, 3.25, 1.3, 0.66, 0.2, 2, 0.09, { rx: 0.3 }).ball(
        i % 2 ? '#f4e8d0' : '#d8503e',
        -1.95 + i * 0.65,
        2.92,
        2.24,
        0.33,
        { q: [1, 0.8, 0.3], n: 10 },
      );
    K.box('#3f6f6c', 0, 3.35, -0.2, 4.4, 0.4, 3.2, 0.18)
      .lathe(
        '#fff3e0',
        [
          [0, 0],
          [0.55, 0],
          [0.75, 1.1],
          [0, 1.1],
        ],
        0,
        3.6,
        -0.3,
      )
      .lathe(
        '#8a5c38',
        [
          [0, 0],
          [0.8, 0],
          [0.8, 0.2],
          [0, 0.35],
        ],
        0,
        4.65,
        -0.3,
      );
    for (const s of [-1, 1])
      K.lathe(
        '#fff3e0',
        [
          [0, 0],
          [0.13, 0],
          [0.18, 0.3],
          [0, 0.3],
        ],
        s * 0.7,
        1.35,
        1.9,
      );
  },
  bench(K) {
    for (let i = 0; i < 3; i++)
      K.box('#b07a48', 0, 0.75, -0.3 + i * 0.32, 3, 0.16, 0.27, 0.07).box(
        '#b07a48',
        0,
        1.15 + i * 0.32,
        -0.55 - i * 0.07,
        3,
        0.26,
        0.14,
        0.06,
      );
    for (const s of [-1, 1]) K.box('#40464a', s * 1.2, 0.36, 0, 0.2, 0.72, 0.9, 0.08);
  },
  // a white and blue church with domes of gold
  church(K) {
    K.box('#8fb4cf', 0, 9, 0, 30, 18, 24, 0.8).box(PALE, 0, 18, 0, 31.5, 1, 25.5, 0.4);
    for (let x = -12; x <= 12; x += 6)
      for (const s of [-1, 1])
        K.box(PALE, x, 9, s * 12.1, 2, 9, 0.6, 0.25).box('#4f6472', x, 9, s * 12.3, 1.3, 8, 0.6, 0.2, SHINE);
    for (const [x, z, k, h] of [
      [0, 0, 1.6, 9],
      [-10, 7, 0.95, 5],
      [10, 7, 0.95, 5],
      [-10, -7, 0.95, 5],
      [10, -7, 0.95, 5],
    ]) {
      K.lathe(
        PALE,
        [
          [0, 0],
          [1.75 * k, 0],
          [1.75 * k, h * 0.5],
          [1.75 * k, h],
          [0, h],
        ],
        x,
        18,
        z,
      ).lathe(
        GOLD,
        ONION.map((p) => [p[0] * k, p[1] * k]),
        x,
        18 + h,
        z,
        GL,
      );
      K.roll(GOLD, [x, 18 + h + 6.2 * k, z], [x, 18 + h + 8.6 * k, z], 0.16, GL).box(
        GOLD,
        x,
        18 + h + 7.7 * k,
        z,
        1.5,
        0.26,
        0.26,
        0.1,
        GL,
      );
    }
  },
  flag(K) {
    K.lathe(
      '#d8d2c6',
      [
        [0, 0],
        [0.4, 0],
        [0.16, 0.6],
        [0.12, 13],
        [0, 13.2],
      ],
      0,
      0,
      0,
    ).ball(GOLD, 0, 13.4, 0, 0.3, GL);
    for (const [c, y] of [
      ['#3f7ac0', 11.7],
      ['#f0c93a', 9.9],
    ])
      for (let i = 0; i < 6; i++)
        K.box(c, 0.62 + i * 0.92, y - i * 0.05, Math.sin(i * 1.1) * 0.28, 1.05, 1.82, 0.16, 0.07, {
          ry: -Math.cos(i * 1.1) * 0.32,
        });
  },
};
// what a drone can hit of each: boxes [x, y of the middle, z, wide, high, deep]
const HARD = {
  column: [
    [0, 1.4, 0, 16, 2.8, 16],
    [0, 7, 0, 8, 11, 8],
    [0, 30, 0, 3, 36, 3],
    [0, 54, 0, 3, 11, 3],
  ],
  clock: [
    [0, 11, 0, 8, 22, 8],
    [0, 25, 0, 2.5, 9, 2.5],
  ],
  star: [
    [0, 4, 0, 13, 8, 10],
    [0, 11, 0, 9.5, 7, 8],
    [0, 18, 0, 6.4, 6, 5],
    [0, 28, 0, 1.2, 14, 1.2],
  ],
  portico: [[0, 16.5, 1.4, 23, 3, 4.4], ...[0, 1, 2, 3, 4, 5].map((i) => [-9.5 + i * 3.8, 7.5, 2, 1.6, 14, 1.6])],
  dome: [[0, 2.2, 0, 11, 4.4, 11]],
  gate: [
    [-4.2, 4.5, 0, 3.6, 9, 5],
    [4.2, 4.5, 0, 3.6, 9, 5],
    [0, 10.5, 0, 12.6, 3, 5.4],
  ],
  fountain: [[0, 0.6, 0, 11, 1.2, 11]],
  church: [
    [0, 9, 0, 30, 18, 24],
    [0, 26, 0, 6, 16, 6],
  ],
  flag: [[0, 6.5, 0, 0.3, 13, 0.3]],
  flowers: [[0, 0.5, 0, 9, 1, 9]],
  kiosk: [[0, 1.8, 0, 4.2, 3.6, 3.2]],
  bench: [[0, 0.8, -0.2, 3, 1.6, 1]],
};
function marks(l) {
  const K = kit(0.55);
  for (const [kind, x, z, turn, y, size] of l)
    if (KINDS[kind]) K.at(x, y, z, (turn * Math.PI) / 180, size, () => KINDS[kind](K));
  const o = new T.Mesh(K.done(0), clay({ size: 0.3, deep: 0.7, thing: 1 }));
  o.castShadow = o.receiveShadow = true;
  o.customDepthMaterial = deep;
  o.userData.air = true;
  return o;
}

export { HARD, marks };
