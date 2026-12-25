// How the Crater Ring looks: the road with its walls, the crater, the tunnel, the tower, the start, the coins and the cars. What it is, karting.js says.
// Everything that stands still is a handful of meshes with the colours in their corners, so that the place costs a page that only looks at the world very little.
(function () {
  'use strict';
  window.MMArena = function ({ T, scene, gl, body, say }) {
    const W = window.MMRibbon,
      KART = window.MMKarting,
      { TUNNEL, GAP, LEFT, RIGHT, CUT } = W,
      { CX, CZ, BED, LAKE, ROOF } = KART,
      K = KART.road(),
      R = K.main,
      HALF = 64,
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
      cols = new Map();
    const col = (c, k = 1) => {
        let q = cols.get(c);
        if (!q) cols.set(c, (q = new T.Color(c).convertSRGBToLinear()));
        return [q.r * k, q.g * k, q.b * k];
      },
      group = new T.Group();
    group.visible = false;
    scene.add(group);

    // ---------- triangles with a colour ----------
    const heap = () => ({ p: [], c: [] });
    function quad(h, a, b, c, d, k) {
      h.p.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i < 6; i++) h.c.push(...k);
    }
    function tri(h, a, b, c, k) {
      h.p.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) h.c.push(...k);
    }
    // a box that may be turned around the upright axis: the middle of its floor and its sizes
    function block(h, x, y, z, w, t, d, turn, k) {
      const s = Math.sin(turn),
        c = Math.cos(turn),
        at = (u, v, q) => [x + u * c - q * s, y + v, z + u * s + q * c],
        X = w / 2,
        Z = d / 2,
        P = [
          [-X, -Z],
          [X, -Z],
          [X, Z],
          [-X, Z],
        ],
        lo = P.map((e) => at(e[0], 0, e[1])),
        hi = P.map((e) => at(e[0], t, e[1])),
        dim = k.map((v) => v * 0.82);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(h, lo[j], lo[i], hi[i], hi[j], i % 2 ? dim : k);
      }
      quad(h, hi[3], hi[2], hi[1], hi[0], k);
      quad(h, lo[0], lo[1], lo[2], lo[3], dim);
    }
    // a round thing: rings of [radius, height]
    function round(h, x, z, rings, n, paint) {
      for (let q = 0; q + 1 < rings.length; q++)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            b = ((i + 1) / n) * Math.PI * 2,
            [r0, y0] = rings[q],
            [r1, y1] = rings[q + 1],
            at = (r, t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
          quad(h, at(r0, b, y0), at(r0, a, y0), at(r1, a, y1), at(r1, b, y1), paint(q, i));
        }
    }
    const geo = (h) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(h.p), 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(h.c), 3));
      g.computeVertexNormals();
      return g;
    };
    const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      bright = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      add = (h, mat, shade) => {
        const m = new T.Mesh(geo(h), mat);
        m.castShadow = !!shade;
        m.receiveShadow = mat !== bright;
        group.add(m);
        return m;
      };

    // ---------- all that stands still ----------
    const movers = [],
      signs = [];
    let built = false,
      water = null,
      hoops = null,
      aim = null,
      coins = null,
      wheel = null;
    function build() {
      built = true;
      const road = heap(),
        earth = heap(),
        dark = heap(),
        shine = heap(),
        A = {},
        B = {};
      // a place beside the middle of the road and over it
      const at = (Q, s, lat, up, o) => {
        Q.at(s, lat, o);
        return [o.x, o.y + (up || 0), o.z];
      };
      // how light it is in the tunnel: a lamp every fourteen metres, each a little more towards another colour
      const lamp = (s) => {
          const d = Math.abs((((s % 14) + 14) % 14) - 7) / 7;
          return 0.34 + 0.66 * Math.pow(1 - d, 1.6);
        },
        tint = (s) => {
          const k = clamp((s - K.dark[0] + K.dark[1]) / (K.dark[1] * 2), 0, 1),
            l = [
              [0.25, 0.85, 1],
              [0.55, 0.45, 1],
              [1, 0.45, 0.7],
              [1, 0.72, 0.3],
            ],
            f = k * 2.999,
            i = Math.floor(f);
          return l[i].map((v, n) => v + (l[i + 1][n] - v) * (f - i));
        };
      for (const Q of K.ways)
        for (let s = 0; s < Q.len - 0.01; s += 2) {
          const e = Math.min(s + 2, Q.len - (Q.closed ? 0 : 0.01));
          Q.at(s, 0, A);
          Q.at(e, 0, B);
          const fl = A.fl,
            n = Math.round(s / 2);
          if (fl & GAP || (Q.at(e, 0, B).fl & GAP && !(fl & GAP) && s + 1 > Q.len)) continue;
          const h0 = A.hw,
            h1 = B.hw,
            in0 = fl & TUNNEL,
            h = in0 ? dark : road,
            plank = Q === K.cut,
            light = in0 ? tint(s).map((v) => v * 0.5 + 0.5) : [1, 1, 1],
            b0 = in0 ? lamp(s) : 1,
            shade = (c, k = 1) => col(c, k * b0).map((v, i) => v * light[i]);
          const strip = (l0, l1, m0, m1, up, c) =>
              quad(h, at(Q, s, l0, up, {}), at(Q, s, l1, up, {}), at(Q, e, m1, up, {}), at(Q, e, m0, up, {}), c),
            tar = plank ? (n % 2 ? '#c08a4e' : '#b07a40') : n % 2 ? '#50545e' : '#4b4f59',
            kerb = plank ? '#ffb02e' : n % 2 ? '#f4f1ea' : '#d8412f',
            w = plank ? 0.22 : 0.55;
          strip(-h0 + w, h0 - w, -h1 + w, h1 - w, 0, shade(tar));
          strip(-h0, -h0 + w, -h1, -h1 + w, 0.02, shade(kerb));
          strip(h0 - w, h0, h1 - w, h1, 0.02, shade(kerb));
          if (!plank && n % 4 < 2) strip(-0.09, 0.09, -0.09, 0.09, 0.03, shade('#e9e6df'));
          if (in0) {
            // the tunnel: walls and a round roof
            const N = 7,
              arch = (q, S, hw) => {
                const t = (q / N) * Math.PI;
                return at(Q, S, -Math.cos(t) * (hw + 0.35), Math.pow(Math.sin(t), 0.62) * ROOF, {});
              };
            for (let q = 0; q < N; q++) {
              const c = col(
                q === 0 || q === N - 1 ? '#7d6a86' : n % 2 ? '#5c4a6e' : '#54436a',
                b0 * (0.75 + 0.25 * Math.sin(((q + 0.5) / N) * Math.PI)),
              ).map((v, i) => v * light[i]);
              quad(dark, arch(q, s, h0), arch(q + 1, s, h0), arch(q + 1, e, h1), arch(q, e, h1), c);
            }
            if (n % 7 === 3) {
              const t = tint(s);
              quad(
                shine,
                at(Q, s, -1, ROOF - 0.25, {}),
                at(Q, s, 1, ROOF - 0.25, {}),
                at(Q, e, 1, ROOF - 0.25, {}),
                at(Q, e, -1, ROOF - 0.25, {}),
                t.map((v) => v * 0.9 + 0.1),
              );
            }
            if (n % 5 === 1)
              for (const q of [-1, 1]) {
                const p = at(Q, s, (h0 + 0.05) * q, 0, {}),
                  t = tint(s + 9),
                  z = 0.5 + W.hash(n, q + 5) * 0.7;
                for (let i = 0; i < 3; i++) {
                  const a = i * 2.1 + n,
                    x1 = p[0] + Math.cos(a) * 0.35,
                    z1 = p[2] + Math.sin(a) * 0.35,
                    x2 = p[0] + Math.cos(a + 2.1) * 0.35,
                    z2 = p[2] + Math.sin(a + 2.1) * 0.35;
                  tri(
                    shine,
                    [x1, p[1], z1],
                    [x2, p[1], z2],
                    [p[0], p[1] + z, p[2]],
                    t.map((v) => v * (0.6 + i * 0.2)),
                  );
                }
              }
            continue;
          }
          const air = A.y > 0.4 || plank;
          if (air) {
            const c = col(plank ? '#8a5a2b' : '#c9ccd3'),
              u = -0.5;
            quad(road, at(Q, s, -h0, 0, {}), at(Q, s, -h0, u, {}), at(Q, e, -h1, u, {}), at(Q, e, -h1, 0, {}), c);
            quad(road, at(Q, s, h0, u, {}), at(Q, s, h0, 0, {}), at(Q, e, h1, 0, {}), at(Q, e, h1, u, {}), c);
            quad(
              road,
              at(Q, s, -h0, u, {}),
              at(Q, s, h0, u, {}),
              at(Q, e, h1, u, {}),
              at(Q, e, -h1, u, {}),
              col('#8f949e'),
            );
          }
          if (fl & CUT) {
            for (const q of [-1, 1]) {
              const a = at(Q, s, (h0 + 0.3) * q, 0, {}),
                b = at(Q, e, (h1 + 0.3) * q, 0, {});
              quad(earth, a, b, [b[0], 0.02, b[2]], [a[0], 0.02, a[2]], col(n % 2 ? '#a9683c' : '#b27243'));
            }
            continue;
          }
          // the walls beside the road, in two colours, another pair for every part of the way
          if (!plank)
            for (const q of [-1, 1]) {
              if (fl & (q < 0 ? LEFT : RIGHT)) continue;
              const c = Math.floor(n / 2) % 2 ? '#f6f3ec' : A.y < -0.4 ? '#e4572e' : A.y > 0.4 ? '#2f7dd1' : '#2a9d6f',
                k = (l, S, hw, up) => at(Q, S, (hw + l) * q, up, {});
              quad(road, k(0, s, h0, 0), k(0, e, h1, 0), k(0, e, h1, 0.8), k(0, s, h0, 0.8), col(c, 0.92));
              quad(road, k(0, s, h0, 0.8), k(0, e, h1, 0.8), k(0.3, e, h1, 0.8), k(0.3, s, h0, 0.8), col(c));
              quad(
                road,
                k(0.3, s, h0, air ? -0.5 : 0),
                k(0.3, e, h1, air ? -0.5 : 0),
                k(0.3, e, h1, 0.8),
                k(0.3, s, h0, 0.8),
                col(c, 0.85),
              );
            }
          // yellow boards with an arrow outside the sharp bends
          if (!plank && n % 4 === 0 && Math.abs(A.k) > 0.055) {
            const q = A.k > 0 ? -1 : 1,
              d = q * (h0 + 0.55),
              up = 1,
              x = -q * 0.75,
              f = (l, y, z = 0) => {
                const p = at(Q, s, d + l, up + y, {});
                return [p[0] - Math.sin(A.yaw) * z, p[1], p[2] + Math.cos(A.yaw) * z];
              };
            quad(road, f(-0.8, 0), f(0.8, 0), f(0.8, 1), f(-0.8, 1), col('#ffd23f'));
            quad(
              road,
              f(-x * 0.5, 0.08, 0.04),
              f(-x * 0.05, 0.08, 0.04),
              f(x * 0.6, 0.5, 0.04),
              f(x * 0.15, 0.5, 0.04),
              col('#23262e'),
            );
            quad(
              road,
              f(x * 0.15, 0.5, 0.04),
              f(x * 0.6, 0.5, 0.04),
              f(-x * 0.05, 0.92, 0.04),
              f(-x * 0.5, 0.92, 0.04),
              col('#23262e'),
            );
          }
          // pillars, where no other floor is in the way
          if (A.y > 2.5 && n % 7 === 0) {
            const F = {};
            let free = true;
            for (const V of K.ways)
              for (let i = 0; i < V.n && free; i += 2)
                if (V.y[i] < A.y - 3 && Math.hypot(V.x[i] - A.x, V.z[i] - A.z) < V.hw[i] + 1.4) free = false;
            if (free) {
              const g = KART.bowl(A.x - CX, A.z - CZ),
                low = g === null ? 0 : g;
              block(road, A.x, low, A.z, 1.1, A.y - 0.5 - low, 1.1, A.yaw, col('#b9bdc6'));
              block(road, A.x, A.y - 1.1, A.z, h0 * 1.5, 0.6, 1.3, A.yaw, col('#a4a9b3'));
            }
            void F;
          }
        }
      // the line of the start: black and white squares
      for (let q = 0; q < 2; q++)
        for (let i = 0; i < 10; i++)
          quad(
            road,
            at(R, q * 0.9, -5 + i, 0.05, {}),
            at(R, q * 0.9, -4 + i, 0.05, {}),
            at(R, q * 0.9 + 0.9, -4 + i, 0.05, {}),
            at(R, q * 0.9 + 0.9, -5 + i, 0.05, {}),
            col((i + q) % 2 ? '#17191e' : '#ffffff'),
          );
      for (const g of K.slots) {
        const s = -g.back - 0.9;
        quad(
          road,
          at(R, s + 1.9, g.lat - 0.9, 0.04, {}),
          at(R, s + 1.9, g.lat + 0.9, 0.04, {}),
          at(R, s + 2.05, g.lat + 0.9, 0.04, {}),
          at(R, s + 2.05, g.lat - 0.9, 0.04, {}),
          col('#ffffff'),
        );
      }
      // the lip of the jump: arrows that say: go
      const lip = [...R.fl.keys()].find((i) => R.fl[i] & GAP) * R.step;
      for (const q of [14, 10.5, 7])
        for (const m of [-1, 1]) {
          const f = (l, s) => at(R, lip - q + s, l * m, 0.05, {});
          quad(road, f(0, 1.4), f(0, 2.6), f(2.4, 0.9), f(2.4, -0.3), col('#ffd23f'));
        }

      // the crater, in steps, with the colours of deep earth; where the road goes into the rock its wall stays open
      const LAYER = ['#c9924f', '#bd7a42', '#a8603c', '#8f4c44', '#734254', '#5a3a60', '#46336a'],
        N = 120,
        DR = 0.75,
        M = Math.ceil(44 / DR),
        y = [],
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
      const spot = (j, i, Y) => {
        const a = ((i % N) / N) * Math.PI * 2,
          r = Math.min(44, j * DR);
        return [CX + BED.x + r * Math.cos(a), Y, CZ + BED.z + r * Math.sin(a)];
      };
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
      // the mouths of the tunnel: a ring of stone where one drives in, a flat stone over the place where the light begins again
      {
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
      add(road, lit, true);
      add(earth, lit);
      add(dark, bright);
      add(shine, bright);

      // the meadow around, with a hole for the crater and one for the way up. One picture for all of it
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
      const field = new T.Mesh(g, new T.MeshLambertMaterial({ map: meadow() }));
      field.receiveShadow = true;
      field.position.y = -0.06;
      group.add(field); // a little lower than the asphalt, so that they never flicker through each other
      water = new T.Mesh(
        new T.CircleGeometry(19, 40),
        new T.MeshBasicMaterial({ color: new T.Color('#25c4c9').convertSRGBToLinear() }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(CX + BED.x, LAKE + 0.35, CZ + BED.z);
      group.add(water);
      things();
      hoops = frames(KART.track().gates);
      aim = next1();
      group.add(hoops, aim);
      coins = purse();
      movers.push((t) => {
        water.position.y = LAKE + 0.35 + Math.sin(t * 0.8) * 0.06;
      });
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

    // ---------- the tower, the start, the flags, the balloon ----------
    function things() {
      const h = heap(),
        g = heap(),
        put = (look, x, y, z) => {
          const b = body(look);
          b.position.set(x, y, z);
          group.add(b);
        };
      round(
        h,
        CX + 40,
        CZ - 40,
        [
          [3.6, 0],
          [3.2, 1.2],
          [2.5, 1.2],
          [2.4, 6],
          [2.9, 6.4],
          [2.9, 7],
          [2.3, 7.2],
          [2.2, 12],
          [2.7, 12.4],
          [2.7, 13],
          [2.1, 13.2],
          [2, 19],
          [2.5, 19.4],
          [2.5, 20],
          [1.9, 20.2],
          [1.9, 26],
          [4.2, 27.5],
          [4.2, 28.1],
          [3.4, 28.1],
          [3.4, 31],
          [4.4, 31],
          [0, 36],
        ],
        14,
        (q, i) =>
          q === 18 || q === 17
            ? col('#9fe3ff')
            : q >= 19
              ? col(i % 2 ? '#d8412f' : '#f6f3ec')
              : [4, 5, 9, 10, 14, 15].includes(q)
                ? col('#ffd23f')
                : col(((q % 3) + (i >> 1)) % 2 ? '#f6f3ec' : '#e4572e'),
      );
      const pole = (x, z, y0, t, c) => {
        block(h, CX + x, y0, CZ + z, 0.14, t, 0.14, 0, col('#e9ecf1'));
        const f = new T.Mesh(
          flagG(),
          new T.MeshLambertMaterial({ color: new T.Color(c).convertSRGBToLinear(), side: T.DoubleSide }),
        );
        f.position.set(CX + x, y0 + t - 0.7, CZ + z);
        f.rotation.y = -0.5;
        group.add(f);
        movers.push((q) => {
          f.rotation.y = -0.5 + Math.sin(q * 1.7 + x) * 0.22;
          f.scale.x = 1 + Math.sin(q * 3.1 + z) * 0.06;
        });
      };
      pole(40, -40, 36, 4, '#ffd23f');
      [
        ['#d8412f', -50, -26],
        ['#ffd23f', -50, 26],
        ['#2f7dd1', -37, -26],
        ['#2a9d6f', -37, 26],
      ].forEach(([c, x, z]) => pole(x, z, 0, 7, c));
      // the arch of the start, tents, tyres and lamps
      put(
        [
          [-6, 0, 0, 0.9, 6.4, 0.9, '#23262e'],
          [6, 0, 0, 0.9, 6.4, 0.9, '#23262e'],
          [0, 6, 0, 13.4, 2, 1, '#d8412f'],
          [0, 6.2, 0, 12, 1.6, 1.06, '#fff3c0', 'words', say('raBoard')],
          [0, 8, 0, 13.4, 0.3, 1.1, '#ffd23f'],
          ...Array.from({ length: 14 }, (_, i) => [
            -6.24 + i * 0.96,
            5.6,
            0,
            0.96,
            0.4,
            1.02,
            i % 2 ? '#17191e' : '#ffffff',
          ]),
        ],
        CX - 56,
        0,
        CZ + 18,
      );
      const tent = (x, z, c) => {
        block(h, CX + x, 0, CZ + z, 4, 2.2, 3.4, 0, col('#f6f3ec'));
        const t = [CX + x, 4, CZ + z],
          p = [
            [-2.3, -2],
            [2.3, -2],
            [2.3, 2],
            [-2.3, 2],
          ].map((e) => [CX + x + e[0], 2.2, CZ + z + e[1]]);
        p.forEach((e, i) => tri(h, p[(i + 1) % 4], e, t, col(i % 2 ? c : '#f6f3ec')));
      };
      tent(-34, -14, '#2f7dd1');
      tent(-34, -7, '#d8412f');
      tent(-34, 0, '#2a9d6f');
      const tyres = (x, z) => {
        for (let i = 0; i < 3; i++)
          round(
            h,
            CX + x,
            CZ + z,
            [
              [0, i * 0.32],
              [0.5, i * 0.32],
              [0.55, i * 0.32 + 0.16],
              [0.5, i * 0.32 + 0.3],
              [0, i * 0.32 + 0.3],
            ],
            9,
            () => col(i === 1 ? '#f4f1ea' : '#23262e'),
          );
      };
      for (const [x, z] of [
        [-50.4, 12],
        [-50.4, 10.8],
        [-50.4, -12],
        [-50.4, -10.8],
        [-61.7, 30],
        [-61.7, -30],
      ])
        tyres(x, z);
      for (let q = -20; q <= 20; q += 10) {
        block(h, CX - 36.6, 0, CZ + q, 0.2, 5, 0.2, 0, col('#5b6673'));
        block(g, CX - 37, 4.9, CZ + q, 1, 0.2, 0.5, 0, col('#fff3c0'));
      }
      // trees at the border, where no road goes
      const tree = (x, z, k) => {
        block(h, CX + x, 0, CZ + z, 0.5 * k, 1.3 * k, 0.5 * k, 0, col('#7a5230'));
        block(h, CX + x, 1.2 * k, CZ + z, 2.6 * k, 1.1 * k, 2.6 * k, 0, col('#4c8a3c'));
        block(h, CX + x, 2.3 * k, CZ + z, 1.9 * k, k, 1.9 * k, 0.3, col('#589a45'));
        block(h, CX + x, 3.2 * k, CZ + z, k, 0.9 * k, k, 0, col('#66aa50'));
      };
      for (let i = 0; i < 90; i++) {
        const x = (W.hash(i, 3) * 2 - 1) * 59,
          z = (W.hash(i, 8) * 2 - 1) * 59;
        if (Math.hypot(x - BED.x, z - BED.z) < 47 || (x > -51 && x < -31 && Math.abs(z) < 28)) continue;
        let ok = true;
        for (const V of K.ways)
          for (let q = 0; q < V.n && ok; q += 2)
            if (Math.hypot(V.x[q] - CX - x, V.z[q] - CZ - z) < V.hw[q] + 2.4 && V.y[q] > -8) ok = false;
        if (ok) tree(x, z, 0.9 + W.hash(i, 5) * 0.7);
      }
      // a balloon that hangs over the crater and is seen from far away
      const b = heap(),
        S = 12;
      round(
        b,
        0,
        0,
        Array.from({ length: 9 }, (_, i) => {
          const t = (i / 8) * Math.PI * 0.86;
          return [Math.max(0.01, Math.sin(Math.PI - t) * 5 * (i > 6 ? 1.05 : 1)), Math.cos(t) * 5.6];
        }),
        S,
        (q, i) => col(q === 3 || q === 4 ? '#fffdf7' : ['#d8412f', '#ffd23f', '#2f7dd1'][i % 3]),
      );
      block(b, 0, -9, 0, 1.6, 1.2, 1.6, 0, col('#a9743f'));
      for (const [x, z] of [
        [-0.7, -0.7],
        [0.7, -0.7],
        [-0.7, 0.7],
        [0.7, 0.7],
      ])
        block(b, x, -7.8, z, 0.07, 3.4, 0.07, 0, col('#6f5337'));
      const ball = new T.Mesh(geo(b), lit);
      ball.castShadow = true;
      group.add(ball);
      movers.push((t) => {
        ball.position.set(
          CX - 14 + Math.sin(t * 0.07) * 6,
          46 + Math.sin(t * 0.5) * 0.8,
          CZ + 14 + Math.cos(t * 0.09) * 6,
        );
        ball.rotation.y = t * 0.05;
      });
      add(h, lit, true);
      add(g, bright);
    }
    let fg = null;
    const flagG = () =>
      fg ||
      (fg = (() => {
        const s = new T.BufferGeometry();
        s.setAttribute(
          'position',
          new T.BufferAttribute(new Float32Array([0, 0.7, 0, 2.2, 0.35, 0.1, 0, -0.35, 0]), 3),
        );
        s.computeVertexNormals();
        return s;
      })());
    // the gates for the drones: frames of light, seen only by those who fly
    function frames(l) {
      const h = heap();
      for (const q of l) {
        const t = (q.turn * Math.PI) / 180,
          s = q.size / 2,
          w = 0.28,
          c = col('#6fe3ff');
        for (const [x, y, a, b] of [
          [-s, -s, w, q.size],
          [s, -s, w, q.size],
        ])
          block(h, q.x + Math.cos(t) * x, q.y + y, q.z + Math.sin(t) * x, a, b, w, t, c);
        for (const y of [-s, s]) block(h, q.x, q.y + y - 0.14, q.z, q.size, w, w, t, c);
      }
      const m = new T.Mesh(geo(h), bright);
      m.visible = false;
      return m;
    }

    // the gate that a drone has to pass next shines yellow over the blue ones
    function next1() {
      const h = heap(),
        c = col('#ffe14d');
      for (const x of [-0.5, 0.5]) block(h, x, -0.5, 0, 0.1, 1, 0.5, 0, c);
      for (const y of [-0.55, 0.45]) block(h, 0, y, 0, 1.1, 0.1, 0.5, 0, c);
      const m = new T.Mesh(geo(h), bright);
      m.visible = false;
      return m;
    }

    // ---------- coins ----------
    const m4 = new T.Matrix4(),
      q4 = new T.Quaternion(),
      v4 = new T.Vector3(),
      one = new T.Vector3(1, 1, 1),
      up = new T.Vector3(0, 1, 0),
      gone = new Map();
    function purse() {
      return [
        ['#e39a4f', 0.5],
        ['#eef3f8', 0.62],
      ].map(([c, r]) => {
        const g = new T.CylinderGeometry(r, r, r * 0.24, 18);
        g.rotateX(Math.PI / 2);
        const k = new T.Color(c).convertSRGBToLinear(),
          m = new T.InstancedMesh(
            g,
            new T.MeshLambertMaterial({ color: k, emissive: k.clone().multiplyScalar(0.45) }),
            K.coins.length,
          );
        m.count = 0;
        m.frustumCulled = false;
        group.add(m);
        return m;
      });
    }
    function shine1(now, eye) {
      const n = [0, 0],
        a = now / 620;
      K.coins.forEach((c, i) => {
        if (
          (gone.get(i) || 0) > now ||
          (Math.abs(c[0] - eye.x) < 3.2 && Math.abs(c[2] - eye.z) < 3.2 && Math.abs(c[1] - eye.y) < 3)
        )
          return;
        q4.setFromAxisAngle(up, a + i * 0.4);
        coins[c[3]].setMatrixAt(
          n[c[3]]++,
          m4.compose(v4.set(c[0], c[1] + Math.sin(a * 1.6 + i) * 0.08, c[2]), q4, one),
        );
      });
      coins.forEach((m, i) => {
        m.count = n[i];
        m.instanceMatrix.needsUpdate = true;
      });
    }

    // ---------- the cars ----------
    const tyre = () =>
      wheel ||
      (wheel = (() => {
        const h = heap(),
          n = 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            b = ((i + 1) / n) * Math.PI * 2,
            p = (t, r, x) => [x, Math.sin(t) * r, Math.cos(t) * r];
          quad(h, p(a, 1, -0.5), p(b, 1, -0.5), p(b, 1, 0.5), p(a, 1, 0.5), col('#1a1c21'));
          for (const x of [-0.5, 0.5]) {
            quad(h, p(a, 0.55, x), p(b, 0.55, x), p(b, 1, x), p(a, 1, x), col('#23262e'));
            tri(h, p(a, 0.55, x), p(b, 0.55, x), [x, 0, 0], col(i % 4 < 2 ? '#e9ecf1' : '#8b93a1'));
          }
        }
        return geo(h);
      })());
    const base = (c, c2) => [
      [0, 0.14, 0.05, 0.92, 0.14, 1.75, '#23262e'],
      [0, 0.2, -0.72, 0.62, 0.2, 0.75, c],
      [0, 0.2, -1.12, 1.24, 0.12, 0.2, c2],
      [-0.56, 0.16, 0.12, 0.28, 0.3, 0.95, c],
      [0.56, 0.16, 0.12, 0.28, 0.3, 0.95, c],
      [-0.56, 0.46, 0.12, 0.3, 0.04, 0.8, c2],
      [0.56, 0.46, 0.12, 0.3, 0.04, 0.8, c2],
      [0, 0.26, 0.5, 0.6, 0.6, 0.14, '#17191e'],
      [0, 0.24, 0.84, 0.78, 0.36, 0.34, c],
      [0, 0.6, 0.8, 0.5, 0.1, 0.3, '#5b6673'],
      [-0.27, 0.4, 1.02, 0.16, 0.1, 0.03, '#ff5a4d', 'glow'],
      [0.27, 0.4, 1.02, 0.16, 0.1, 0.03, '#ff5a4d', 'glow'],
      [-0.3, 0.17, 0.95, 0.1, 0.1, 0.3, '#8b93a1'],
      [0.3, 0.17, 0.95, 0.1, 0.1, 0.3, '#8b93a1'],
      [0, 0.95, 0.92, 1.16, 0.07, 0.34, c2],
      [-0.6, 0.88, 0.92, 0.04, 0.22, 0.4, c],
      [0.6, 0.88, 0.92, 0.04, 0.22, 0.4, c],
      [-0.5, 0.5, 0.92, 0.06, 0.46, 0.2, '#23262e'],
      [0.5, 0.5, 0.92, 0.06, 0.46, 0.2, '#23262e'],
      [0, 0.55, -0.28, 0.32, 0.05, 0.05, '#17191e'],
    ];
    const person = (c) => [
      [0, 0.3, 0.26, 0.42, 0.46, 0.3, '#f6f3ec'],
      [-0.26, 0.52, 0.04, 0.13, 0.13, 0.44, '#f6f3ec'],
      [0.26, 0.52, 0.04, 0.13, 0.13, 0.44, '#f6f3ec'],
      [0, 0.77, 0.24, 0.38, 0.36, 0.4, c],
      [0, 0.84, 0.02, 0.32, 0.15, 0.05, '#10131a'],
      [0, 1.13, 0.24, 0.1, 0.03, 0.4, '#ffffff'],
    ];
    // a virtual driver never looks like a person: a grey head with two lights and an aerial
    const robot = [
        [0, 0.3, 0.26, 0.44, 0.4, 0.3, '#7b8594'],
        [-0.27, 0.5, 0.06, 0.1, 0.1, 0.42, '#9aa3b0'],
        [0.27, 0.5, 0.06, 0.1, 0.1, 0.42, '#9aa3b0'],
        [0, 0.74, 0.24, 0.46, 0.34, 0.36, '#c9d3dd'],
        [-0.1, 0.85, 0.04, 0.1, 0.1, 0.05, '#3fe0ff', 'glow'],
        [0.1, 0.85, 0.04, 0.1, 0.1, 0.05, '#3fe0ff', 'glow'],
        [0, 1.08, 0.24, 0.03, 0.3, 0.03, '#5b6673'],
        [0, 1.36, 0.24, 0.1, 0.1, 0.1, '#3fe0ff', 'glow'],
      ],
      WHEELS = [
        [-0.62, -0.72, 0.24, 0.25],
        [0.62, -0.72, 0.24, 0.25],
        [-0.66, 0.66, 0.3, 0.32],
        [0.66, 0.66, 0.3, 0.32],
      ];
    const PAINT = ['#6c7a89', '#8a7f6a', '#6a8a7f', '#7f6a8a', '#8a6a6f', '#6a758a', '#7d8a6a', '#8a8577'],
      safe = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#ffd23f');
    // a soft dark spot under a car that drives: it is always exactly there, and the real shadows need not be counted again for every picture
    const spot1 = () =>
      spot1.m ||
      (spot1.m = (() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        const c = cv.getContext('2d'),
          q = c.createRadialGradient(32, 32, 6, 32, 32, 31);
        q.addColorStop(0, '#000000b0');
        q.addColorStop(0.55, '#00000078');
        q.addColorStop(1, '#00000000');
        c.fillStyle = q;
        c.fillRect(0, 0, 64, 64);
        const g = new T.PlaneGeometry(2.1, 2.9);
        g.rotateX(-Math.PI / 2);
        const m = new T.Mesh(
          g,
          new T.MeshBasicMaterial({
            map: new T.CanvasTexture(cv),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -4,
          }),
        );
        m.position.y = 0.035;
        m.renderOrder = 1;
        return m;
      })());
    function kart(color, no) {
      // no: the number of a virtual driver, undefined for a person, null: nobody sits in it
      const c = no >= 0 && no !== null ? PAINT[no % 8] : safe(color),
        g = new T.Group(),
        b = body([
          ...base(c, no >= 0 && no !== null ? '#3a4048' : '#fffdf7'),
          ...(no === null ? [] : no >= 0 ? robot : person(c)),
        ]);
      g.add(b);
      const ws = WHEELS.map(([x, z, w, r]) => {
        const m = new T.Mesh(tyre(), lit),
          t = new T.Group();
        m.scale.set(w, r, r);
        t.position.set(x, r, z);
        t.add(m);
        g.add(t);
        return { t, m };
      });
      g.userData = { b, ws, roll: 0 };
      g.scale.setScalar(1.12);
      if (no !== null) {
        g.traverse((o) => {
          o.castShadow = false;
        });
        g.add((g.userData.sh = spot1().clone()));
      }
      return g;
    }
    // where it is, how it leans: steer turns the front wheels, slide turns the whole car a little more than it goes
    function pose(g, x, y, z, yaw, sl, v, steer, slide, dt) {
      const u = g.userData;
      g.position.set(x, y, z);
      g.rotation.set(0, -yaw - (slide || 0) * 0.34, 0, 'YXZ');
      g.rotation.order = 'YXZ';
      g.rotation.x = Math.atan(sl || 0);
      u.b.rotation.z = -(steer || 0) * Math.min(1, v / 14) * 0.07;
      u.roll -= v * dt * 3.2;
      u.ws.forEach((w, i) => {
        w.m.rotation.x = u.roll;
        if (i < 2) w.t.rotation.y = -(steer || 0) * 0.42;
      });
    }
    function shadow() {
      const g = kart('#bfe6ff');
      g.remove(g.userData.sh);
      const m = new T.MeshBasicMaterial({
        color: new T.Color('#c9ecff').convertSRGBToLinear(),
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      g.traverse((o) => {
        if (o.isMesh) {
          o.material = m;
          o.castShadow = o.receiveShadow = false;
          o.renderOrder = 2;
        }
      });
      g.visible = false;
      return g;
    }

    // a car that one drives through is see-through for that moment
    const glass = new Map(),
      clear = (m) => {
        let k = glass.get(m);
        if (!k) {
          k = m.clone();
          k.transparent = true;
          k.opacity = 0.32;
          k.depthWrite = false;
          glass.set(m, k);
        }
        return k;
      };
    function thin(g, on) {
      const u = g.userData;
      if (!!u.thin === on) return;
      u.thin = on;
      if (!u.skin) {
        u.skin = [];
        g.traverse((o) => {
          if (o.isMesh && o !== u.sh) u.skin.push([o, o.material]);
        });
      }
      for (const [o, m] of u.skin) o.material = on ? clear(m) : m;
      if (u.sh) u.sh.visible = !on;
    }

    // the cars that wait in the yard for somebody to sit down
    const yard = [],
      YARD = ['#d8412f', '#ffd23f', '#2f7dd1', '#2a9d6f', '#b05bd0', '#ff8f3f'],
      place = (i) => [CX - 45.5 + (i % 2) * 4.4, CZ + 15 - Math.floor(i / 2) * 4.2, -Math.PI / 2 - 0.35];
    function park() {
      YARD.forEach((c, i) => {
        const g = kart(c, null),
          [x, z, y] = place(i);
        pose(g, x, 0.02, z, y, 0, 0, 0, 0, 0);
        group.add(g);
        yard.push(g);
      });
    }

    // ---------- the land around: the big meadow has to stay away from the crater ----------
    function open(far) {
      const v = (x, z) => new T.Vector3(x, 0, z),
        e = HALF - 0.02;
      far.material.clippingPlanes = [
        new T.Plane(v(1, 0), -(CX + e)),
        new T.Plane(v(-1, 0), CX - e),
        new T.Plane(v(0, 1), -(CZ + e)),
        new T.Plane(v(0, -1), CZ - e),
      ];
      far.material.clipIntersection = true;
      gl.localClippingEnabled = true;
    }
    // before every picture. eye: who looks, flying: with the gates of the drones, goal: the gate that a drone has to pass next. True: the place is in sight
    function frame(now, seen, eye, flying, goal) {
      const near = seen && Math.abs(eye.x - CX) < 330 && Math.abs(eye.z - CZ) < 330;
      if (near && !built) {
        build();
        park();
      }
      group.visible = near;
      if (!near) return false;
      const t = now / 1000;
      for (const f of movers) f(t);
      shine1(now, eye);
      hoops.visible = !!flying;
      const lit1 = flying && goal && KART.inside(goal.x, goal.z);
      aim.visible = !!lit1;
      if (lit1) {
        const k = goal.size * (1.03 + 0.03 * Math.sin(now / 160));
        aim.position.set(goal.x, goal.y, goal.z);
        aim.rotation.y = (-goal.turn * Math.PI) / 180;
        aim.scale.set(k, k, 1);
      }
      return true;
    }
    // tools: what draws the courses of players as well (stage.js)
    return {
      K,
      group,
      yard,
      kart,
      pose,
      shadow,
      thin,
      frame,
      open,
      gone,
      get built() {
        return built;
      },
      tools: {
        heap,
        quad,
        tri,
        block,
        round,
        geo,
        col,
        lit,
        bright,
        kart,
        pose,
        tyre,
        spot: spot1,
        frames,
        next1,
        person,
        robot,
        PAINT,
        safe,
      },
    };
  };
})();
