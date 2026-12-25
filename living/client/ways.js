// Where the animals, the cars and the things in the sky are. One pure function for both sides: the page draws with it, the server asks it
// when somebody touches a creature. A place follows from the clock of the server and from the number of the plot, so nothing about
// it goes over the net and nothing is saved. What a kind looks like and what it answers is data: life/<kind>.json.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.WAYS = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PLOT = 32,
    SIDE = 1024,
    TAU = Math.PI * 2,
    { floor, min, max, sin, cos, hypot, atan2, PI } = Math,
    mod = (a, n) => ((a % n) + n) % n,
    clamp = (v, a, b) => min(b, max(a, v)),
    ease = (u) => {
      u = clamp(u, 0, 1);
      return u * u * (3 - 2 * u);
    },
    mix = (a, b, k) => a + (b - a) * k;
  // the same dice as on the page: two whole numbers in, a number from 0 to 1 out
  const dice = (x, z) => {
      let h = (x * 374761393 + z * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
    roll = (i, j, n) => dice(i * 131 + n * 7919 + 17, j * 173 + n * 104729 + 5);
  const turnTo = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
  // the trees and the rocks of a plot where nobody lives: [x, z, size, turn, which] inside the plot
  function trees(i, j, wild) {
    const o = [];
    for (let k = 0; k < (wild ? 16 : 11); k++) {
      const a = dice(i * 97 + k, j * 61 + 5),
        b = dice(i * 31 + 7, j * 89 + k);
      o.push([4 + a * 24, 4 + b * 24, (wild ? 1.3 : 0.8) + a * 0.6, b * TAU, k % 5 === 4 ? 2 : k % 2]);
    }
    return o;
  }
  // how far a point is from a straight way
  const off = (px, pz, a, b) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = dx * dx + dz * dz,
      k = l ? clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / l, 0, 1) : 0;
    return hypot(px - a[0] - dx * k, pz - a[1] - dz * k);
  };

  // A way of an animal: up to six places, each seen from the one before, there and back again, so that it is closed.
  // ok(p): may one stand here; clear(a, b): is the straight way free. first: a place it likes, it comes back there every second time
  function tour(i, j, n, ok, clear, first) {
    const l = [];
    for (let k = 0; k < 22; k++) {
      const p = [
        +(3.6 + roll(i, j, n * 50 + k) * 24.8).toFixed(1),
        +(3.6 + roll(j, i, n * 50 + k + 25) * 24.8).toFixed(1),
      ];
      if (ok(p)) l.push(p);
    }
    if (first) {
      const near = l
        .filter((p) => {
          const d = hypot(p[0] - first[0], p[1] - first[1]);
          return d > 2.5 && d < 15 && clear(first, p);
        })
        .slice(0, 4);
      return near.length ? near.flatMap((p) => [first, p]) : [first];
    }
    let best = [];
    for (let s = 0; s < min(3, l.length); s++) {
      const way = [l[s]],
        left = l.filter((p) => p !== l[s]);
      while (way.length < 6) {
        const a = way[way.length - 1],
          k = left.findIndex((p) => {
            const d = hypot(p[0] - a[0], p[1] - a[1]);
            return d > 3 && d < 17 && clear(a, p);
          });
        if (k < 0) break;
        way.push(left.splice(k, 1)[0]);
      }
      if (way.length > best.length) best = way;
      if (best.length > 4) break;
    }
    return best.length < 2 ? [] : best.concat(best.slice(1, -1).reverse());
  }

  // W: kinds is { hare: {...}, ... }; land(i, j) says what is known of a plot: { free: nobody lives there, wild: outside the land, life: what the server found for a world, cuts }
  // On the race track of everybody (karting.js) no animal lives, no road leads through it, and what flies climbs over its bridges
  const KART = typeof module === 'object' && module.exports ? require('./karting.js') : self.MMKarting,
    TRACK = { life: [], cuts: [], shut: 15 };
  function make(kinds, known) {
    const land = (i, j) => (KART.kept(i, j) ? TRACK : known(i, j));
    const names = Object.keys(kinds).sort(),
      at = (home) => names.filter((k) => kinds[k].home === home),
      GRASS = at('grass'),
      ROAD = at('road'),
      SKY = at('sky'),
      PLANES = SKY.filter((k) => kinds[k].way === 'line'),
      SAILS = SKY.filter((k) => kinds[k].way === 'circle');
    const pick = (l, r, where) => {
        let s = 0;
        for (const k of l) s += often(k, where);
        if (!(s > 0)) return '';
        r *= s;
        for (const k of l) {
          r -= often(k, where);
          if (r < 0) return k;
        }
        return l[l.length - 1];
      },
      often = (k, where) => {
        const o = kinds[k].often;
        return typeof o === 'number' ? o : (o && o[where]) || 0;
      };
    const kept = new Map(),
      keep = (k, f) => {
        let v = kept.get(k);
        if (v === undefined) {
          if (kept.size > 6000) kept.clear();
          kept.set(k, (v = f()));
        }
        return v;
      };
    const treesOf = (i, j, wild) => keep('t' + i + ',' + j, () => trees(i, j, wild));

    // ---------- who lives on a plot ----------
    // on free land from the dice alone; in a world only what the server found room for: [kind, [x, z, x, z ...], turn at its place or null]
    function crew(i, j) {
      const q = land(i, j);
      if (!q) return [];
      if (!q.free)
        return keep(q.life || q, () =>
          (q.life || [])
            .filter((e) => kinds[e[0]] && kinds[e[0]].home === 'grass')
            .map((e, n) => ({
              id: `a:${i}:${j}:${n}`,
              kind: e[0],
              i,
              j,
              n,
              way: pairs(e[1]),
              face: e[2] === undefined ? null : e[2],
            })),
        );
      return keep('a' + i + ',' + j, () => {
        const T = treesOf(i, j, q.wild),
          ok = (p) => T.every((t) => hypot(t[0] - p[0], t[1] - p[1]) > 1.6),
          clear = (a, b) => T.every((t) => off(t[0], t[1], a, b) > 1.15),
          o = [],
          n = [1, 1, 1, 2][floor(roll(i, j, 1) * 4)];
        for (let k = 0; k < n; k++) {
          const kind = pick(GRASS, roll(i, j, 2 + k), 'free'),
            way = kind && tour(i, j, k + 1, ok, clear);
          if (way && way.length) o.push({ id: `a:${i}:${j}:${k}`, kind, i, j, n: k, way, face: null });
        }
        return o;
      });
    }
    const pairs = (l) => {
      const o = [];
      for (let k = 0; k + 1 < l.length; k += 2) o.push([l[k], l[k + 1]]);
      return o;
    };

    // ---------- on foot ----------
    // Time is cut into turns: in each the animal walks to the next place of its way and rests there. Any moment can be asked for at once
    function walk(c, t) {
      const K = kinds[c.kind],
        X = c.i * PLOT,
        Z = c.j * PLOT,
        w = c.way,
        m = w.length,
        far = 17 / K.speed,
        S = K.rest + far,
        p = t + roll(c.i, c.j, 60 + c.n) * 997,
        k = floor(p / S),
        q = p - k * S,
        r = (n) => dice(k + n * 31 + c.i * 7, c.j * 13 + c.n * 5 + n);
      if (m < 2)
        return {
          x: X + w[0][0],
          z: Z + w[0][1],
          y: 0,
          a: c.face === null ? r(1) * TAU : c.face,
          v: 0,
          d: 0,
          act: actOf(K, r, q, true),
          q,
        };
      const A = w[mod(k, m)],
        B = w[mod(k + 1, m)],
        O = w[mod(k - 1, m)],
        dx = B[0] - A[0],
        dz = B[1] - A[1],
        d = hypot(dx, dz),
        tm = d / K.speed,
        h = atan2(dx, dz),
        liked = (n) => c.face !== null && mod(n, m) % 2 === 0,
        rest = (n) => (liked(n) ? c.face : null),
        was =
          rest(k) !== null
            ? rest(k)
            : atan2(A[0] - O[0], A[1] - O[1]) + (dice(k - 1 + 31 * 4 + c.i * 7, c.j * 13 + c.n * 5 + 4) - 0.5) * 1.7,
        next = rest(k + 1) !== null ? rest(k + 1) : h + (r(4) - 0.5) * 1.7;
      if (q < tm) {
        const s = steps(K, d, q / tm);
        return {
          x: X + mix(A[0], B[0], s.k),
          z: Z + mix(A[1], B[1], s.k),
          y: s.y,
          a: turnTo(was, h, ease(q / 0.35)),
          v: 1,
          d: d * s.k,
          act: '',
          q,
        };
      }
      return {
        x: X + B[0],
        z: Z + B[1],
        y: 0,
        a: turnTo(h, next, ease((q - tm) / 0.8)),
        v: 0,
        d,
        act: q - tm < 0.5 ? '' : actOf(K, r, q - tm, liked(k + 1)),
        q: q - tm,
      };
    }
    const actOf = (K, r, q, liked) => {
      const l = K.idle;
      if (liked && r(9) < 0.7) return K.liked || 'eat';
      return l && l.length ? l[floor(r(10 + floor(q / 4)) * l.length)] : '';
    };
    // a hop is a push, a flight and a short stop; whoever trots goes evenly
    function steps(K, d, u) {
      if (K.way !== 'hop') return { k: u < 0.12 ? (u * u) / 0.24 / 0.94 : (u - 0.06) / 0.94, y: 0 };
      const n = max(1, Math.round(d / (K.hop || 1.2))),
        s = min(u * n, n - 1e-6),
        i = floor(s),
        f = clamp((s - i - 0.22) / 0.78, 0, 1);
      return { k: (i + f) / n, y: sin(f * PI) * (K.high || 0.42) };
    }

    // ---------- a flock ----------
    // it sits, pecks, flies up all at once, draws a circle over the land and comes down at the next place
    function flock(c, t) {
      const K = kinds[c.kind],
        up = 13,
        S = K.rest + up,
        p = t + roll(c.i, c.j, 60 + c.n) * 997,
        k = floor(p / S),
        q = p - k * S,
        w = c.way,
        m = w.length,
        A = w[mod(k, m)],
        B = w[mod(k + 1, m)],
        X = c.i * PLOT,
        Z = c.j * PLOT,
        al = roll(c.i + k, c.j, 71) * TAU,
        dir = roll(c.i, c.j + k, 72) > 0.5 ? 1 : -1;
      const spot = (u) => {
        const e = ease(u),
          g = al + dir * TAU * u,
          R = K.round || 11;
        return [X + mix(A[0], B[0], e) + (cos(g) - cos(al)) * R, Z + mix(A[1], B[1], e) + (sin(g) - sin(al)) * R];
      };
      if (q < up) {
        const u = q / up,
          a = spot(u),
          b = spot(min(1, u + 0.01)),
          a0 = u > 0.985 ? spot(0.985) : a,
          h = atan2(b[0] - a0[0], b[1] - a0[1]);
        return {
          x: a[0],
          z: a[1],
          y: Math.pow(sin(PI * u), 0.7) * (K.high || 7.5),
          a: h,
          v: 1,
          d: q * 7,
          air: 1,
          act: 'fly',
          q,
        };
      }
      return { x: X + B[0], z: Z + B[1], y: 0, a: al, v: 0, d: 0, act: 'peck', q: q - up };
    }

    // ---------- the roads ----------
    // The land is laid out in blocks of two by two plots, and each block in one, two or four loops. A car drives round its own loop, always on the
    // right side of the road and always turning right, so it never meets another one and never enters a yard. The square with the well lies inside a big loop
    const LANE = 1.08,
      BEAT = 7;
    // The road between two fields of one owner is their ground (shut in what land() says: 1 north, 2 east, 4 south, 8 west): nobody drives a loop that needs it
    const closed = ([a, b, w, h]) => {
      const no = (i, j, side) => {
        const q = land(i, j);
        return !!q && (q.shut & side) > 0;
      };
      for (let i = a; i < a + w; i++) if (no(i, b, 1) || no(i, b + h - 1, 4)) return true;
      for (let j = b; j < b + h; j++) if (no(a, j, 8) || no(a + w - 1, j, 2)) return true;
      return false;
    };
    function loops(u, v) {
      if (u < 0 || v < 0 || u * 2 >= SIDE || v * 2 >= SIDE) return [];
      const all = keep('l' + u + ',' + v, () => {
        const h = roll(u, v, 80),
          a = u * 2,
          b = v * 2,
          l =
            (u === 1 && v === 1) || h < 0.4
              ? [[a, b, 2, 2]]
              : h < 0.66
                ? [
                    [a, b, 1, 2],
                    [a + 1, b, 1, 2],
                  ]
                : h < 0.92
                  ? [
                      [a, b, 2, 1],
                      [a, b + 1, 2, 1],
                    ]
                  : [
                      [a, b, 1, 1],
                      [a + 1, b, 1, 1],
                      [a, b + 1, 1, 1],
                      [a + 1, b + 1, 1, 1],
                    ],
          o = [];
        l.forEach((q, k) => {
          const per = 2 * (q[2] + q[3]),
            r = roll(q[0], q[1], 81),
            n = per > 6 ? 2 : per > 4 ? (r < 0.35 ? 2 : 1) : r < 0.55 ? 1 : 0,
            ph = roll(q[0], q[1], 82) * per;
          for (let c = 0; c < n; c++) {
            const kind = pick(ROAD, roll(q[0], q[1], 83 + c), 'road');
            if (kind) o.push({ id: `c:${u}:${v}:${k}:${c}`, kind, q, per, s0: ph + (per / n) * c, n: c });
          }
        });
        return o;
      });
      return all.some((c) => closed(c.q)) ? all.filter((c) => !closed(c.q)) : all;
    }
    // where a wide car may leave the road over open land: past the trees of a plot where nobody lives, or where the owner of a world lets cars in. corner: 0 top left, then clockwise
    function cut(i, j, corner) {
      const q = land(i, j);
      if (!q) return null;
      const to = (x, z) =>
        corner === 0 ? [x, z] : corner === 1 ? [PLOT - x, z] : corner === 2 ? [PLOT - x, PLOT - z] : [x, PLOT - z];
      if (!q.free) {
        const e = (q.cuts || []).find((r) => r[0] === corner);
        return e ? { via: [e[1], e[2]], jump: !!e[3] } : null;
      }
      if (q.wild) return null;
      return keep(`x${i},${j},${corner}`, () => {
        const T = treesOf(i, j),
          A = to(LANE, 16),
          B = to(16, LANE);
        for (const v of [9, 12, 6.5, 15, 18, 21]) {
          const V = to(v, v);
          if (T.every((t) => off(t[0], t[1], A, V) > 2 + t[2] * 0.5 && off(t[0], t[1], V, B) > 2 + t[2] * 0.5))
            return { via: V, jump: false };
        }
        return null;
      });
    }
    // the way of one car: its corners with the length so far, and what part of it is driven in which time
    function track(c) {
      const [a, b, w, h] = c.q,
        K = kinds[c.kind],
        x0 = a * PLOT + LANE,
        z0 = b * PLOT + LANE,
        x1 = (a + w) * PLOT - LANE,
        z1 = (b + h) * PLOT - LANE,
        N = []; // the crossings of the loop, clockwise from the top left
      N.push([x0, z0, 0]);
      if (w > 1) N.push([(a + 1) * PLOT, z0]);
      N.push([x1, z0, 1]);
      if (h > 1) N.push([x1, (b + 1) * PLOT]);
      N.push([x1, z1, 2]);
      if (w > 1) N.push([(a + 1) * PLOT, z1]);
      N.push([x0, z1, 3]);
      if (h > 1) N.push([x0, (b + 1) * PLOT]);
      const m = N.length,
        mid = (k) => {
          const p = N[mod(k, m)],
            q = N[mod(k + 1, m)];
          return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        },
        cuts = N.map((p, k) => {
          if (!K.cuts || p[2] === undefined || roll(a * 4 + p[2], b * 4 + c.n, 90) > 0.75) return null;
          const i = p[2] === 1 || p[2] === 2 ? a + w - 1 : a,
            j = p[2] > 1 ? b + h - 1 : b,
            e = cut(i, j, p[2]);
          return e ? { x: i * PLOT + e.via[0], z: j * PLOT + e.via[1], jump: e.jump, k } : null;
        });
      return keep(
        'w' + c.id + '|' + cuts.map((e) => (e ? e.x + ',' + e.z + (e.jump ? 'j' : '') : '-')).join(';'),
        () => {
          const V = [],
            P = [];
          let L = 0;
          const put = (x, z) => {
            const p = V[V.length - 1];
            if (p) L += hypot(x - p[0], z - p[1]);
            V.push([x, z, L]);
            return L;
          };
          // it starts in the middle of the last road, so that a cut over the first corner is one piece
          const s = mid(m - 1);
          put(s[0], s[1]);
          for (let k = 0; k < m; k++) {
            const e = cuts[k],
              l0 = L,
              z = mid(k),
              len = (q) => {
                const p = N[mod(q, m)],
                  r = N[mod(q + 1, m)];
                return hypot(p[0] - r[0], p[1] - r[1]);
              };
            if (e) {
              const via = put(e.x, e.z);
              put(z[0], z[1]);
              P.push({ l: l0, n: L - l0, cut: 1, via, jump: e.jump, v0: len(k - 1) * 1.55, v1: len(k) * 1.55 });
            } else {
              const c0 = put(N[k][0], N[k][1]);
              put(z[0], z[1]);
              P.push({ l: l0, n: L - l0, c: c0 - l0, a: len(k - 1), b: len(k) });
            }
          }
          return { V, P, L, m };
        },
      );
    }
    const along = (tr, d) => {
      d = mod(d, tr.L);
      const V = tr.V;
      let k = 1;
      while (k < V.length - 1 && V[k][2] < d) k++;
      const a = V[k - 1],
        b = V[k],
        l = b[2] - a[2];
      const u = l > 0 ? (d - a[2]) / l : 0;
      return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
    };
    const slow = (u) => u - (0.55 * sin(TAU * u)) / TAU; // slow at both ends of a road, faster in its middle
    function drive(c, t) {
      const tr = track(c),
        s = mod(t / BEAT + c.s0 + 0.5, tr.m),
        k = min(tr.m - 1, floor(s)),
        u = s - k,
        P = tr.P[k];
      let D,
        y = 0,
        rough = 0; // u .5 is the crossing itself
      if (!P.cut) D = P.l + (u < 0.5 ? (slow(0.5 + u) - 0.5) * P.a : P.c + slow(u - 0.5) * P.b);
      else {
        const a = min(P.v0 / P.n, 2.1),
          b = min(P.v1 / P.n, 2.1),
          u2 = u * u,
          u3 = u2 * u;
        D = P.l + P.n * ((u3 - 2 * u2 + u) * a + (-2 * u3 + 3 * u2) + (u3 - u2) * b);
        rough = 1;
        if (P.jump) {
          const e = (D - P.via) / 3.4;
          if (e > -0.35 && e < 1) y = e < 0 ? (1 + e / 0.35) * 0.9 : max(0, 0.9 + 1.6 * e - 2.5 * e * e);
        }
      }
      const f = along(tr, D + 0.95),
        g = along(tr, D - 0.95);
      return {
        x: (f[0] + g[0]) / 2,
        z: (f[1] + g[1]) / 2,
        y,
        a: atan2(f[0] - g[0], f[1] - g[1]),
        v: 1,
        d: D,
        rough,
        act: 'drive',
        q: 0,
      };
    }

    // ---------- the sky ----------
    // planes fly high along lines from edge to edge, one behind the other; paragliders turn over one place, sink slowly and are lifted again
    const GAP = 96,
      SPACE = 300,
      AIR = 11.5; // all planes are equally fast, so that none flies into another one
    const line = (n, m) => {
      const kind = pick(PLANES, roll(n, m, 100), 'sky');
      return kind ? { id: `p:${n}:${m}`, kind, n, m, dir: n % 2 ? -1 : 1 } : null;
    };
    const fly = (c, t) => {
      const K = kinds[c.kind],
        x = c.dir * (AIR * t + roll(c.n, 3, 101) * SPACE) + c.m * SPACE,
        z = c.n * GAP + 40 + sin(x / 70 + c.n) * 9,
        dz = ((cos(x / 70 + c.n) * 9) / 70) * c.dir;
      return {
        x,
        z,
        y: (K.high || 17) + KART.hill(x, z),
        a: atan2(c.dir, dz),
        v: 1,
        d: AIR * t,
        air: 1,
        act: 'fly',
        q: t,
        roll: -sin(x / 70 + c.n) * 0.12 * c.dir,
      };
    };
    const sail = (u, v) =>
      u < 0 || v < 0 || u * 96 >= SIDE * PLOT || v * 96 >= SIDE * PLOT
        ? null
        : keep('y' + u + ',' + v, () => {
            if (roll(u, v, 110) > 0.72) return null;
            const kind = pick(SAILS, roll(u, v, 111), 'sky');
            return kind
              ? {
                  id: `y:${u}:${v}`,
                  kind,
                  u,
                  v,
                  x: u * 96 + 22 + roll(u, v, 112) * 52,
                  z: v * 96 + 22 + roll(u, v, 113) * 52,
                  r: 9 + roll(u, v, 114) * 5,
                  dir: roll(u, v, 115) > 0.5 ? 1 : -1,
                  p: roll(u, v, 116) * 90,
                }
              : null;
          });
    const glide = (c, t) => {
      const K = kinds[c.kind],
        w = (c.dir * K.speed) / c.r,
        g = c.p + w * t,
        q = mod(t + c.p, 90),
        lo = 8,
        hi = K.high || 17,
        y = q < 62 ? mix(hi, lo, ease(q / 62)) : mix(lo, hi, ease((q - 62) / 28)),
        x = c.x + cos(g) * c.r + sin(t / 41 + c.p) * 8,
        z = c.z + sin(g) * c.r + cos(t / 53 + c.p) * 8;
      return {
        x,
        z,
        y: y + KART.hill(x, z),
        a: atan2(-sin(g) * c.dir, cos(g) * c.dir),
        v: 1,
        d: 0,
        air: 1,
        act: 'fly',
        q,
        roll: c.dir * 0.3,
      };
    };

    // ---------- all together ----------
    const MOVE = {
        a: (c, t) => (kinds[c.kind].way === 'flock' ? flock(c, t) : walk(c, t)),
        c: drive,
        p: fly,
        y: glide,
      },
      base = (c, t) => MOVE[c.id[0]](c, t);
    // the creature with this number, or null when there is none
    function get(id) {
      const p = String(id).split(':'),
        n = p.slice(1).map(Number);
      if (!n.every(Number.isInteger)) return null;
      if (p[0] === 'a' && n.length === 3) return crew(n[0], n[1]).find((c) => c.id === id) || null;
      if (p[0] === 'c' && n.length === 4) return loops(n[0], n[1]).find((c) => c.id === id) || null;
      if (p[0] === 'p' && n.length === 2 && PLANES.length && n[0] >= 0 && n[0] * GAP < SIDE * PLOT)
        return line(n[0], n[1]);
      if (p[0] === 'y' && n.length === 2) return sail(n[0], n[1]);
      return null;
    }
    // who may be within r of a place now: [creature, where it is], in no order. extra: how much farther to look for what an event has drawn away
    function near(x, z, r, t) {
      const o = [],
        add = (c) => {
          const s = base(c, t);
          if (hypot(s.x - x, s.z - z) < r) o.push([c, s]);
        },
        a = floor((x - r - 12) / PLOT),
        b = floor((x + r + 12) / PLOT),
        e = floor((z - r - 12) / PLOT),
        f = floor((z + r + 12) / PLOT);
      for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) for (const c of crew(i, j)) add(c);
      for (let v = floor(e / 2); v <= floor(f / 2); v++)
        for (let u = floor(a / 2); u <= floor(b / 2); u++) for (const c of loops(u, v)) add(c);
      if (PLANES.length)
        for (let n = max(0, floor((z - r - 50) / GAP)); n * GAP + 31 < z + r && n * GAP < SIDE * PLOT; n++) {
          const d = n % 2 ? -1 : 1,
            x0 = d * (AIR * t + roll(n, 3, 101) * SPACE);
          for (let m = Math.ceil((x - r - x0) / SPACE); m * SPACE + x0 < x + r; m++) {
            const c = line(n, m);
            if (c) add(c);
          }
        }
      if (SAILS.length)
        for (let v = floor((z - r - 30) / 96); v * 96 < z + r + 30; v++)
          for (let u = floor((x - r - 30) / 96); u * 96 < x + r + 30; u++) {
            const c = sail(u, v);
            if (c) add(c);
          }
      return o;
    }

    // ---------- what somebody did to it ----------
    // e: { c: number of the creature, w: come | flee | follow | lead | stop | tip | ride, at, to, x, z }; who(t): where the person is, { x, z, a }, or null.
    // The creature leaves its way, does what was asked and comes back to its way by itself; at e.to all is as if nothing had happened
    const HOLD = (e) => clamp(e.hold || 6, 1, 14),
      late = (e, t) => {
        const s = t - e.at,
          h = HOLD(e),
          B = 1.2,
          p = B / 2 + h - B;
        if (s <= 0) return 0;
        if (s < B) return (s * s) / (2 * B);
        if (s < h) return B / 2 + s - B;
        const g = s - h;
        return g < 1 ? p + g - 0.85 * g * g : max(0, p + 0.15 - 0.7 * (g - 1));
      };
    const behind = (e, t) => {
      const s = t - e.at,
        h = e.hold || 0;
      return h > 0 ? max(0, s < 2 ? h + s - 0.4 * s * s : h + 0.4 - 0.6 * (s - 2)) : 0;
    }; // a car that has waited for a passenger catches up with its own way
    const span = (e) => {
      const h = HOLD(e);
      return h + 1 + (h - 0.45) / 0.7;
    }; // how long a stop lasts until the car has caught up
    function place(c, t, e, who) {
      if (!e || t >= e.to || t < e.at) return base(c, t);
      const K = kinds[c.kind],
        h = who ? who(t) : null;
      if (e.w === 'stop') {
        const l = late(e, t),
          s = base(c, t - l);
        if (t - e.at > 1 && t - e.at < HOLD(e)) {
          s.v = 0;
          s.act = 'wait';
        }
        return s;
      }
      if (e.w === 'tip') {
        const s = base(c, t),
          u = (t - e.at) / (e.to - e.at);
        s.roll = (s.roll || 0) + sin(u * TAU * 2) * 0.55 * sin(PI * u);
        return s;
      }
      if (e.w === 'ride') {
        if (c.id[0] !== 'y') return base(c, t - behind(e, t)); // with a passenger a paraglider leaves its place and shows the land around
        const f = (q) => {
            const s = base(c, q),
              g = q - e.at,
              k = ease(g / 9) * ease((e.to - q) / 9);
            return [s.x + k * 40 * sin((g * TAU) / 88), s.z + k * 34 * sin((g * TAU) / 61), s];
          },
          a = f(t),
          b = f(t + 0.1),
          s = a[2];
        s.x = a[0];
        s.z = a[1];
        s.a = atan2(b[0] - a[0], b[1] - a[1]);
        s.y = mix(s.y, 14, ease((t - e.at) / 6));
        return s;
      }
      const run = K.speed * (e.w === 'flee' ? 2 : 1.7),
        s0 = e.fx === undefined ? base(c, e.at) : { x: e.fx, z: e.fz, a: 0 },
        s1 = base(c, e.to),
        air = !!s0.air,
        stay = () => {
          if (e.w === 'follow' && h) {
            const r = 1.5 * (K.size || 1);
            return [h.x - sin(h.a + 0.5) * r, h.z - cos(h.a + 0.5) * r];
          }
          if (e.w === 'lead' && h) {
            const dx = e.x - h.x,
              dz = e.z - h.z,
              d = hypot(dx, dz),
              k = d < 5 ? 1 : 4.2 / d;
            return [h.x + dx * k, h.z + dz * k];
          }
          return [e.x, e.z];
        };
      const S = stay(),
        d0 = hypot(S[0] - s0.x, S[1] - s0.z),
        t1 = clamp(d0 / run, 0.4, 5),
        d1 = hypot(S[0] - s1.x, S[1] - s1.z),
        gone = d1 > (e.w === 'follow' || e.w === 'lead' ? 9 : 34),
        t2 = gone ? 3 : clamp(d1 / run, 0.4, 7),
        g = t - e.at,
        back = e.to - t,
        lift = (u) => (e.j || air || s1.air ? sin(PI * clamp(u, 0, 1)) * (air || K.way === 'flock' ? 3 : 1.9) : 0);
      const move = (ax, az, bx, bz, u, d) => {
        const f = steps(K, max(0.1, d), clamp(u, 0, 0.999));
        return {
          x: mix(ax, bx, f.k),
          z: mix(az, bz, f.k),
          y: f.y + lift(u),
          a: atan2(bx - ax, bz - az),
          v: 1,
          d: d * f.k,
          act: '',
          q: g,
          air: K.way === 'flock' ? 1 : 0,
        };
      };
      if (g < t1) return move(s0.x, s0.z, S[0], S[1], g / t1, d0);
      if (back < t2) {
        const b = base(c, t),
          u = 1 - back / t2;
        if (gone) {
          const k = 10 / d1,
            m = move(S[0], S[1], S[0] + (b.x - S[0]) * k, S[1] + (b.z - S[1]) * k, u, 10);
          m.s = 1 - ease(u);
          return m;
        }
        const m = move(S[0], S[1], b.x, b.z, u, d1);
        if (u > 0.9) m.a = turnTo(m.a, b.a, (u - 0.9) * 10);
        return m;
      }
      const to = h || (e.hx !== undefined ? { x: e.hx, z: e.hz } : null),
        lead = e.w === 'lead' && h && hypot(e.x - h.x, e.z - h.z) >= 5,
        a =
          e.w === 'flee'
            ? atan2(S[0] - s0.x, S[1] - s0.z) + 2.6
            : lead
              ? atan2(e.x - h.x, e.z - h.z)
              : to
                ? atan2(to.x - S[0], to.z - S[1])
                : s0.a;
      return {
        x: S[0],
        z: S[1],
        y: 0,
        a,
        v: 0,
        d: 0,
        act: e.act || (e.w === 'flee' ? 'look' : 'glad'),
        q: g - t1,
        near: 1,
      };
    }
    // whoever asked to be left alone has no animal within this many steps: what comes nearer is moved to the edge of that circle
    const ALONE = 8,
      apart = (s, l) => {
        for (const h of l) {
          const dx = s.x - h.x,
            dz = s.z - h.z,
            d = hypot(dx, dz);
          if (d < ALONE && !(s.y > 6)) {
            const k = d > 0.01 ? ALONE / d : 0;
            s.x = h.x + (k ? dx * k : ALONE);
            s.z = h.z + dz * k;
            s.act = '';
          }
        }
        return s;
      };
    // the boxes of one creature with the colour of its own coat: [x, y, z, wide, high, deep, '#rrggbb', part]
    const dark = (c) =>
        '#' +
        [1, 3, 5]
          .map((k) =>
            floor(parseInt(c.slice(k, k + 2), 16) * 0.72)
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
      seed = (id) => {
        let h = 7;
        for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) | 0;
        return dice(h, 11);
      };
    const look = (c) => {
      const K = kinds[c.kind],
        l = K.coats || [],
        n = l.length ? floor(seed(c.id) * l.length) : 0;
      return keep('b' + c.kind + n, () =>
        K.look.map((b) =>
          b[6] === 'coat'
            ? [...b.slice(0, 6), l[n], b[7]]
            : b[6] === 'coat-'
              ? [...b.slice(0, 6), dark(l[n]), b[7]]
              : b,
        ),
      );
    };
    return {
      kinds,
      names,
      look,
      pick,
      get,
      near,
      base,
      place,
      crew,
      loops,
      span,
      behind,
      apart,
      forget: () => kept.clear(),
      animal: (c) => c.id[0] === 'a',
      GRASS,
      ROAD,
      SKY,
    };
  }
  return { make, tour, trees, roll, dice, off, LANE: 1.08, BEAT: 7, PLOT, SIDE };
});
