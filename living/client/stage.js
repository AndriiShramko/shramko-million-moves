// How the race of a player looks: the road, the channel with its buoys or the tunnel of rings, the start with its name, the coins, and what one rides there. What the course is,
// course.js builds from the data of the move; how one drives there, race.js says. Everything of one course hangs in one group that is counted in the size of its vehicles.
(function () {
  'use strict';
  window.MMStage = function (app, tools) {
    const { T, scene, body } = app,
      W = window.MMRibbon,
      Course = window.MMCourse,
      { GAP, LEFT, RIGHT, CROSS } = W,
      { heap, quad, block, round, geo, col, lit, bright, tyre, PAINT, safe } = tools,
      LH = 12,
      FAR = 170,
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
      list = new Map(),
      at = (R, s, lat, up) => {
        const o = {};
        R.at(s, lat, o);
        return [o.x, o.y + (up || 0), o.z];
      };

    // ---------- what one rides. The nose looks to the north ----------
    const lift = (l, y, z = 0) => l.map((b) => [b[0], b[1] + y, b[2] + z, ...b.slice(3)]);
    const HULL = {
        offroad: (c, c2) => [
          [0, 0.58, 0, 1.2, 0.24, 2.1, c],
          [0, 0.42, 0, 0.8, 0.2, 1.8, '#23262e'],
          [0, 0.8, -0.78, 1.02, 0.2, 0.6, c2],
          [0, 0.5, -1.12, 1.1, 0.2, 0.16, '#23262e'],
          ...[-0.5, 0.5].flatMap((x) => [
            [x, 0.8, 0.8, 0.07, 0.95, 0.07, '#23262e'],
            [x, 0.8, -0.32, 0.07, 0.95, 0.07, '#23262e'],
            [x * 0.7, 1.79, -0.3, 0.2, 0.13, 0.1, '#fff3c0', 'glow'],
          ]),
          [0, 1.74, 0.24, 1.08, 0.06, 1.2, '#23262e'],
          [0, 0.72, 1.08, 0.62, 0.62, 0.16, '#17191e'],
          [0, 0.9, 1.17, 0.24, 0.24, 0.04, '#c9d3dd'],
        ],
        boat: (c, c2) => [
          [0, -0.04, 0.2, 1.36, 0.5, 2.2, c],
          [0, 0.02, -1.1, 1, 0.46, 0.5, c],
          [0, 0.1, -1.5, 0.56, 0.4, 0.4, c],
          [0, 0.46, 0.2, 1.48, 0.1, 2.24, c2],
          [0, 0.48, -1.12, 1.1, 0.1, 0.52, c2],
          [0, 0.5, -1.56, 0.62, 0.1, 0.4, c2],
          [0, 0.56, -0.6, 1.04, 0.36, 0.07, '#9fd8f5'],
          [0, 0.5, 0.62, 0.7, 0.34, 0.2, '#5b6673'],
          [0, 0.22, 1.42, 0.4, 0.7, 0.34, '#23262e'],
          [0, 0.9, 1.42, 0.5, 0.16, 0.44, c2],
        ],
        ship: (c, c2) => [
          [0, 0.08, 0.1, 0.72, 0.56, 2.4, c],
          [0, 0.16, -1.36, 0.5, 0.4, 0.6, c],
          [0, 0.24, -1.8, 0.26, 0.22, 0.36, c2],
          [0, 0.62, -0.35, 0.5, 0.28, 0.9, '#9fe3ff'],
          ...[-1, 1].flatMap((q) => [
            [q * 0.92, 0.22, 0.55, 1.14, 0.1, 1, c2],
            [q * 1.5, 0.06, 0.5, 0.12, 0.46, 1.3, c],
            [q * 0.26, 0.16, 1.36, 0.34, 0.36, 0.3, '#23262e'],
          ]),
          [0, 0.6, 1, 0.1, 0.66, 0.56, c2],
        ],
        submarine: (c, c2) => [
          [0, -0.1, 0, 1.12, 1, 2.2, c],
          [0, 0.02, -1.32, 0.8, 0.76, 0.5, c],
          [0, 0.06, 1.32, 0.7, 0.68, 0.5, c],
          [0, 0.9, -0.1, 0.56, 0.44, 0.8, c2],
          [0, 1.3, -0.3, 0.08, 0.5, 0.08, '#8b93a1'],
          [0, 1.74, -0.4, 0.1, 0.1, 0.3, '#8b93a1'],
          ...[-0.6, 0, 0.6].flatMap((z) =>
            [-1, 1].map((q) => [q * 0.56, 0.26, z, 0.05, 0.28, 0.28, '#fff3c0', 'glow']),
          ),
          [0, 0.5, -1.58, 0.34, 0.2, 0.05, '#fff3c0', 'glow'],
          [0, -0.05, 1.62, 0.1, 0.9, 0.24, c2],
          [0, 0.36, 1.62, 0.94, 0.1, 0.24, c2],
        ],
      },
      SEAT = { offroad: [0.52, 0.1], boat: [0.12, -0.14], ship: null, submarine: null },
      SPACE = { ship: 1, submarine: 1 };
    // the boxes of a player, turned into something of the size of the usual vehicle
    function fit(look, space) {
      let a = [1e9, 1e9, 1e9],
        b = [-1e9, -1e9, -1e9];
      for (const q of look) {
        a = [Math.min(a[0], q[0] - q[3] / 2), Math.min(a[1], q[1]), Math.min(a[2], q[2] - q[5] / 2)];
        b = [Math.max(b[0], q[0] + q[3] / 2), Math.max(b[1], q[1] + q[4]), Math.max(b[2], q[2] + q[5] / 2)];
      }
      const k = Math.min(
          1.9 / Math.max(0.05, b[0] - a[0]),
          3.2 / Math.max(0.05, b[2] - a[2]),
          2.3 / Math.max(0.05, b[1] - a[1]),
        ),
        h = (b[1] - a[1]) * k;
      return {
        k,
        x: (-(a[0] + b[0]) / 2) * k,
        y: -a[1] * k + (space ? 0.35 - h / 2 : 0),
        z: (-(a[2] + b[2]) / 2) * k,
        top: h + (space ? 0.35 - h / 2 : 0),
        back: ((b[2] - a[2]) / 2) * k,
      };
    }
    const flame = () =>
        flame.g ||
        (flame.g = (() => {
          const h = heap();
          for (const x of [-0.26, 0.26]) {
            block(h, x, 0.22, 0.5, 0.2, 0.22, 1, 0, col('#ffb02e'));
            block(h, x, 0.27, 0.3, 0.11, 0.12, 0.7, 0, col('#fff3c0'));
          }
          return geo(h);
        })()),
      screw = () =>
        screw.g ||
        (screw.g = (() => {
          const h = heap();
          block(h, 0, -0.42, 0, 0.16, 0.84, 0.06, 0, col('#e9ecf1'));
          block(h, 0, -0.08, 0, 0.84, 0.16, 0.06, 0, col('#c9d3dd'));
          return geo(h);
        })()),
      wake = () =>
        wake.g ||
        (wake.g = (() => {
          const h = heap(),
            c = col('#f4fdff');
          for (const q of [-1, 1]) {
            quad(h, [q * 0.3, 0.05, 1.2], [q * 0.62, 0.05, 1.1], [q * 1.7, 0.05, 4.4], [q * 1.2, 0.05, 4.4], c);
          }
          quad(h, [-0.24, 0.06, 1.5], [0.24, 0.06, 1.5], [0.42, 0.06, 3.2], [-0.42, 0.06, 3.2], c);
          return geo(h);
        })());
    // no: the number of a virtual driver, undefined for a person, null: nobody sits in it. d: the race, its vehicle may have a look and a colour of its own
    function craft(d, color, no) {
      const robot = no !== null && no >= 0,
        who = robot ? PAINT[no % 8] : safe(color),
        space = SPACE[d.ride];
      if (d.ride === 'car' && !d.look) return tools.kart(d.color && no !== undefined && !robot ? d.color : who, no);
      const g = new T.Group(),
        u = { ws: [], roll: 0, ride: d.ride };
      let b = null;
      const paint = robot || !d.color ? who : d.color;
      if (d.look) {
        const f = fit(d.look, space),
          i = body(d.look, robot ? '#aeb8c4' : undefined);
        i.scale.setScalar(f.k);
        i.position.set(f.x, f.y, f.z);
        b = new T.Group();
        b.add(i);
        if (no !== null)
          b.add(
            body([
              [0, f.top - 0.05, f.back - 0.2, 0.05, 0.8, 0.05, '#e9ecf1'],
              robot
                ? [0, f.top + 0.74, f.back - 0.2, 0.16, 0.16, 0.16, '#3fe0ff', 'glow']
                : [0.27, f.top + 0.42, f.back - 0.2, 0.5, 0.3, 0.04, who],
            ]),
          );
      } // a pennant says who it is
      else {
        const seat = SEAT[d.ride];
        b = body([
          ...HULL[d.ride](paint, robot ? '#3a4048' : '#fffdf7'),
          ...(no === null
            ? []
            : seat
              ? lift(robot ? tools.robot : tools.person(who), ...seat)
              : robot
                ? [
                    [0, 0.95, 0.3, 0.04, 0.3, 0.04, '#5b6673'],
                    [0, 1.24, 0.3, 0.13, 0.13, 0.13, '#3fe0ff', 'glow'],
                  ]
                : lift(tools.person(who).slice(3), -0.06, -0.4)),
        ]);
      }
      g.add(b);
      u.b = b;
      if (d.ride === 'offroad' && !d.look)
        u.ws = [
          [-0.72, -0.76],
          [0.72, -0.76],
          [-0.72, 0.74],
          [0.72, 0.74],
        ].map(([x, z]) => {
          const m = new T.Mesh(tyre(), lit),
            t = new T.Group();
          m.scale.set(0.34, 0.42, 0.42);
          t.position.set(x, 0.42, z);
          t.add(m);
          g.add(t);
          return { t, m };
        });
      if (d.ride === 'ship') {
        u.flame = new T.Mesh(flame(), bright);
        u.flame.position.set(0, 0, 1.3);
        g.add(u.flame);
      }
      if (d.ride === 'submarine') {
        u.screw = new T.Mesh(screw(), lit);
        u.screw.position.set(0, 0.4, 1.8);
        g.add(u.screw);
      }
      if (d.ride === 'boat') {
        u.wake = new T.Mesh(wake(), bright);
        g.add(u.wake);
        u.wake.visible = false;
      }
      g.userData = u;
      if (no !== null) {
        g.traverse((o) => {
          o.castShadow = false;
        });
        if (!space && d.ride !== 'boat') g.add((u.sh = tools.spot().clone()));
      }
      return g;
    }
    // where it is and how it leans: a boat lifts its bow, what flies or dives leans into the bend
    function pose(g, x, y, z, yaw, sl, v, steer, slide, dt) {
      const u = g.userData;
      if (!u.ride || u.ws.length) {
        tools.pose(g, x, y, z, yaw, sl, v, steer, slide, dt);
        return;
      }
      g.position.set(x, y, z);
      g.rotation.order = 'YXZ';
      g.rotation.set(Math.atan(sl || 0), -yaw - (slide || 0) * 0.34, 0);
      const k = Math.min(1, v / 14),
        t = performance.now() / 1000;
      u.lean = (u.lean || 0) + (-(steer || 0) * k - (u.lean || 0)) * Math.min(1, dt * 7);
      if (u.ride === 'boat') {
        u.b.position.y = Math.sin(t * 2.3 + x * 0.3) * 0.05;
        u.b.rotation.x = k * 0.09 + Math.sin(t * 1.7 + z * 0.3) * 0.02;
        u.b.rotation.z = u.lean * 0.16;
        u.wake.visible = v > 2;
        u.wake.scale.set(0.6 + k * 0.5, 1, 0.4 + k * 0.8);
      } else if (u.ride === 'offroad') u.b.rotation.z = u.lean * 0.07;
      else {
        u.b.rotation.z = u.lean * (u.ride === 'ship' ? 0.7 : 0.25);
        if (u.flame) u.flame.scale.set(1, 1, 0.15 + k * (0.9 + Math.sin(t * 40) * 0.12));
        if (u.screw) u.screw.rotation.z += dt * (2 + v);
      }
    }
    // the best lap: the same vehicle, one can see through it
    function shadow(d) {
      const g = craft(d, '#bfe6ff'),
        u = g.userData;
      if (u.sh) {
        g.remove(u.sh);
        u.sh = null;
      }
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

    // ---------- the ways ----------
    // is there room for something of the height h over this place: another floor of the same road may lie above
    const over = (R, x, y, z, r) => {
      let m = 99;
      for (let i = 0; i < R.n; i++) {
        const h = R.y[i] - y;
        if (h > 1.5 && h < m && Math.hypot(R.x[i] - x, R.z[i] - z) < R.hw[i] + r) m = h;
      }
      return m;
    };
    function ground(z, h) {
      const R = z.K.main,
        base = (z.level * LH) / z.frame.s,
        A = {},
        B = {},
        tone = z.d.color || '#d8412f',
        side = z.d.color ? '#23262e' : '#2f7dd1';
      for (let s = 0; s < R.len - 0.01; s += 2) {
        const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
          n = Math.round(s / 2);
        R.at(s, 0, A);
        R.at(e, 0, B);
        const fl = A.fl,
          h0 = A.hw,
          h1 = B.hw;
        if (fl & GAP) continue;
        const p = (S, l, up) => at(R, S, l, up),
          strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c),
          high = A.y - base > 1.2;
        strip(-h0 + 0.5, h0 - 0.5, -h1 + 0.5, h1 - 0.5, 0, col(n % 2 ? '#50545e' : '#4b4f59'));
        const kerb = col(n % 2 ? '#f4f1ea' : tone);
        strip(-h0, -h0 + 0.5, -h1, -h1 + 0.5, 0.02, kerb);
        strip(h0 - 0.5, h0, h1 - 0.5, h1, 0.02, kerb);
        if (n % 4 < 2) strip(-0.09, 0.09, -0.09, 0.09, 0.03, col('#e9e6df'));
        if (high) {
          quad(h, p(s, -h0, 0), p(s, -h0, -0.5), p(e, -h1, -0.5), p(e, -h1, 0), col('#c9ccd3'));
          quad(h, p(s, h0, -0.5), p(s, h0, 0), p(e, h1, 0), p(e, h1, -0.5), col('#c9ccd3'));
          quad(h, p(s, -h0, -0.5), p(s, h0, -0.5), p(e, h1, -0.5), p(e, -h1, -0.5), col('#8f949e'));
        } else
          for (const q of [-1, 1])
            quad(
              h,
              p(s, h0 * q, 0),
              p(e, h1 * q, 0),
              p(e, (h1 + 0.3) * q, base - B.y),
              p(s, (h0 + 0.3) * q, base - A.y),
              col('#8f949e'),
            );
        for (const q of [-1, 1]) {
          if (fl & (CROSS | (q < 0 ? LEFT : RIGHT))) continue;
          const c = col(Math.floor(n / 2) % 2 ? '#f6f3ec' : side),
            k = (l, S, hw, up) => p(S, (hw + l) * q, up);
          quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(0, e, h1, 0.7), k(0, s, h0, 0.7), c);
          quad(h, k(0, s, h0, 0.7), k(0, e, h1, 0.7), k(0.28, e, h1, 0.7), k(0.28, s, h0, 0.7), c);
          quad(
            h,
            k(0.28, s, h0, high ? -0.5 : base - A.y),
            k(0.28, e, h1, high ? -0.5 : base - B.y),
            k(0.28, e, h1, 0.7),
            k(0.28, s, h0, 0.7),
            c.map((v) => v * 0.85),
          );
        }
        if (n % 4 === 0 && Math.abs(A.k) > 0.055 && !(fl & (LEFT | RIGHT | CROSS))) {
          const q = A.k > 0 ? -1 : 1,
            D = q * (h0 + 0.5),
            x = -q * 0.75,
            f = (l, y, w = 0) => {
              const o = p(s, D + l, 0.95 + y);
              return [o[0] - Math.sin(A.yaw) * w, o[1], o[2] + Math.cos(A.yaw) * w];
            };
          quad(h, f(-0.8, 0), f(0.8, 0), f(0.8, 1), f(-0.8, 1), col('#ffd23f'));
          quad(
            h,
            f(-x * 0.5, 0.08, 0.04),
            f(-x * 0.05, 0.08, 0.04),
            f(x * 0.6, 0.5, 0.04),
            f(x * 0.15, 0.5, 0.04),
            col('#23262e'),
          );
          quad(
            h,
            f(x * 0.15, 0.5, 0.04),
            f(x * 0.6, 0.5, 0.04),
            f(-x * 0.05, 0.92, 0.04),
            f(-x * 0.5, 0.92, 0.04),
            col('#23262e'),
          );
        }
        pillar(z, R, A, h0, n, h);
      }
      ends(z, R, h, tone);
      for (const q of [0, 1])
        for (let i = 0; i < 8; i++) {
          const w = R.hw[Math.min(R.n - 1, Math.round(z.K.s0 / R.step))] / 4;
          quad(
            h,
            at(R, z.K.s0 + q * 0.8, (i - 4) * w, 0.05),
            at(R, z.K.s0 + q * 0.8, (i - 3) * w, 0.05),
            at(R, z.K.s0 + q * 0.8 + 0.8, (i - 3) * w, 0.05),
            at(R, z.K.s0 + q * 0.8 + 0.8, (i - 4) * w, 0.05),
            col((i + q) % 2 ? '#17191e' : '#ffffff'),
          );
        }
    }
    // a road over the ground stands on pillars, where no other part of it is in the way
    function pillar(z, R, A, hw, n, h) {
      const low = (z.level * LH) / z.frame.s;
      if (z.level > 0 || A.y - low < 2.5 || n % 7) return;
      for (let i = 0; i < R.n; i += 2)
        if (R.y[i] < A.y - 2.4 && Math.hypot(R.x[i] - A.x, R.z[i] - A.z) < R.hw[i] + 1.2) return;
      block(h, A.x, low, A.z, 0.8, A.y - 0.5 - low, 0.8, A.yaw, col('#b9bdc6'));
      block(h, A.x, A.y - 1, A.z, hw * 1.4, 0.5, 1.1, A.yaw, col('#a4a9b3'));
    }
    // a way from here to there is closed at both ends
    function ends(z, R, h, tone) {
      if (R.closed) return;
      const o = {};
      for (const s of [0.2, R.len - 0.2]) {
        R.at(s, 0, o);
        for (let i = 0; i < 6; i++) {
          const w = o.hw / 3,
            p = {};
          R.at(s, (i - 2.5) * w, p);
          block(h, p.x, p.y, p.z, w, 0.8, 0.3, o.yaw, col(i % 2 ? '#ffffff' : tone));
        }
      }
    }
    function water(z, h) {
      const R = z.K.main,
        base = (z.level * LH) / z.frame.s,
        A = {},
        B = {},
        rim = z.d.color || '#d9c48a';
      for (let s = 0; s < R.len - 0.01; s += 2) {
        const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
          n = Math.round(s / 2);
        R.at(s, 0, A);
        R.at(e, 0, B);
        const h0 = A.hw,
          h1 = B.hw,
          p = (S, l, up) => at(R, S, l, up),
          strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c),
          high = A.y - base > 1.2;
        strip(-h0, h0, -h1, h1, 0, col(n % 2 ? '#1f9fd0' : '#2ba9d9'));
        if (n % 3 === 0) strip(-h0 * 0.5, -h0 * 0.1, -h1 * 0.5, -h1 * 0.1, 0.03, col('#7fd3ee'));
        if (n % 3 === 1) strip(h0 * 0.2, h0 * 0.6, h1 * 0.2, h1 * 0.6, 0.03, col('#7fd3ee'));
        for (const q of [-1, 1]) {
          if (A.fl & CROSS) continue;
          const k = (l, S, hw, up) => p(S, (hw + l) * q, up);
          quad(h, k(-0.18, s, h0, 0.03), k(0, s, h0, 0.03), k(0, e, h1, 0.03), k(-0.18, e, h1, 0.03), col('#eafaff'));
          quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(0.2, e, h1, 0.3), k(0.2, s, h0, 0.3), col(rim));
          quad(
            h,
            k(0.2, s, h0, 0.3),
            k(0.2, e, h1, 0.3),
            k(0.5, e, h1, 0.3),
            k(0.5, s, h0, 0.3),
            col(rim, n % 2 ? 1 : 0.93),
          );
          quad(
            h,
            k(0.5, s, h0, 0.3),
            k(0.5, e, h1, 0.3),
            k(0.7, e, h1, high ? -0.7 : base - B.y),
            k(0.7, s, h0, high ? -0.7 : base - A.y),
            col(rim, 0.8),
          );
        }
        if (high)
          quad(
            h,
            p(s, -h0 - 0.7, -0.7),
            p(s, h0 + 0.7, -0.7),
            p(e, h1 + 0.7, -0.7),
            p(e, -h1 - 0.7, -0.7),
            col('#8b7b52'),
          );
        if (n % 3 === 0 && !(A.fl & CROSS))
          for (const q of [-1, 1]) {
            const o = p(s, (h0 - 0.35) * q, 0);
            round(
              h,
              o[0],
              o[2],
              [
                [0, o[1] - 0.1],
                [0.24, o[1] - 0.1],
                [0.28, o[1] + 0.16],
                [0.15, o[1] + 0.5],
                [0, o[1] + 0.58],
              ],
              7,
              (i) => col(i === 2 ? '#ffffff' : q < 0 ? '#e4572e' : '#2a9d6f'),
            );
          }
        pillar(z, R, A, h0, n, h);
      }
      ends(z, R, h, '#e4572e');
    }
    // rings of light with thin lines between them: one sees the bend before one is there
    function space(z, h) {
      const R = z.K.main,
        TONE = z.d.color ? [z.d.color, '#fffdf7'] : ['#6fe3ff', '#a98bff', '#ff8bd0', '#ffd36b'],
        A = {},
        N = 14,
        spot = (s, a, r) => {
          const o = {};
          R.at(s, Math.cos(a) * r, o);
          return [o.x, o.y + Math.sin(a) * r, o.z];
        },
        tone = (s) => {
          const k = (s / R.len) * TONE.length * (R.closed ? 1 : 0.99),
            i = Math.floor(k) % TONE.length,
            a = col(TONE[i]),
            b = col(TONE[(i + 1) % TONE.length]),
            f = k - Math.floor(k);
          return a.map((v, q) => v + (b[q] - v) * f);
        };
      const ring = (s, w, c, r1) => {
        R.at(s, 0, A);
        const r = A.hw + (r1 || 0);
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2,
            b = ((i + 1) / N) * Math.PI * 2;
          quad(h, spot(s, a, r), spot(s, b, r), spot(s + w, b, r), spot(s + w, a, r), c);
          quad(
            h,
            spot(s, a, r),
            spot(s, b, r),
            spot(s, b, r + 0.22),
            spot(s, a, r + 0.22),
            c.map((v) => v * 0.8),
          );
        }
      };
      const last = R.closed ? R.len - 4 : R.len;
      for (let s = 0; s < last; s += 8) {
        const c = tone(s);
        ring(s, 0.45, c);
      }
      for (let s = 0; s < R.len - 0.01; s += 2) {
        if (Math.round(s / 2) % 4 === 3) continue;
        const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
          c = tone(s).map((v) => v * 0.55);
        for (const a of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
          R.at(s, 0, A);
          const r = A.hw + 0.1;
          quad(h, spot(s, a - 0.03, r), spot(s, a + 0.03, r), spot(e, a + 0.03, r), spot(e, a - 0.03, r), c);
        }
      }
      ring(z.K.s0, 1.2, col('#ffe14d'), 0.3);
      if (z.K.line) ring(z.K.s0 + z.K.goal, 1.2, col('#ffffff'), 0.3);
    }
    // the arch over the start, with the name of the race. Where another floor lies close above there is no room for it, then only its feet stand there
    function arch(z, s, name) {
      const R = z.K.main,
        o = R.at(s, 0, {}),
        w = o.hw + 0.7,
        tone = z.d.color || '#d8412f',
        g = new T.Group(),
        free = over(R, o.x, o.y, o.z, 1.5),
        sky = z.V.way === 'space',
        H = sky ? o.hw + 0.5 : 4.6,
        look = [];
      if (!sky)
        for (const q of [-1, 1])
          look.push([
            q * w,
            z.level > 0 || o.y - (z.level * LH) / z.frame.s > 1.2 ? -0.5 : (z.level * LH) / z.frame.s - o.y,
            0,
            0.5,
            H + 0.5 + (o.y - (z.level * LH) / z.frame.s > 1.2 ? 0 : o.y - (z.level * LH) / z.frame.s),
            0.5,
            '#23262e',
          ]);
      if (free > H + 2) {
        look.push([0, H, 0, 2 * w + 0.9, 1.5, 0.6, name ? tone : '#23262e']);
        if (name) look.push([0, H + 0.12, 0, 2 * w + 0.3, 1.26, 0.68, '#fff3c0', 'words', name]);
        if (!sky)
          for (let i = 0; i < 10; i++)
            look.push([-w + ((i + 0.5) * w) / 5, H - 0.36, 0, w / 5, 0.36, 0.62, i % 2 ? '#17191e' : '#ffffff']);
      }
      if (!look.length) return;
      const b = body(look);
      g.add(b);
      g.position.set(o.x, o.y, o.z);
      g.rotation.y = -o.yaw;
      z.root.add(g);
    }

    // ---------- one course ----------
    function put(m) {
      // what the page knows before it is near: where the road lies
      const d = m.race,
        l = d.road,
        X = l.map((p) => p[0]),
        Y = l.map((p) => p[1]),
        Z = l.map((p) => p[2]),
        x0 = Math.min(...X),
        x1 = Math.max(...X),
        z0 = Math.min(...Z),
        z1 = Math.max(...Z),
        y0 = Math.min(...Y);
      return {
        id: d.id,
        m: m.id,
        ver: d.ver,
        sig: d.sig,
        d,
        V: d.V,
        laps: d.laps,
        name: d.name,
        limit: (d.time || 0) * 1000,
        win: d.win,
        robots: d.robots,
        air: m.track,
        level: Math.floor((y0 + 0.02) / LH),
        mid: [(x0 + x1) / 2, (y0 + Math.max(...Y)) / 2, (z0 + z1) / 2],
        r: Math.max(x1 - x0, z1 - z0) / 2 + 2,
        gone: new Map(),
        yard: [],
        built: false,
        near: false,
        busy: 0,
        root: null,
        hoops: null,
      };
    }
    function draw(z) {
      z.built = true;
      const d = z.d,
        K = (z.K = Course.build(d)),
        R = K.main,
        f = (z.frame = K.frame),
        g = (z.root = new T.Group()),
        h = heap(),
        way = z.V.way;
      z.deep = K.deep;
      g.position.set(f.x, 0, f.z);
      g.scale.setScalar(f.s);
      (way === 'ground' ? ground : way === 'water' ? water : space)(z, h);
      const m = new T.Mesh(geo(h), way === 'space' ? bright : lit);
      m.castShadow = way !== 'space';
      m.receiveShadow = way !== 'space';
      g.add(m);
      arch(z, K.s0, d.name);
      if (K.line) arch(z, K.s0 + K.goal, '');
      const c = new T.CylinderGeometry(0.5, 0.5, 0.12, 16);
      c.rotateX(Math.PI / 2);
      const k = new T.Color('#e39a4f').convertSRGBToLinear();
      z.coins = new T.InstancedMesh(
        c,
        new T.MeshLambertMaterial({ color: k, emissive: k.clone().multiplyScalar(0.45) }),
        Math.max(1, K.coins.length),
      );
      z.coins.count = 0;
      z.coins.frustumCulled = false;
      g.add(z.coins);
      const S = {};
      for (const i of [0, 1, 2]) {
        const q = K.slots[i],
          v = craft(d, ['#d8412f', '#ffd23f', '#2f7dd1'][i], null);
        R.at(K.s0 - q.back, q.lat, S);
        pose(v, S.x, S.y, S.z, S.yaw, S.sl, 0, 0, 0, 0);
        g.add(v);
        z.yard.push(v);
      }
      R.at(K.s0, 0, S);
      z.door = out(z, [S.x, S.y + (way === 'space' ? S.hw + 3 : 7), S.z]);
      const x0 = Math.min(...R.x),
        x1 = Math.max(...R.x),
        z0 = Math.min(...R.z),
        z1 = Math.max(...R.z),
        size = Math.max(x1 - x0, z1 - z0);
      z.box = [x0, z0, size];
      z.eye = [(x0 + x1) / 2 + size * 0.3, Math.max(...R.y) + size * 0.55 + 8, (z0 + z1) / 2 + size * 0.75 + 8];
      z.look = [(x0 + x1) / 2, (Math.min(...R.y) + Math.max(...R.y)) / 2, (z0 + z1) / 2];
      if (z.air) {
        z.hoops = tools.frames(z.air.gates);
        scene.add(z.hoops);
      }
      z.root.visible = false;
      scene.add(g);
      return z;
    }
    const out = (z, p) => [z.frame.x + p[0] * z.frame.s, p[1] * z.frame.s, z.frame.z + p[2] * z.frame.s];
    function drop(z) {
      list.delete(z.id);
      z.near = false;
      if (!z.built) return;
      scene.remove(z.root);
      if (z.hoops) {
        scene.remove(z.hoops);
        z.hoops.geometry.dispose();
      }
      for (const m of z.root.children) if (m.isMesh) m.geometry.dispose();
    }
    // the races on the land that the page has loaded. keep: somebody drives there, it stays until that one gets out
    let syncAt = 0;
    function sync(now, keep) {
      if (now < syncAt) return;
      syncAt = now + 400;
      const here = new Map();
      for (const c of app.CH.values()) for (const m of (c.d && c.d.moves) || []) if (m.race) here.set(m.race.id, m);
      for (const z of [...list.values()]) {
        const m = here.get(z.id);
        if (z === keep ? m && m.race.ver !== z.ver : !m || m.race.ver !== z.ver) drop(z);
      }
      for (const m of here.values()) if (!list.has(m.race.id)) list.set(m.race.id, put(m));
    }

    const m4 = new T.Matrix4(),
      q4 = new T.Quaternion(),
      v4 = new T.Vector3(),
      one = new T.Vector3(1, 1, 1),
      up = new T.Vector3(0, 1, 0);
    let aim = null;
    // before every picture. eye: who looks, flying: with the gates of the drones, goal: the gate a drone has to pass next, keep: the course where this page drives
    function frame(now, seen, eye, flying, goal, keep) {
      sync(now, keep);
      let fresh = false,
        next = null;
      for (const z of [...list.values(), ...(keep && keep.root && list.get(keep.id) !== keep ? [keep] : [])]) {
        const near = z === keep || (seen(z.level) && Math.hypot(eye.x - z.mid[0], eye.z - z.mid[2]) < FAR + z.r);
        if (near && !z.built && !fresh) {
          fresh = true;
          draw(z);
        }
        z.near = near && z.built;
        if (!z.built) continue;
        z.root.visible = z.near;
        if (z.hoops) z.hoops.visible = z.near && !!flying;
        if (!z.near) continue;
        for (const v of z.yard) v.visible = now > z.busy;
        const a = now / 620,
          e = [(eye.x - z.frame.x) / z.frame.s, eye.y / z.frame.s, (eye.z - z.frame.z) / z.frame.s];
        let n = 0;
        z.K.coins.forEach((c, i) => {
          if (
            (z.gone.get(i) || 0) > now ||
            (Math.abs(c[0] - e[0]) < 3.2 && Math.abs(c[2] - e[2]) < 3.2 && Math.abs(c[1] - e[1]) < 3)
          )
            return;
          q4.setFromAxisAngle(up, a + i * 0.4);
          z.coins.setMatrixAt(n++, m4.compose(v4.set(c[0], c[1] + Math.sin(a * 1.6 + i) * 0.08, c[2]), q4, one));
        });
        z.coins.count = n;
        z.coins.instanceMatrix.needsUpdate = true;
        if (flying && goal && z.air && z.air.gates.some((q) => q.x === goal.x && q.y === goal.y && q.z === goal.z))
          next = goal;
      }
      if (next && !aim) scene.add((aim = tools.next1()));
      if (aim && (aim.visible = !!next)) {
        const k = next.size * (1.03 + 0.03 * Math.sin(now / 160));
        aim.position.set(next.x, next.y, next.z);
        aim.rotation.y = (-next.turn * Math.PI) / 180;
        aim.scale.set(k, k, 1);
      }
    }
    return { list, frame, draw, craft, pose, shadow, out };
  };
})();
