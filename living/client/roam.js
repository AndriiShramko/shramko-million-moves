// Driving in the open: how a car, a boat, a space ship or anything a player calls so moves on free ground, among walls, over floors and steps, with no road at all.
// Numbers come from rides.js, what wheels do with speed and direction from ribbon.js, walls and floors from solid.js. No picture and no server in here.
//   const V = MMRoam.make({ like: 'boat', top: 1.2, size: [2.4, 1.6, 6] }, place);   the vehicle of docs/cockpit.md, section 2; place answers as in section 1
//   V.put(x, y, z, turn); V.step({ forward: 1, turn: -.4 }, dt); V.at.x, V.at.q, V.state
// What swims brings its own water along: where a place has none, a boat goes over the ground and the page draws a disc of water under it (V.wave).
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports,
    W = node ? require('./ribbon.js') : root.MMRibbon,
    Rides = node ? require('./rides.js') : root.MMRides;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
    G = 21,
    HIGH = 160,
    FALL = 45,
    TICK = 1 / 60;

  // Among houses and trees one is slower than on a race track. The dials of a player change these numbers the same way as those of a race
  const OPEN = { top: 0.6, acc: 0.75, brake: 0.9, back: 0.8, rise: 0.75 };
  function open(V) {
    const o = Object.assign({}, V);
    for (const k of Object.keys(OPEN)) if (o[k]) o[k] = +(o[k] * OPEN[k]).toFixed(3);
    return o;
  }
  // body: { r: half the width, l: half the length, h: the height, step: what it drives up without a jump }
  function shape(ex, ez, h) {
    const r = clamp(Math.min(ex, ez), 0.25, 5);
    return { r, l: clamp(ez, r, 9), h: clamp(h, 0.5, 16), step: clamp(r * 0.75, 0.55, 1.6) };
  }

  const F = [
      { y: 0, b: null },
      { y: 0, b: null },
      { y: 0, b: null },
    ],
    O = { x: 0, z: 0, nx: 0, nz: 0, in: false },
    P = { x: 0, y: 0, z: 0 };
  // drawn: how much lower or higher than its wheels it is drawn: a step is one jump for the wheels and a soft one for the eye. lean: up or down with the nose
  const stand = (x, y, z, yaw) => ({
    x,
    y,
    z,
    yaw,
    vx: 0,
    vz: 0,
    vy: 0,
    w: 0,
    air: 0,
    slide: 0,
    charge: 0,
    boost: 0,
    sl: 0,
    tx: 0,
    tz: -1,
    hit: 0,
    land: 0,
    drawn: 0,
    lean: 0,
    held: 0,
    side: 0,
  });
  const speed = (c) => Math.hypot(c.vx, c.vz),
    ahead = (c) => c.vx * Math.sin(c.yaw) - c.vz * Math.cos(c.yaw);
  // the highest floor under the nose, the middle and the tail. On the bare ground of a hill it is the middle that carries, a box carries with every end
  function floor(c, B, S, up) {
    const fx = Math.sin(c.yaw),
      fz = -Math.cos(c.yaw),
      d = B.l * 0.7;
    S.floor(c.x, c.y, c.z, up, F[0]);
    S.floor(c.x + fx * d, c.y, c.z + fz * d, up, F[1]);
    S.floor(c.x - fx * d, c.y, c.z - fz * d, up, F[2]);
    return F[0].b || F[1].b || F[2].b ? Math.max(F[0].y, F[1].y, F[2].y) : F[0].y;
  }

  // One step of dt seconds. u: gas, brake 0..1, steer, lift, side -1..1, slide the hand brake. S: the walls around, B: the body, sea: how high the water stands, pull: 1 is the gravity of home
  function step(c, u, dt, V, S, B, sea = -1e9, pull = 1) {
    c.hit = 0;
    c.land = 0;
    if (c.boost > 0) c.boost = Math.max(0, c.boost - dt);
    c.drawn *= Math.exp(-dt * 11);
    const free = V.way === 'space',
      wet = V.way === 'ground' && sea > c.y + B.step;
    if (wet) {
      const k = Math.exp(-dt * 1.4);
      c.vx *= k;
      c.vz *= k;
    }
    if (!c.air || free) W.push(c, u, dt, V);
    else {
      c.air += dt;
      c.w *= Math.exp(-dt * 2);
      c.yaw += (c.w + u.steer * 0.5) * dt;
    }
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    const fx = Math.sin(c.yaw),
      fz = -Math.cos(c.yaw),
      d = Math.max(0, B.l - B.r);
    if (free) {
      c.side += (clamp(u.side || 0, -1, 1) * V.top * 0.4 - c.side) * Math.min(1, dt * 3.4);
      c.x -= fz * c.side * dt;
      c.z += fx * c.side * dt;
      c.vy += (clamp(u.lift || 0, -1, 1) * V.rise - c.vy) * Math.min(1, dt * 3.4);
      c.y += c.vy * dt;
      S.floor(c.x, c.y, c.z, 0, F[0]);
      const top = (F[0].b ? 0 : F[0].y) + HIGH;
      if (c.y > top) {
        c.y = top;
        c.vy = Math.min(0, c.vy);
      } else if (c.y < F[0].y && !F[0].b) {
        c.y = F[0].y;
        c.vy = Math.max(0, c.vy);
      }
      c.lean += (clamp(c.vy / 16, -0.5, 0.5) - c.lean) * Math.min(1, dt * 5);
      // balls from the nose to the tail, each is pushed out of what it touches
      let x = 0,
        y = 0,
        z = 0;
      for (const q of d > 0.2 ? [1, 0, -1] : [0])
        if (S.pushOut(c.x + fx * d * q, c.y + B.r, c.z + fz * d * q, B.r, P)) {
          if (Math.abs(P.x) > Math.abs(x)) x = P.x;
          if (Math.abs(P.y) > Math.abs(y)) y = P.y;
          if (Math.abs(P.z) > Math.abs(z)) z = P.z;
        }
      if (x || y || z) bump(c, x, y, z, B);
      else c.held = 0;
      return c;
    }
    // the walls: whatever is higher than a step and lower than the roof stands in the way
    c.held = Math.max(0, c.held - dt);
    if (!c.held) {
      let x = 0,
        z = 0;
      for (const q of d > 0.2 ? [1, -1, 0] : [0])
        if (S.wall(c.x + fx * d * q, c.z + fz * d * q, B.r, c.y + B.step, c.y + B.h, O)) {
          if (Math.abs(O.x) > Math.abs(x)) x = O.x;
          if (Math.abs(O.z) > Math.abs(z)) z = O.z;
        }
      if (x || z) bump(c, x, 0, z, B);
    }
    const g = Math.max(floor(c, B, S, B.step + 0.02), V.way === 'water' ? sea : -1e9),
      fall = c.y - g,
      sl = clamp((F[1].y - F[2].y) / (B.l * 1.4), -0.7, 0.7),
      flat = g > sea || V.way !== 'water' ? sl : 0;
    c.tx = fx;
    c.tz = fz;
    c.sl += (flat - c.sl) * Math.min(1, dt * 9);
    c.lean += (Math.atan(c.air ? clamp(c.vy * 0.03, -0.4, 0.4) : c.sl) - c.lean) * Math.min(1, dt * 9);
    if (!c.air) {
      if (fall < 0.4 + speed(c) * dt * 1.2) {
        c.drawn += c.y - g;
        c.drawn = clamp(c.drawn, -B.step * 2, B.step * 2);
        c.y = g;
        c.vy = 0;
      } else {
        c.air = dt;
        c.slide = 0;
        c.charge = 0;
        c.vy = Math.max(0, c.sl * ahead(c));
      }
    }
    if (c.air) {
      c.vy = Math.max(-FALL, c.vy - G * pull * dt);
      c.y += c.vy * dt;
      if (c.y <= g) {
        c.land = Math.max(0.01, -c.vy);
        c.y = g;
        c.vy = 0;
        c.air = 0;
      }
    }
    return c;
  }
  // against a wall one slides along it. Pushed far all at once means that something was built where it stands: then it drives out through it, nobody stays locked in
  function bump(c, x, y, z, B) {
    const l = Math.hypot(x, y, z);
    if (l > 0.8) {
      if (y) {
        c.y += 0.2;
        c.vy = Math.max(c.vy, 1);
      }
      c.held = 0.4;
      return;
    }
    c.x += x;
    c.y += y;
    c.z += z;
    const nx = x / l,
      ny = y / l,
      nz = z / l,
      v = c.vx * nx + c.vy * ny + c.vz * nz;
    if (v >= 0) return;
    c.vx -= nx * v * 1.12;
    c.vy -= ny * v;
    c.vz -= nz * v * 1.12;
    c.hit = -v;
    const keep = 1 - Math.min(0.3, -v * 0.02);
    c.vx *= keep;
    c.vz *= keep;
  }
  // a place beside x, z where a body fits: { x, y, z }, never null, for up there is always room
  function room(S, B, x, y, z) {
    const f = F[0],
      ok = (X, Z, Y) => {
        S.floor(X, Y, Z, B.step + 0.02, f);
        if (Y - f.y > 3) return false;
        const g = f.y;
        return !S.wall(X, Z, Math.hypot(B.r, B.l), g + B.step, g + B.h, O) && { x: X, y: g, z: Z };
      };
    for (let r = 0; r < 22; r += 1.6)
      for (let a = 0; a < (r ? 12 : 1); a++) {
        const o = ok(x + Math.sin(a * 0.524) * r, z - Math.cos(a * 0.524) * r, y);
        if (o) return o;
      }
    S.floor(x, 400, z, 0, f);
    return { x, y: f.y, z };
  }
  // where a race has a road, driving in the open has none: the numbers of a thing of a player, or of a vehicle that is lent
  const tune = (o) => {
    const T = Rides.tune(
      o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'acts')) : o,
    );
    return T && Object.assign(T, { V: open(T.V) });
  };

  // ---------- the vehicle as the cockpit knows it ----------
  const KIND = { ground: 'ground', water: 'water', space: 'space' },
    HUM = { car: 1, offroad: 0.85, boat: 0.7, ship: 1.5, submarine: 0.45 },
    SIZE = {
      car: [1.5, 1.2, 2.4],
      offroad: [1.8, 1.7, 2.8],
      boat: [1.8, 1.5, 3.4],
      ship: [2.4, 1.2, 3],
      submarine: [1.8, 1.8, 4],
    };
  const one = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0),
    more = (a, b) => (Math.abs(a) >= Math.abs(b) ? a : b);
  // o: numbers of a vehicle as rides.js takes them, and its size [wide, high, long]. Gives null when nobody knows such a vehicle; `cut` says what was too much and `odd` what nobody knows
  function make(o, place = {}) {
    const T = tune(o);
    if (!T) return null;
    const V = T.V,
      kind = KIND[V.way],
      [w, h, l] =
        o && Array.isArray(o.size) && o.size.length === 3 && o.size.every((n) => n > 0 && n < 1e3)
          ? o.size
          : SIZE[T.ride],
      B = shape(w / 2, l / 2, h),
      u = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0, side: 0 };
    let c = stand(0, 0, 0, 0),
      rest = 0,
      push = 0,
      px = 0,
      pz = 0,
      old = [0, 0, 0, 0, 0];
    const sea = () => {
        const v = place.water ? place.water(c.x, c.z) : null;
        return Number.isFinite(v) ? v : -1e9;
      },
      pull = () => {
        const g = place.nature && place.nature.gravity;
        return Number.isFinite(g) ? clamp(g, 0, 30) / 9.81 : 1;
      };
    const X = {
      kind,
      like: T.ride,
      V,
      body: B,
      odd: T.odd,
      cut: T.cut,
      most: Math.hypot(V.top * 1.25, FALL),
      hum: HUM[T.ride],
      acts: (o && Array.isArray(o.acts) ? o.acts : []).slice(0, 2).map((a) => String(a).slice(0, 24)),
      eye: { back: 3.4 + B.l * 1.5, up: 1.2 + B.h * 0.75, look: B.h * 0.6, fov: 66 },
      at: { x: 0, y: 0, z: 0, q: [1, 0, 0, 0], v: [0, 0, 0], yaw: 0, lean: 0 },
      hit: 0,
      land: 0,
      get state() {
        return push > 1.4 ? 'stuck' : 'ok';
      },
      get c() {
        return c;
      },
      // does it swim on its own water here
      get wave() {
        return V.way === 'water' && !c.air && sea() < c.y - 0.05;
      },
      // stands there, whole, at rest: beside the point when something is in the way. turn in degrees, 0 looks north
      put(x, y, z, turn = 0) {
        const p =
          V.way === 'space' && !place.solid.pushOut(x, y + B.r, z, Math.max(B.r, B.l), P)
            ? { x, y, z }
            : room(place.solid, B, x, y, z);
        c = stand(p.x, p.y, p.z, (turn * Math.PI) / 180);
        if (V.way === 'water') c.y = Math.max(c.y, sea());
        rest = push = 0;
        px = c.x;
        pz = c.z;
        old = [c.x, c.y, c.z, c.yaw, c.lean];
        tell(0);
        return X.at;
      },
      // hands: { forward, strafe, turn, lift, slide, a, b }, each -1..1. It goes in steps of its own, so it drives alike on a slow and on a fast computer
      step(hands, dt) {
        const f = one(hands.forward),
          s = one(hands.strafe),
          t = one(hands.turn),
          rise = V.way === 'space';
        u.gas = Math.max(0, f);
        u.brake = Math.max(0, -f);
        u.steer = rise ? t : more(t, s);
        u.side = rise ? s : 0;
        u.lift = one(hands.lift);
        u.slide = hands.slide > 0.5 ? 1 : 0;
        X.hit = X.land = 0;
        for (rest += clamp(dt || 0, 0, 0.25); rest >= TICK; rest -= TICK) {
          old = [c.x, c.y + c.drawn, c.z, c.yaw, c.lean];
          step(c, u, TICK, V, place.solid, B, sea(), pull());
          if (place.size) edge(place.size);
          X.hit = Math.max(X.hit, c.hit);
          X.land = Math.max(X.land, c.land);
          if (Math.abs(f) < 0.4 || c.air || Math.hypot(c.x - px, c.z - pz) > 0.7) {
            push = 0;
            px = c.x;
            pz = c.z;
          } else push += TICK;
        }
        tell(rest / TICK);
        return X.at;
      },
    };
    // the end of a place: one goes along it, nobody is thrown back
    function edge(z) {
      const x = clamp(c.x, z.x0 + B.r, z.x1 - B.r),
        Z = clamp(c.z, z.z0 + B.r, z.z1 - B.r);
      if (x !== c.x) {
        c.x = x;
        c.vx = 0;
      }
      if (Z !== c.z) {
        c.z = Z;
        c.vz = 0;
      }
      if (V.way === 'space' && c.y > z.high) {
        c.y = z.high;
        c.vy = Math.min(0, c.vy);
      }
    }
    function tell(k) {
      const a = X.at,
        i = 1 - k,
        yaw = old[3] * i + c.yaw * k,
        lean = old[4] * i + c.lean * k,
        cy = Math.cos(-yaw / 2),
        sy = Math.sin(-yaw / 2),
        cx = Math.cos(lean / 2),
        sx = Math.sin(lean / 2),
        fx = Math.sin(c.yaw),
        fz = -Math.cos(c.yaw);
      a.x = old[0] * i + c.x * k;
      a.y = old[1] * i + (c.y + c.drawn) * k;
      a.z = old[2] * i + c.z * k;
      a.yaw = yaw;
      a.lean = lean;
      a.q = [cy * cx, cy * sx, sy * cx, -sy * sx];
      a.v = [c.vx - fz * c.side, c.vy, c.vz + fx * c.side];
    }
    return X;
  }

  const X = { step, stand, shape, room, speed, ahead, tune, open, make, SIZE, HIGH, FALL };
  if (node) module.exports = X;
  else root.MMRoam = X;
})(typeof window === 'object' ? window : globalThis);
