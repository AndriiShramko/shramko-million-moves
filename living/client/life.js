// The animals, the cars and the things in the sky on the page. Where each one is says ways.js (the server asks the same file), what it looks like and
// what it answers says life/<kind>.json. Here they are drawn, all of them together as a few meshes, and a tap on one of them does something with it at once.
// Whoever asked the browser for less motion sees them stand still; only what is high and far goes on.
(function () {
  'use strict';
  window.MMLife = function (app) {
    const { S, T, scene, A, CH, target, cam, LH, burst } = app,
      TAU = Math.PI * 2,
      { sin, cos, min, max, hypot, abs, floor, atan2 } = Math,
      touch = matchMedia('(pointer: coarse)').matches,
      calm = matchMedia('(prefers-reduced-motion: reduce)'),
      store = (v) => {
        try {
          if (v) sessionStorage.mmHint = v;
          return sessionStorage.mmHint;
        } catch (e) {
          return v;
        }
      };
    const BOX = 1200,
      HAZE = 90,
      LAMPS = 200,
      WHEELS = 200,
      CROWD = () => (min(innerWidth, innerHeight) < 600 ? 25 : 42),
      LATE = 0.45,
      FREE = { free: true },
      WILD = { free: true, wild: true };
    let K = null,
      W = null,
      load = 0,
      run = '',
      clock = 0,
      still = 0,
      pickAt = 0,
      shy = [],
      pull = null,
      seenN = 0,
      told = 0;
    const V = new Map(),
      on = new Map(),
      mine = new Map();

    // ---------- what is drawn: every box of every creature is one line in these meshes ----------
    const cube = new T.BoxGeometry(1, 1, 1),
      round = new T.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2),
      mesh = (mat, n, shade, form) => {
        const m = new T.InstancedMesh(form || cube, mat, n);
        m.frustumCulled = false;
        m.count = 0;
        m.userData.top = n;
        m.castShadow = m.receiveShadow = !!shade;
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.instanceColor.setUsage(T.DynamicDrawUsage);
        scene.add(m);
        return m;
      };
    const body = mesh(new T.MeshLambertMaterial(), BOX, true),
      wheel = mesh(new T.MeshLambertMaterial(), WHEELS, false, round),
      lamp = mesh(new T.MeshBasicMaterial(), LAMPS),
      haze = mesh(new T.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false }), HAZE);
    haze.renderOrder = 3;
    const put = (m, q, c) => {
        if (m.count >= m.userData.top) return;
        m.setMatrixAt(m.count, q);
        m.instanceColor.setXYZ(m.count, c.r, c.g, c.b);
        m.count++;
      },
      done = (m) => {
        m.visible = m.count > 0;
        for (const [a, n] of [
          [m.instanceMatrix, 16],
          [m.instanceColor, 3],
        ]) {
          a.updateRange.offset = 0;
          a.updateRange.count = m.count * n;
          a.needsUpdate = m.count > 0;
        }
      };
    const hue = (c) => new T.Color(c).convertSRGBToLinear(),
      WHITE = hue('#ffffff'),
      WARM = hue('#ffe2a0'),
      BOWL = hue('#c8553d'),
      CORD = hue('#4a4f58');
    const M = new T.Matrix4(),
      B = new T.Matrix4(),
      H = new T.Matrix4(),
      Q = new T.Matrix4(),
      R = new T.Matrix4(),
      E = new T.Euler(0, 0, 0, 'YXZ'),
      P3 = new T.Vector3(),
      eyes = new T.Frustum(),
      ball = new T.Sphere(),
      one = new T.Vector3(),
      spin = new T.Quaternion();
    // turned by rx, ry, rz around a point: into o
    const about = (o, p, rx, ry, rz) => {
      o.makeRotationFromEuler(E.set(rx, ry, rz));
      const e = o.elements;
      e[12] = p[0] - e[0] * p[0] - e[4] * p[1] - e[8] * p[2];
      e[13] = p[1] - e[1] * p[0] - e[5] * p[1] - e[9] * p[2];
      e[14] = p[2] - e[2] * p[0] - e[6] * p[1] - e[10] * p[2];
      return o;
    };
    // the boxes of one coat, made ready once: where each part turns, how large it is
    const forms = new Map();
    function form(c) {
      const l = W.look(c);
      let f = forms.get(l);
      if (f) return f;
      const k = K[c.kind],
        tail = l.find((b) => b[7] === 'tail');
      f = { b: [], leg: 0, tall: 0.3, ext: 0.3, neck: k.neck || [0, 0.5, 0.3], rump: k.rump || [0, 0.2, -0.3] };
      for (const b of l) {
        const p = b[7] || '',
          s = b[0] >= 0 ? 1 : -1,
          y = b[1] + b[4] / 2;
        if (p === 'leg') f.leg = max(f.leg, b[4]);
        f.tall = max(f.tall, b[1] + b[4]);
        f.ext = max(f.ext, abs(b[0]) + b[3] / 2, abs(b[2]) + b[5] / 2);
        f.b.push({
          m: new T.Matrix4().makeScale(b[3], b[4], b[5]).setPosition(b[0], y, b[2]),
          b,
          c: hue(b[6]),
          p,
          s,
          fore: b[2] > 0,
          big: max(b[3], b[4], b[5]),
          at:
            p === 'tail'
              ? [tail[0], tail[1] + tail[4] / 2, tail[2] + tail[5] / 2]
              : p === 'wing'
                ? [b[0] - (s * b[3]) / 2, y, b[2]]
                : p === 'ear'
                  ? [b[0], b[1], b[2]]
                  : p === 'leg'
                    ? [b[0], b[1] + b[4], b[2]]
                    : [b[0], y, b[2]],
        });
      }
      forms.set(l, f);
      return f;
    }

    // ---------- how one holds itself ----------
    // up: the body turned up at the front, low: lying, hip: only the back is down, nod and turn: the head, wag: the tail, hind: how much of the hind legs is seen
    const POSE = { up: 0, low: 0, hip: 0, nod: 0, turn: 0, wag: 0, hind: 1 };
    function pose(v, s, t) {
      const p = v.pose,
        hop = v.K.way === 'hop',
        q = s.q || 0,
        o = Object.assign({}, POSE),
        sway = sin(t * 1.7 + v.r * 9) * 0.25;
      o.wag = sway;
      if (s.v) {
        if (hop) o.up = -0.25 * min(1, s.y * 3);
        o.nod = hop ? 0.12 : sin(s.d * 5) * 0.05;
      } else if (s.act === 'sit') {
        o.up = 0.6;
        o.hip = 1;
        o.nod = 0.52;
        o.hind = 0.35;
        o.turn = sin(t * 0.5 + v.r * 7) * 0.5;
      } else if (s.act === 'look' || s.act === 'wait') {
        if (hop) {
          o.up = 0.85;
          o.nod = 0.75;
          o.hind = 0.3;
        }
        o.turn = sin(t * 1.1 + v.r * 5) * 0.75;
      } else if (s.act === 'eat') {
        o.nod = 0.85 + sin(t * 8) * 0.1;
        o.up = -0.1;
      } else if (s.act === 'wash') {
        o.up = 0.55;
        o.hip = 1;
        o.hind = 0.35;
        o.nod = 0.95 + sin(t * 7) * 0.16;
        o.turn = sin(t * 0.6 + v.r) * 0.55;
      } else if (s.act === 'lie') {
        o.low = 1;
        o.nod = 0.1 + sin(t * 0.8) * 0.05;
      } else if (s.act === 'wag') {
        o.wag = sin(t * 15) * 0.75;
        o.turn = sin(t * 2) * 0.2;
      } else if (s.act === 'glad') {
        o.wag = sin(t * 15) * 0.75;
        o.up = hop ? 0.5 : 0;
      } else if (s.act === 'purr') {
        o.wag = sin(t * 3) * 0.5;
        o.nod = sin(t * 2.4) * 0.16;
        o.turn = sin(t * 1.3) * 0.35;
      }
      const k = v.fresh ? 1 : 1 - Math.exp(-v.dt * 9);
      for (const n in o) p[n] += (o[n] - p[n]) * (n === 'wag' ? 1 : k);
      return p;
    }
    // one body of boxes at the matrix M
    function draw(v, s, t, small, flap) {
      const f = v.f,
        p = v.pose,
        drop = (p.low * 0.86 + p.hip * (f.leg > 0.2 ? 0.74 : 0)) * f.leg,
        swing = s.v && v.K.way !== 'hop' ? sin(s.d * (f.leg > 0.4 ? 3.6 : 6)) * 0.62 : 0,
        bent = abs(p.up) > 0.01 || drop > 0.005;
      if (bent) {
        about(B, f.rump, -p.up, 0, 0);
        B.elements[13] -= drop;
        B.premultiply(M);
      } else B.copy(M);
      H.multiplyMatrices(B, about(Q, f.neck, p.nod, p.turn, 0));
      for (const b of f.b) {
        if (b.big < small) continue;
        let m = B;
        if (b.p === 'head') m = H;
        else if (b.p === 'ear') {
          m = R.multiplyMatrices(
            H,
            about(Q, b.at, -0.12 - (s.v ? 0.5 : 0) + max(0, sin(t * 2.3 + v.r * 20 + b.s)) * 0.16, 0, b.s * -0.08),
          );
        } else if (b.p === 'tail') m = R.multiplyMatrices(B, about(Q, b.at, 0, p.wag, 0));
        else if (b.p === 'wing') m = R.multiplyMatrices(B, about(Q, b.at, 0, 0, b.s * flap));
        else if (b.p === 'prop') m = R.multiplyMatrices(B, about(Q, b.at, 0, 0, t * 31));
        else if (b.p === 'wheel') {
          put(wheel, Q.multiplyMatrices(R.multiplyMatrices(M, about(Q, b.at, s.d / (b.b[4] / 2), 0, 0)), b.m), b.c);
          continue;
        } else if (b.p === 'leg') {
          const h = b.fore
            ? 1 + (max(0, sin(p.up)) * (b.b[2] - f.rump[2]) - drop) / b.b[4]
            : min(p.hind, 1 - p.low * 0.85);
          m = R.multiplyMatrices(
            M,
            about(
              Q,
              b.at,
              v.K.way === 'hop' ? (b.fore ? -1 : 1) * min(1, s.y * 3) * 0.9 : swing * (b.fore === b.s > 0 ? 1 : -1),
              0,
              0,
            ),
          );
          Q.makeScale(b.b[3], b.b[4] * h, b.b[5]).setPosition(b.b[0], b.b[1] + (b.b[4] * h) / 2, b.b[2]);
          if (h > 0.06) put(body, Q.premultiply(m), b.c);
          continue;
        }
        put(b.p === 'lamp' ? lamp : body, Q.multiplyMatrices(m, b.m), b.c);
      }
    }
    const loose = (x, y, z, w, h, d, a, c, m, pitch) => {
      spin.setFromEuler(E.set(pitch || 0, a, 0));
      put(m || body, Q.compose(P3.set(x, y, z), spin, one.set(w, h, d)), c);
    };

    // ---------- who is here ----------
    const hero = () => {
        const me = app.me;
        return me && !me.guest ? A.get(me.hero) : null;
      },
      who = (e) => () => {
        const a = A.get(e.by);
        return a && !a.lv ? { x: a.x, z: a.z, a: a.a } : null;
      };
    // the land as this page knows it: what it has not heard of yet has nobody
    const land = (i, j) => {
      const ch = CH.get(app.numOf(i, j));
      if (!ch) return null;
      if (ch.wild) return WILD;
      if (ch.trees) return FREE;
      return ch.d
        ? ch.d.lifeOf || (ch.d.lifeOf = { life: ch.d.life || [], cuts: ch.d.cuts || [], shut: ch.d.shut || 0 })
        : null;
    };
    async function start() {
      if (load) return;
      load = 1;
      try {
        const r = await app.get('life?lang=' + encodeURIComponent(S.tongue || 'en'));
        K = r.kinds;
        W = window.WAYS.make(K, land);
        pull = r.banner && !store() ? { b: r.banner, after: performance.now() + 25000 } : null;
      } catch (e) {
        load = 0;
        setTimeout(start, 20000);
      }
    }
    const eventOf = (id) => {
      const e = on.get(id);
      return e && e.to > clock ? e : null;
    };
    // the rows of the server: what somebody did to a creature. What I did myself has begun a moment earlier on this page
    function live(rows, r) {
      if (r !== run) {
        if (run) load = 0;
        /* another server may know other kinds */ run = r;
        on.clear();
        mine.clear();
        V.clear();
        seenN = told = 0;
      }
      if (!load) start();
      const now = performance.now();
      on.clear();
      shy = [];
      for (const e of rows || []) {
        seenN = max(seenN, e.n);
        if (e.w === 'shy') {
          shy.push(e.by);
          if (app.me && e.by === app.me.hero && e.n > told) {
            told = e.n;
            if (e.to - e.at > 30 && clock && clock - e.at < 20)
              app.toast(S.say('yShy', { n: Math.round((e.to - e.at) / 60) }), 6000);
          }
          continue;
        }
        const own = mine.get(e.c);
        if (own && own.n === e.n) e.at = own.at;
        on.set(e.c, e);
      }
      for (const [id, e] of mine) {
        if (e.local ? e.to < clock : now > e.till) mine.delete(id);
        else if (e.local || e.n > seenN || !on.has(id)) on.set(id, e);
      }
    }
    function choose() {
      const eye = app.F.on ? app.F.eye.position : null,
        x = eye ? eye.x : target.x,
        z = eye ? eye.z : target.z - app.dist * 0.12,
        r = eye ? 100 : min(118, 20 + app.dist * 1.05),
        l = W.near(x, z, r, clock)
          .map(([c, s]) => ({ c, d: hypot(s.x - x, s.z - z) * (c.id[0] === 'a' ? 1 : 0.8) }))
          .sort((a, b) => a.d - b.d);
      for (const e of on.values()) {
        const c = W.get(e.c);
        if (c && !l.some((q) => q.c.id === c.id)) {
          const s = W.place(c, clock, e, who(e));
          if (hypot(s.x - x, s.z - z) < r) l.unshift({ c, d: 0 });
        }
      }
      let room = CROWD();
      const keep = new Set();
      for (const q of l) {
        const k = K[q.c.kind],
          n = k.way === 'flock' ? k.many || 5 : 1;
        if (n > room) continue;
        room -= n;
        keep.add(q.c.id);
        let v = V.get(q.c.id);
        if (!v)
          V.set(
            q.c.id,
            (v = {
              c: q.c,
              K: k,
              f: form(q.c),
              k: 0,
              r: W_dice(q.c.id),
              pose: Object.assign({}, POSE),
              ox: 0,
              oz: 0,
              oa: 0,
              up: 0,
              fresh: 1,
              jolt: 0,
            }),
          );
        else v.c = q.c;
      }
      for (const v of V.values()) v.stay = keep.has(v.c.id);
    }
    const W_dice = (s) => {
      let h = 7;
      for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0;
      return window.WAYS.dice(h, 3);
    };

    // ---------- every frame ----------
    // where it is drawn: the pure place, and for a moment the rest of what it has left when something changed its way all at once
    function settle(v, t, dt) {
      const e = eventOf(v.c.id),
        ground = v.c.id[0] === 'a' || v.c.id[0] === 'c',
        fix = calm.matches && ground && !(e && e.w === 'ride'),
        T1 = fix ? (e ? (e.at + min(e.to, e.at + 60)) / 2 : still) : t;
      let s = W.place(v.c, T1, e, e ? who(e) : null);
      if (fix) {
        if (!e && s.v && v.c.id[0] === 'a') for (let k = 1; k < 26 && s.v; k++) s = W.place(v.c, still + k, null);
        s.v = 0;
        if (s.air) {
          s.y = 0;
          s.air = 0;
        }
      }
      if (W.animal(v.c) && shy.length) W.apart(s, shy.map((id) => A.get(id)).filter(Boolean));
      v.e = e;
      if (v.fresh) {
        v.px = s.x;
        v.pz = s.z;
        v.pa = s.a;
      }
      const dx = s.x - v.px,
        dz = s.z - v.pz,
        d = hypot(dx, dz);
      if (d > (s.air ? 14 : v.K.speed * 2.4 + 2) * dt + 0.12) {
        if (d < 14 && !fix) {
          v.ox -= dx;
          v.oz -= dz;
        } else {
          v.ox = v.oz = 0;
          v.k = min(v.k, 0.2);
        }
      }
      const da = atan2(sin(s.a - v.pa), cos(s.a - v.pa));
      if (abs(da) > 7 * dt + 0.1) v.oa -= da;
      v.px = s.x;
      v.pz = s.z;
      v.pa = s.a;
      const g = Math.exp(-dt * 2.6);
      v.ox *= g;
      v.oz *= g;
      v.oa = atan2(sin(v.oa), cos(v.oa)) * Math.exp(-dt * 6);
      const own = hypot(v.ox, v.oz);
      if (own > 0.25 && !s.v && ground) {
        s.v = 1;
        s.act = '';
        s.d = own * 1.6;
      }
      s.x += v.ox;
      s.z += v.oz;
      s.a += v.oa;
      return s;
    }
    // planes and paragliders keep above what people have built in the sky
    function over(v, s, dt) {
      let top = 0;
      for (const k of [0, 14]) {
        const ch = CH.get(app.plotOf(s.x + sin(s.a) * k, s.z + cos(s.a) * k));
        if (ch) for (const n of ch.used) top = max(top, n);
      }
      const want = top > 0 ? max(0, (top + 1) * LH + 5 - s.y) : 0;
      v.up = v.fresh ? want : v.up + (want - v.up) * min(1, dt * 1.1);
      return v.up;
    }
    function frame(T0, dt, night) {
      body.count = wheel.count = lamp.count = haze.count = 0;
      if (flag) flag.visible = false;
      const show = W && T0 > 0 && app.vis(0);
      if (show) {
        if (!clock || abs(T0 - clock) > 1.5) {
          clock = T0;
          if (!still) still = T0;
          for (const v of V.values()) v.fresh = 1;
        } else clock += dt + (T0 - clock - dt) * min(1, dt * 1.2);
        const t = clock,
          now = performance.now();
        if (now > pickAt) {
          pickAt = now + 400;
          choose();
        }
        const eye = app.F.on ? app.F.eye : cam,
          far = app.F.on ? 60 : app.dist,
          high = app.high();
        eye.updateMatrixWorld();
        eyes.setFromProjectionMatrix(R.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
        for (const [id, v] of V) {
          v.dt = dt;
          v.k = max(0, min(1, v.k + (v.stay ? dt : -dt) * 2.4));
          if (!v.stay && v.k <= 0) {
            V.delete(id);
            continue;
          }
          const s = settle(v, t, dt),
            air = v.c.id[0] === 'p' || v.c.id[0] === 'y';
          if (air) s.y += over(v, s, dt);
          v.s = s;
          v.jolt = max(0, v.jolt - dt * 2.6);
          const size = (v.K.size || 1) * v.k * (s.s === undefined ? 1 : s.s),
            near = air ? min(1, max(0, (eye.position.distanceTo(P3.set(s.x, s.y, s.z)) - 7) / 6)) : 1;
          ball.center.set(s.x, s.y + 1, s.z);
          ball.radius = air ? 34 : v.K.way === 'flock' ? 8 : 5;
          v.seen = size * near > 0.02 && (!air || high) && eyes.intersectsSphere(ball);
          if (!v.seen) {
            v.fresh = 0;
            continue;
          }
          const y =
              s.y +
              (v.jolt ? abs(sin(v.jolt * Math.PI * 2)) * 0.3 * v.jolt : 0) +
              (s.act === 'glad' ? abs(sin(t * 7)) * 0.1 : 0),
            k = size * near,
            small = (1.3 * eye.position.distanceTo(ball.center)) / innerHeight;
          pose(v, s, t);
          const set = (x, h, z, a, tilt, roll) => {
            spin.setFromEuler(E.set(tilt, a, roll));
            M.compose(P3.set(x, h, z), spin, one.set(k, k, k));
          };
          if (v.K.way === 'flock') flock(v, s, t, set, small);
          else {
            set(
              s.x,
              y,
              s.z,
              s.a,
              v.K.way === 'hop' ? -min(1, s.y * 2) * 0.1 : s.rough && s.v ? sin(s.d * 1.9) * 0.045 : 0,
              -(s.roll || 0) + (s.rough && s.v ? sin(s.d * 1.3) * 0.05 : 0),
            );
            draw(v, s, t, small, 0);
          }
          v.fresh = 0;
          if (v.K.trail)
            for (let i = 1; i < 15; i++) {
              const q = W.base(v.c, t - i * 0.28 - 0.25),
                w = 0.22 + i * 0.035;
              loose(q.x, q.y + v.up + 0.3, q.z, w, w * 0.6, 3.4, q.a, WHITE, haze);
            }
          if (night > 0.35 && v.K.way === 'drive' && small < 0.2)
            loose(s.x + sin(s.a) * 4.6, 0.12 + y, s.z + cos(s.a) * 4.6, 1.7, 0.02, 5.6, s.a, WARM, haze);
          if (s.rough && s.v && !calm.matches && Math.random() < dt * 9)
            burst(s.x - sin(s.a) * 1.4, 0.2, s.z - cos(s.a) * 1.4, '#c9b48a', 1, 0.7, 1.4, 5);
          const e = v.e;
          if (e && e.v === 'feed' && s.act === 'eat')
            loose(
              s.x + sin(s.a) * (v.f.neck[2] + 0.5),
              0.08,
              s.z + cos(s.a) * (v.f.neck[2] + 0.5),
              0.42,
              0.16,
              0.42,
              s.a,
              BOWL,
            );
          if (e && e.hearts && s.near && v.heart !== e.n) {
            v.heart = e.n;
            burst(s.x, y + v.f.tall, s.z, ['#ff7a9a', '#ffb3c4'], 7, 0.9, 3, 2.4);
          }
          if (e && e.w === 'ride')
            (e.u || []).forEach((id, i) => {
              const a = A.get(id);
              if (!a) return;
              const q = v.K.seat || [0, v.f.tall, 0];
              P3.set(q[0] + [0, 0.5, -0.5][i % 3], q[1], q[2] - (i ? 0.5 : 0));
              set0(v, s, y, k);
              P3.applyMatrix4(M);
              a.g.position.copy(P3);
              a.g.rotation.set(0, s.a, 0);
              a.g.visible = true;
              a.x = P3.x;
              a.z = P3.z;
              a.aboard = now;
            });
        }
        cloth(t);
        if (!app.F.on) trip();
      } else if (!show) for (const v of V.values()) v.seen = 0;
      done(body);
      done(wheel);
      done(lamp);
      done(haze);
    }
    const set0 = (v, s, y, k) => {
      const p = P3.clone();
      spin.setFromEuler(E.set(0, s.a, -(s.roll || 0)));
      M.compose(one.set(s.x, y, s.z), spin, new T.Vector3(k, k, k));
      P3.copy(p);
    };
    // birds of one flock: apart on the ground, each in its own time; in the air close together behind the first one
    function flock(v, s, t, set, small) {
      const n = v.K.many || 5,
        up = min(1, s.y / 2.5);
      for (let i = 0; i < n; i++) {
        const g = i * 2.4 + v.r * 9,
          r = i ? 0.55 + i * 0.24 : 0,
          bx = sin(g) * r,
          bz = cos(g) * r,
          row = Math.ceil(i / 2),
          sd = i % 2 ? 1 : -1,
          fx = sd * row * 0.62,
          fz = -row * 0.7 + sin(t * 1.9 + i * 2) * 0.12,
          x = s.x + bx * (1 - up) + (fx * cos(s.a) + fz * sin(s.a)) * up,
          z = s.z + bz * (1 - up) + (-fx * sin(s.a) + fz * cos(s.a)) * up,
          own = s.a + (1 - up) * (g + floor(t / 3 + i * 0.37) * 1.3),
          beat = t * 15 + i * 1.7,
          pk = max(0, sin(t * 5 + i * 2.1));
        v.pose.nod = up > 0.05 ? 0 : pk * 0.95;
        v.pose.up = v.pose.low = 0;
        set(
          x,
          s.y + (up > 0.05 ? sin(t * 2.6 + i * 1.9) * 0.16 : max(0, sin(t * 6 + i * 3.1) - 0.86) * 0.7),
          z,
          own,
          0,
          0,
        );
        draw(v, s, t, small, up > 0.05 ? sin(beat) * 0.75 : -1.15);
      }
    }

    // ---------- the plane that pulls a cloth: a problem of a person that people have solved. Once a visit ----------
    let flag = null;
    function cloth(t) {
      if (!pull || app.F.on) return;
      if (!pull.v) {
        if (performance.now() < pull.after || store()) {
          if (store() && !pull.v) pull = null;
          return;
        }
        const half = ((app.dist * 0.62 * innerWidth) / innerHeight) * 0.55;
        for (const v of V.values())
          if (v.K.way === 'line' && v.s && abs(v.s.z - target.z) < app.dist * 0.45) {
            const ahead = (target.x - v.s.x) * sin(v.s.a);
            if (ahead > half * 0.8 && ahead < half + 60) {
              pull.v = v;
              break;
            }
          }
        if (!pull.v) return;
        pull.v.pull = pull.b;
      }
      const v = pull.v,
        s = v.s;
      if (V.get(v.c.id) !== v || !s || (pull.met && !v.seen)) {
        if (pull.met) {
          store('1');
          pull = null;
        } else pull.v = null;
        if (!pull && flag) {
          scene.remove(flag);
          flag.material.map.dispose();
          flag = null;
        }
        return;
      }
      if (v.seen) pull.met = 1;
      if (!flag) {
        const text = S.say('yBanner', { what: pull.b.title }),
          cv = document.createElement('canvas'),
          c = cv.getContext('2d'),
          F = "800 92px system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
        c.font = F;
        const w = min(2048, Math.ceil(c.measureText(text).width) + 90);
        cv.width = w;
        cv.height = 150;
        c.fillStyle = '#fffaf0';
        c.fillRect(0, 0, w, 150);
        c.fillStyle = '#e8543f';
        c.fillRect(0, 0, w, 9);
        c.fillRect(0, 141, w, 9);
        c.font = F;
        c.fillStyle = '#1d2f5c';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, w / 2, 80, w - 60);
        const map = new T.CanvasTexture(cv);
        map.encoding = T.sRGBEncoding;
        map.anisotropy = 4;
        flag = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
        flag.userData.w = w / 150;
        flag.frustumCulled = false;
        scene.add(flag);
      }
      const h = min(3.4, max(2, app.dist / 20)),
        w = flag.userData.w * h,
        d = sin(s.a) < 0 ? -1 : 1;
      flag.visible = v.seen;
      flag.scale.set(w, h, 1);
      flag.position.set(s.x - d * (w / 2 + 6), s.y - 0.2 + sin(t * 1.7) * 0.15, s.z);
      flag.rotation.set(-0.62, 0, sin(t * 1.3) * 0.012);
      if (v.seen) loose(s.x - d * 4.2, s.y + 0.2, s.z, 0.05, 0.05, 4, (d * Math.PI) / 2, CORD);
    }

    // ---------- a tap ----------
    // the creature under this point of the screen: { v, d: how far beside it, r }. A finger comes later than the eye, so the way of the last moment counts
    // as well; wide: nothing else is there, so close beside it is meant for it too, and the person does not walk off instead
    function at(x, y, wide) {
      let hit = null;
      const on = (s, y0, back) => {
        P3.set(s.x - sin(s.a) * back, s.y + y0, s.z - cos(s.a) * back).project(cam);
        return P3.z > 1 ? null : [((P3.x + 1) / 2) * innerWidth, ((1 - P3.y) / 2) * innerHeight];
      };
      for (const v of V.values()) {
        if (!v.seen || !v.s) continue;
        const s = v.s,
          a = on(s, v.f.tall * 0.5, 0),
          b = a && on(s, v.f.tall * 0.5, s.v || s.air ? LATE * v.K.speed : 0);
        if (!b) continue;
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          l = dx * dx + dy * dy,
          k = l > 1 ? max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0,
          r =
            max(touch ? 30 : 18, ((v.K.way === 'flock' ? 2 : v.f.ext) * innerHeight) / app.dist) +
            (wide ? (touch ? 26 : 12) : 0),
          d = hypot(a[0] + dx * k - x, a[1] + dy * k - y);
        if (d < r && (!hit || d < hit.d)) hit = { v, d, r };
      }
      return hit;
    }
    const words = (v) => v.K.words[S.tongue] || v.K.words[String(S.tongue).split('-')[0]] || v.K.words.en,
      cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
      riding = () => {
        const me = app.me;
        if (!me) return null;
        for (const e of on.values()) if (e.w === 'ride' && (e.u || []).includes(me.hero)) return e;
        return null;
      };
    function card(v, text, verb, more) {
      const w = words(v),
        h = hero(),
        e = riding(),
        aboard = e && e.c === v.c.id,
        b = [];
      if (more && more.id) b.push({ id: 'prob', t: S.yShow, hot: 1 });
      if (aboard) b.push({ id: 'off', t: S.yOff, hot: 1 });
      else
        for (const k of Object.keys(v.K.can))
          if (k !== verb && !(more && more.id && k !== 'shoo') && (h || (k !== 'ride' && k !== 'call')))
            b.push({ id: k, t: S['y_' + k], hot: k === 'ride' ? 1 : 0 });
      if (verb === 'shoo') b.push({ id: 'all', t: S.yAll });
      const own = home(v),
        lure = v.c.id[0] === 'a' ? S.say(own ? 'c_ymore' : 'c_yhome', { what: w.name }) : v.K.cuts ? S.c_yramp : '',
        d = {
          kind: 'life',
          title: cap(w.name),
          who: own ? S.yMine : S.yWild,
          text: [].concat(text || [], !h ? S.yGuest : []),
          buttons: b,
          lines: h && !aboard && lure ? [{ t: lure }] : [],
          links: [],
        };
      app.show(d, { life: (id, btn) => press(v, id, btn), v });
    }
    // does it live in my own world
    const home = (v) => {
      const ch = v.c.id[0] === 'a' && hero() ? CH.get(app.numOf(v.c.i, v.c.j)) : null;
      return !!ch && !!ch.d && ch.d.p === app.me.id;
    };
    function press(v, id, btn) {
      if (id === 'all') {
        app.post('life', { do: 'shoo', all: 1 }).catch(() => {});
        app.close();
        return;
      }
      if (id === 'off') {
        app.order({ off: true });
        app.close();
        return;
      }
      if (id === 'prob') {
        app.problem(v.hint.id);
        return;
      }
      if (btn) btn.disabled = true;
      act(v, id);
    }
    // somebody who only looks sees it answer too, on this page alone
    function alone(v, verb) {
      const a = v.K.can[verb],
        s = v.s,
        c = v.c,
        e = { c: c.id, w: a.does, v: verb, at: clock, local: 1, n: -1 - Math.random(), act: a.act, hearts: a.hearts };
      if (a.does === 'come' || a.does === 'follow') {
        const dx = target.x - s.x,
          dz = target.z - s.z,
          d = hypot(dx, dz) || 1,
          r = min(d * 0.5, 2.5);
        Object.assign(e, {
          w: 'come',
          x: s.x + (dx / d) * r,
          z: s.z + (dz / d) * r,
          hx: target.x,
          hz: target.z + 9,
          to: clock + min(12, a.for || 10),
        });
        if (!free(e.x, e.z)) {
          e.x = s.x;
          e.z = s.z;
        }
      } else if (a.does === 'flee') {
        const g = v.r * TAU;
        let x = s.x,
          z = s.z;
        for (let k = 0; k < 9; k++) {
          const X = s.x + sin(g + k * 0.7) * 9,
            Z = s.z + cos(g + k * 0.7) * 9;
          if (free(X, Z)) {
            x = X;
            z = Z;
            break;
          }
        }
        Object.assign(e, { x, z, to: clock + 14 });
      } else if (a.does === 'stop') {
        e.hold = a.for;
        e.to = clock + W.span(e);
      } else e.to = clock + (a.for || 6);
      mine.set(c.id, e);
      on.set(c.id, e);
    }
    const free = (x, z) => {
      const q = land(floor(x / 32), floor(z / 32));
      return !!q && !!q.free;
    };
    async function act(v, verb) {
      const w = words(v),
        h = hero();
      v.jolt = 1;
      if (!h) {
        alone(v, verb);
        card(v, w[verb], verb);
        return;
      }
      card(v, '', verb);
      let r;
      const T1 = clock;
      try {
        r = await app.post('life', { do: verb, c: v.c.id, calm: store() ? 1 : undefined });
      } catch (e) {
        r = { ok: 0, why: e.status === 429 ? 'slow' : 'no' };
      }
      if (r.e) {
        const e = r.e;
        e.at = min(e.at, T1);
        e.till = performance.now() + 2500;
        mine.set(e.c, e);
        on.set(e.c, e);
      }
      if (!r.ok) {
        card(v, S['yNo_' + r.why] || S.yNo_no, '');
        return;
      }
      if (r.hint) {
        if (!app.following) app.along();
        store('1');
        pull = pull && pull.met ? pull : null;
        v.hint = r.hint;
        const t = (window.PROBLEMS.near(r.hint.w || {}, S.tongue) || {}).title || r.hint.title;
        card(v, [w[verb], S.say('yLead', { who: r.hint.who, what: t })], verb, r.hint);
        return;
      }
      if (verb === 'ride') app.along(flying(v));
      else if ((r.does === 'come' || r.does === 'follow') && !r.far && !app.following) app.along();
      /* it runs to the little person: the view goes there too */ card(v, r.far ? S.yFar : w[verb], verb);
    }
    // I got in or off: the card says so by itself, with the one button that matters now
    const offB = document.getElementById('off'),
      flying = (v) => v.c.id[0] === 'y';
    offB.onclick = () => {
      app.order({ off: true });
      if (app.card() && app.card().ctx.life) app.close();
    };
    let rode = '';
    function trip() {
      const e = riding(),
        id = e ? e.c : '';
      if (id === rode) return;
      const v = V.get(id || rode);
      if (id && !v) return;
      const was = rode;
      rode = id;
      offB.textContent = S.yOff;
      offB.hidden = !id;
      app.along(!!id && flying(v));
      if (id) card(v, flying(v) ? S.yFly : S.yAboard, 'ride');
      else if (was && app.card() && app.card().ctx.life && app.card().ctx.v.c.id === was) app.close();
    }
    // the plane with the cloth opens the card of what is written on it, every other creature does its first thing
    function tap(v) {
      const e = riding();
      if (e && e.c === v.c.id) {
        card(v, flying(v) ? S.yFly : S.yAboard, 'ride');
        return;
      }
      if (v.pull) {
        app.problem(v.pull.id);
        return;
      }
      act(v, v.K.tap);
    }

    return {
      live,
      frame,
      at,
      tap,
      act,
      riding,
      forget: () => {
        V.clear();
      },
      get state() {
        return { V, on, mine, shy, clock, K, W, body, wheel, lamp, haze, pull, flag };
      },
      test: {
        pull: (b) => {
          try {
            sessionStorage.removeItem('mmHint');
          } catch (e) {
            /* private window */
          }
          pull = { b, after: 0 };
        },
      },
    };
  };
})();
