// The streets between the plots and the cars on them. One pure file for both sides, like ways.js, which asks it: the page draws a car where the server says that it is.
// A car keeps to the strip of a plot along its border, and people may build up to that strip. What stands in it all the same is never moved and never driven
// through: every plot says what of its things juts out of its yard (`juts`), and the cars take another way round.
const PLOT = 32,
  SIDE = 1024,
  BEAT = 7, // seconds from crossing to crossing
  LANE = 0.78, // how far from the border the middle of a car drives
  EDGE = 1.4, // so wide is the strip that a car needs, its bends included: a fence on the edge of a yard stands outside of it
  SWING = 0.25, // and so far does its back swing over the border in a bend
  LOW = 0.3,
  HIGH = 1.6, // what is flatter than LOW is driven over, what begins above HIGH is driven under
  AXLE = 0.8, // from the middle of a car to each of its axles, which keep to the way
  TURN = 3.2,
  OUT = 0.2, // so long before a crossing it begins to swing out for the bend, and so far
  TAU = Math.PI * 2,
  { abs, floor, min, max, sin, hypot, atan2 } = Math,
  mod = (a, n) => ((a % n) + n) % n,
  mix = (a, b, k) => a + (b - a) * k;

// a box seen from above is [x0, z0, x1, z1] in steps from the corner of a plot. The strips of the four sides: 1 north, 2 east, 4 south, 8 west
const STRIP = {
    1: [0, -SWING, PLOT, EDGE],
    2: [PLOT - EDGE, 0, PLOT + SWING, PLOT],
    4: [0, PLOT - EDGE, PLOT, PLOT + SWING],
    8: [-SWING, 0, EDGE, PLOT],
  },
  meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1],
  // does it reach out of the yard, into a street or farther
  outside = (r) => r[0] < EDGE || r[1] < EDGE || r[2] > PLOT - EDGE || r[3] > PLOT - EDGE,
  // does the straight way from a to b come nearer than `by` to the box
  crosses = (r, a, b, by) => {
    let t0 = 0,
      t1 = 1;
    for (const k of [0, 1]) {
      const d = b[k] - a[k],
        lo = r[k] - by - a[k],
        hi = r[k + 2] + by - a[k];
      if (!d) {
        if (lo >= 0 || hi <= 0) return false;
        continue;
      }
      t0 = max(t0, min(lo / d, hi / d));
      t1 = min(t1, max(lo / d, hi / d));
    }
    return t0 < t1;
  };

// What reaches out of the yards may lie on the land of a neighbour, or of somebody two plots away. look(a, b, c, d) reads anew what the plots a to c, b to d and
// those around them say, and on(i, j) then gives the boxes over one plot, from its own corner: [x0, z0, x1, z1, whether they belong to another plot]
function cover(land) {
  const said = new Map(),
    over = new Map(),
    NONE = [],
    key = (i, j) => (j + 8) * 2048 + i + 8,
    each = (i, j, f) => {
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) f(key(i + a, j + b), a, b);
    };
  return {
    look(a, b, c, d) {
      for (let j = b - 2; j <= d + 2; j++)
        for (let i = a - 2; i <= c + 2; i++) {
          const k = key(i, j),
            q = land(i, j),
            l = q && q.juts && q.juts.length ? q.juts : undefined;
          if (said.get(k) === l) continue;
          each(i, j, (to) => {
            const o = over.get(to);
            if (!o) return;
            const left = o.filter((r) => r[5] !== k);
            if (left.length) over.set(to, left);
            else over.delete(to);
          });
          said.delete(k);
          if (!l) continue;
          said.set(k, l);
          each(i, j, (to, x, z) => {
            for (const r of l) {
              const e = [r[0] - x * PLOT, r[1] - z * PLOT, r[2] - x * PLOT, r[3] - z * PLOT, !!(x || z), k];
              if (meet(e, [-SWING, -SWING, PLOT + SWING, PLOT + SWING])) over.set(to, [...(over.get(to) || NONE), e]);
            }
          });
        }
    },
    on: (i, j) => over.get(key(i, j)) || NONE,
    forget() {
      said.clear();
      over.clear();
    },
  };
}

// does the box r = [x0, z0, x1, z1], from the corner X, Z, touch a car at s, l and w half its length and width?
function under(s, l, w, r, X, Z) {
  const x = X + (r[0] + r[2]) / 2 - s.x,
    z = Z + (r[1] + r[3]) / 2 - s.z,
    h = (r[2] - r[0]) / 2,
    d = (r[3] - r[1]) / 2,
    si = sin(s.a),
    co = Math.cos(s.a),
    S = abs(si),
    C = abs(co);
  return (
    abs(x) < h + w * C + l * S &&
    abs(z) < d + w * S + l * C &&
    abs(x * co - z * si) < w + h * C + d * S &&
    abs(x * si + z * co) < l + h * S + d * C
  );
}
// o: kinds, ROAD the names of those that drive, land(i, j) and keep(key, make) of ways.js, on(i, j) of cover, pick and roll the dice, open(i, j, a, b): is the grass free of trees
function streets({ kinds, ROAD, land, keep, on, pick, roll, open }) {
  // The road between two fields of one owner is their ground (shut in what land() says): nobody drives there without a yes
  const shut = (i, j, side) => {
      const q = land(i, j);
      return (!!q && (q.shut & side) > 0) || on(i, j).some((r) => meet(r, STRIP[side]));
    },
    closed = ([a, b, w, h]) => {
      for (let i = a; i < a + w; i++) if (shut(i, b, 1) || shut(i, b + h - 1, 4)) return true;
      for (let j = b; j < b + h; j++) if (shut(a, j, 8) || shut(a + w - 1, j, 2)) return true;
      return false;
    };
  // The land is laid out in blocks of two by two plots, and each block in one, two or four loops. A car drives round its own loop, always on the
  // right side of the road and always turning right, so it never meets another one and never enters a yard. The square with the well lies inside a big loop
  const LAID = [
      [[0, 0, 2, 2]],
      [
        [0, 0, 1, 2],
        [1, 0, 1, 2],
      ],
      [
        [0, 0, 2, 1],
        [0, 1, 2, 1],
      ],
      [
        [0, 0, 1, 1],
        [1, 0, 1, 1],
        [0, 1, 1, 1],
        [1, 1, 1, 1],
      ],
    ],
    // Two loops with a road between them come to its crossings a quarter of a beat apart, so no two cars touch in a bend. Four quarters are enough for every
    // way to lay out the blocks side by side: one digit for each loop of LAID, for even and odd columns and rows of blocks
    QUARTER = '002030230121132113112313112020300320',
    cars = (u, v, way) =>
      LAID[way].flatMap(([x, z, w, h], k) => {
        const q = [u * 2 + x, v * 2 + z, w, h],
          per = 2 * (w + h),
          r = roll(q[0], q[1], 81),
          n = per > 6 ? 2 : per > 4 ? (r < 0.35 ? 2 : 1) : r < 0.55 ? 1 : 0,
          ph = floor(roll(q[0], q[1], 82) * per) + QUARTER[(u & 1) * 18 + (v & 1) * 9 + [0, 1, 3, 5][way] + k] / 4,
          o = [];
        for (let c = 0; c < n; c++) {
          const kind = pick(ROAD, roll(q[0], q[1], 83 + c), 'road');
          if (kind) o.push({ id: `c:${u}:${v}:${way * 4 + k}:${c}`, kind, q, per, s0: ph + (per / n) * c, n: c });
        }
        return o;
      });
  function loops(u, v) {
    if (u < 0 || v < 0 || u * 2 >= SIDE || v * 2 >= SIDE) return [];
    const all = keep('l' + u + ',' + v, () => {
      const h = roll(u, v, 80),
        first = (u === 1 && v === 1) || h < 0.4 ? 0 : h < 0.66 ? 1 : h < 0.92 ? 2 : 3;
      return [first, 0, 1, 2, 3].map((way) => cars(u, v, way));
    });
    if (!all[0].some((c) => closed(c.q))) return all[0];
    // something stands in the way: then the block is laid out so that most cars can drive
    return all.map((l) => l.filter((c) => !closed(c.q))).reduce((a, b) => (b.length > a.length ? b : a));
  }
  return { loops, drive: driver({ kinds, land, keep, on, roll, open }) };
}
// how a car drives its loop, over the corners of open land too. Gives drive(car, time)
function driver({ kinds, land, keep, on, roll, open }) {
  // where a wide car may leave the road over open land: past the trees of a plot where nobody lives, or where the owner of a world lets cars in. corner: 0 top left, then clockwise
  function cut(i, j, corner) {
    const q = land(i, j);
    if (!q || q.wild) return null;
    const to = (x, z) =>
        corner === 0 ? [x, z] : corner === 1 ? [PLOT - x, z] : corner === 2 ? [PLOT - x, PLOT - z] : [x, PLOT - z],
      A = to(LANE, 16),
      B = to(16, LANE),
      l = on(i, j),
      free = (V) => !l.some((r) => crosses(r, A, V, 1.2) || crosses(r, V, B, 1.2));
    if (!q.free) {
      const e = (q.cuts || []).find((r) => r[0] === corner);
      return e && free([e[1], e[2]]) ? { via: [e[1], e[2]], jump: !!e[3] } : null;
    }
    return keep(`x${i},${j},${corner}|${l.join(';')}`, () => {
      for (const v of [9, 12, 6.5, 15, 18, 21]) {
        const V = to(v, v);
        if (open(i, j, A, V) && open(i, j, V, B) && free(V)) return { via: V, jump: false };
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
    return keep('w' + c.id + '|' + cuts.map((e) => (e ? e.x + ',' + e.z + (e.jump ? 'j' : '') : '-')).join(';'), () => {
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
          p = N[k],
          l0 = L,
          s = mid(k - 1),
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
          continue;
        }
        // before a bend it swings out a little, away from the yard, so that its back does not cut the corner
        const bend = p[2] !== undefined,
          to = (q, d) => put(p[0] + Math.sign(q[0] - p[0]) * d, p[1] + Math.sign(q[1] - p[1]) * d),
          out = [Math.sign(2 * p[0] - s[0] - z[0]) * OUT, Math.sign(2 * p[1] - s[1] - z[1]) * OUT];
        if (bend) to(s, TURN);
        const c0 = bend ? put(p[0] + out[0], p[1] + out[1]) : put(p[0], p[1]);
        if (bend) to(z, TURN);
        put(z[0], z[1]);
        P.push({ l: l0, n: L - l0, c: c0 - l0 });
      }
      return { V, P, L, m };
    });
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
    if (!P.cut) D = P.l + (u < 0.5 ? (slow(0.5 + u) - 0.5) * 2 * P.c : P.c + slow(u - 0.5) * 2 * (P.n - P.c));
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
    const f = along(tr, D + AXLE),
      g = along(tr, D - AXLE);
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
  return drive;
}
export { streets, cover, outside, crosses, under, LANE, EDGE, LOW, HIGH, BEAT, STRIP, meet };
