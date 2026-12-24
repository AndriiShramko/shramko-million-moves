// Driving in the open: how a car, a boat, a space ship or anything a player calls so moves on free ground, among walls, over floors and steps, with no road at all.
// Numbers come from rides.js, what wheels do with speed and direction from ribbon.js, walls and floors from solid.js. No picture and no server in here.
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports, W = node ? require('./ribbon.js') : root.MMRibbon, Rides = node ? require('./rides.js') : root.MMRides;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), G = 21, HIGH = 160;

  // Among houses and trees one is slower than on a race track. The dials of a player change these numbers the same way as those of a race
  const OPEN = { top: .6, acc: .75, brake: .9, back: .8, rise: .75 };
  function open(V) { const o = Object.assign({}, V); for (const k of Object.keys(OPEN)) if (o[k]) o[k] = +(o[k] * OPEN[k]).toFixed(3); return o; }
  // body: { r: half the width, l: half the length, h: the height, step: what it drives up without a jump }
  function shape(ex, ez, h) { const r = clamp(Math.min(ex, ez), .25, 5); return { r, l: clamp(ez, r, 9), h: clamp(h, .5, 16), step: clamp(r * .75, .55, 1.6) }; }

  const F = [{ y: 0, b: null }, { y: 0, b: null }, { y: 0, b: null }], O = { x: 0, z: 0, nx: 0, nz: 0, in: false }, P = { x: 0, y: 0, z: 0 };
  // drawn: how much lower or higher than its wheels it is drawn: a step is one jump for the wheels and a soft one for the eye. lean: up or down with the nose
  const stand = (x, y, z, yaw) => ({ x, y, z, yaw, vx: 0, vz: 0, vy: 0, w: 0, air: 0, slide: 0, charge: 0, boost: 0, sl: 0, tx: 0, tz: -1, hit: 0, land: 0, drawn: 0, lean: 0, held: 0 });
  const speed = (c) => Math.hypot(c.vx, c.vz), ahead = (c) => c.vx * Math.sin(c.yaw) - c.vz * Math.cos(c.yaw);
  // the highest floor under the nose, the middle and the tail
  function floor(c, B, S, up) { const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), d = B.l * .7; S.floor(c.x, c.y, c.z, up, F[0]); S.floor(c.x + fx * d, c.y, c.z + fz * d, up, F[1]); S.floor(c.x - fx * d, c.y, c.z - fz * d, up, F[2]); return Math.max(F[0].y, F[1].y, F[2].y); }

  // One step of dt seconds. u: gas, brake 0..1, steer, lift -1..1, slide the hand brake. S: the walls around, B: the body, sea: how high the water stands
  function step(c, u, dt, V, S, B, sea = -1e9) {
    c.hit = 0; c.land = 0; if (c.boost > 0) c.boost = Math.max(0, c.boost - dt); c.drawn *= Math.exp(-dt * 11);
    const free = V.way === 'space'; if (!c.air || free) W.push(c, u, dt, V); else { c.air += dt; c.w *= Math.exp(-dt * 2); c.yaw += (c.w + u.steer * .5) * dt; }
    c.x += c.vx * dt; c.z += c.vz * dt; const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw), d = Math.max(0, B.l - B.r);
    if (free) {
      c.vy += (clamp(u.lift || 0, -1, 1) * V.rise - c.vy) * Math.min(1, dt * 3.4); c.y += c.vy * dt; if (c.y > HIGH) { c.y = HIGH; c.vy = Math.min(0, c.vy); } c.lean += (clamp(c.vy / 16, -.5, .5) - c.lean) * Math.min(1, dt * 5);
      // balls from the nose to the tail, each is pushed out of what it touches
      let x = 0, y = 0, z = 0; for (const q of d > .2 ? [1, 0, -1] : [0]) if (S.pushOut(c.x + fx * d * q, c.y + B.r, c.z + fz * d * q, B.r, P)) { if (Math.abs(P.x) > Math.abs(x)) x = P.x; if (Math.abs(P.y) > Math.abs(y)) y = P.y; if (Math.abs(P.z) > Math.abs(z)) z = P.z; } if (x || y || z) bump(c, x, y, z, B); else c.held = 0; return c;
    }
    // the walls: whatever is higher than a step and lower than the roof stands in the way
    c.held = Math.max(0, c.held - dt); if (!c.held) {
      let x = 0, z = 0, stuck = false; for (const q of d > .2 ? [1, -1, 0] : [0]) if (S.wall(c.x + fx * d * q, c.z + fz * d * q, B.r, c.y + B.step, c.y + B.h, O)) { stuck = stuck || O.in; if (Math.abs(O.x) > Math.abs(x)) x = O.x; if (Math.abs(O.z) > Math.abs(z)) z = O.z; }
      if (stuck) c.held = 1.2; /* something was built where it stands: it drives out through it, nobody stays locked in */ else if (x || z) bump(c, x, 0, z, B);
    }
    const g = Math.max(floor(c, B, S, B.step + .02), V.way === 'water' ? sea : -1e9), fall = c.y - g, sl = clamp((F[1].y - F[2].y) / (B.l * 1.4), -.7, .7), flat = Math.max(F[0].y, F[1].y, F[2].y) === g ? sl : 0; c.tx = fx; c.tz = fz; c.sl += (flat - c.sl) * Math.min(1, dt * 9); c.lean += (Math.atan(c.air ? clamp(c.vy * .03, -.4, .4) : c.sl) - c.lean) * Math.min(1, dt * 9);
    if (!c.air) { if (fall < .4 + speed(c) * dt * 1.2) { c.drawn += c.y - g; c.drawn = clamp(c.drawn, -B.step * 2, B.step * 2); c.y = g; c.vy = 0; } else { c.air = dt; c.slide = 0; c.charge = 0; c.vy = Math.max(0, c.sl * ahead(c)); } }
    if (c.air) { c.vy -= G * dt; c.y += c.vy * dt; if (c.y <= g) { c.land = Math.max(.01, -c.vy); c.y = g; c.vy = 0; c.air = 0; } } return c;
  }
  // against a wall one slides along it. Pushed far all at once means: it stood inside
  function bump(c, x, y, z, B) {
    const l = Math.hypot(x, y, z); if (l > B.r * .9 + 1) { if (y) { c.y += .2; c.vy = Math.max(c.vy, 1); } c.held = 1.2; return; } c.x += x; c.y += y; c.z += z; const nx = x / l, ny = y / l, nz = z / l, v = c.vx * nx + c.vy * ny + c.vz * nz; if (v >= 0) return;
    c.vx -= nx * v * 1.12; c.vy -= ny * v; c.vz -= nz * v * 1.12; c.hit = -v; const keep = 1 - Math.min(.3, -v * .02); c.vx *= keep; c.vz *= keep;
  }
  // a place beside x, z where a body fits: { x, y, z }, never null, for up there is always room
  function room(S, B, x, y, z) {
    const f = F[0], ok = (X, Z, Y) => { S.floor(X, Y, Z, B.step + .02, f); if (Y - f.y > 3) return false; const g = f.y; return !S.wall(X, Z, Math.hypot(B.r, B.l), g + B.step, g + B.h, O) && { x: X, y: g, z: Z }; };
    for (let r = 0; r < 22; r += 1.6) for (let a = 0; a < (r ? 12 : 1); a++) { const o = ok(x + Math.sin(a * .524) * r, z - Math.cos(a * .524) * r, y); if (o) return o; }
    S.floor(x, 400, z, 0, f); return { x, y: f.y, z };
  }
  // where a race has a road, driving in the open has none: the numbers of a thing of a player, or of a vehicle that is lent
  const tune = (o) => { const T = Rides.tune(o); return T && Object.assign(T, { V: open(T.V) }); };

  const X = { step, stand, shape, room, speed, ahead, tune, open, HIGH }; if (node) module.exports = X; else root.MMRoam = X;
})(typeof window === 'object' ? window : globalThis);
