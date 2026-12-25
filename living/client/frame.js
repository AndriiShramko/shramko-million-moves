// Every picture: the light, the things on their way, the camera.
import { away } from './beyond.js';
import { levels } from './eye.js';
import { far, rock, well, woods } from './ground.js';
import { led } from './hulls.js';
import { flag, plane } from './input.js';
import * as KART from './karting.js';
import { picture } from './lens.js';
import { looks } from './looks.js';
import * as Models from './models.js';
import { build, fit, redress, todo } from './plots.js';
import { chestG, ringG } from './rings.js';
import { up } from './scan.js';
import { lift } from './scan-lift.js';
import { hides } from './scan-plain.js';
import { cam, gl, hemi, scene, sun } from './scene.js';
import { seat } from './seat.js';
import { unseen } from './self.js';
import { C } from './shapes.js';
import { bitM, bits, burst, tracers, weather } from './show.js';
import { $, A, CH, EDGE, here, landOf, LH, plotOf, target, vis } from './state.js';
import { styled } from './style.js';
import { THREE as T } from './three.js';
import { paved } from './town.js';
import { WORDS as S } from './words.js';

let shownL = 99;
let yaw = 0;
const dayC = new T.Color(0x9cc4d4),
  nightC = new T.Color(0x1d2b45),
  sky = new T.Color();
let last = performance.now(),
  frames = 0;
const eyes = new T.Frustum(),
  eyeM = new T.Matrix4(),
  room = new T.Box3();
const m4 = new T.Matrix4();
const moodC = new T.Color(0xffffff);
let mood = 0;
let dusk = 0;
const WHITE = new T.Color(0xffffff);
// the eye follows the level of the own person, until the player chooses a level by hand
function follow(h0, dt) {
  if (h0 && here.following) {
    if (!here.manual) here.VL = h0.lv;
    else if (h0.lv === here.VL) here.manual = false;
  }
  here.roof = !!(
    h0 &&
    here.following &&
    !here.VL &&
    !h0.lv &&
    ((CH.get(plotOf(h0.x, h0.z)) || {}).roof || [])[(Math.floor(h0.z) & 31) * 32 + (Math.floor(h0.x) & 31)]
  );
  const floor = here.VL * LH + lift(target.x, target.z, here.VL);
  here.ty += (floor - here.ty) * Math.min(1, dt * 5);
  plane.constant = -floor;
}
// what of the world is seen from this level
function storey(under) {
  if (here.VL !== shownL) {
    shownL = here.VL;
    $('lv-n').textContent = S.lvl(here.VL);
    $('lv-up').disabled = here.VL >= 8;
    $('lv-dn').disabled = here.VL <= -8;
    levels();
  }
  if (++frames % 45 === 0) levels();
  woods.visible = well.visible = !under && !here.place;
  far.visible = !under && !here.F.on && !up() && !hides();
  /* a flight has a far land of its own (horizon.js) */ far.position.set(target.x, -0.12, target.z);
  rock.visible = under;
  if (under) rock.position.set(target.x, here.VL * LH - 0.34, target.z);
  for (const G of [ringG, chestG])
    for (const c of G.children) if (c.userData.lv !== undefined) c.visible = vis(c.userData.lv);
}
// new plots are built a few at a time, so that the picture never stands still; a plot behind the back of the eye is not drawn (its shadow may still fall into the picture, so a border is left)
function ground(now, under) {
  if (now > here.fitAt) {
    here.fitAt = now + 250;
    fit();
  }
  if (todo.size) {
    const t0 = performance.now();
    for (const ch of todo) {
      todo.delete(ch);
      build(ch);
      if (performance.now() - t0 > 7) break;
    }
    if (!todo.size) here.ST = [...CH.values()].flatMap((c) => c.st);
  }
  const eye = here.RC.on ? here.RC.eye : here.F.on ? here.F.eye : cam;
  eyes.setFromProjectionMatrix(eyeM.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
  for (const ch of CH.values()) {
    ch.ground.visible =
      !under &&
      !up() &&
      !hides(ch.x, ch.z) &&
      (!!here.place || !KART.kept(ch.i, ch.j)) &&
      !(paved() && ch.ground.material !== ch.mat);
    ch.ground.position.y = paved() ? 0.06 : 0;
    room.min.set(ch.x - 40, Math.min(0, here.VL * LH, lift(ch.x, ch.z) - 40) - 2, ch.z - 40);
    room.max.set(ch.x + 40, 9 * LH + lift(ch.x, ch.z), ch.z + 40);
    if ((ch.g.visible = eyes.intersectsBox(room))) for (const c of ch.g.children) c.visible = vis(c.userData.lv);
  }
}
// the hour, the light of the world one looks at, a lightning
function light(dt, n, under) {
  sky.copy(dayC).lerp(nightC, n);
  const hw = landOf(target.x, target.z);
  mood += ((hw && hw.feel.light ? 1 : 0) - mood) * Math.min(1, dt * 2.5);
  if (hw && hw.feel.light) moodC.set(hw.feel.light);
  if (mood > 0.01) sky.lerp(moodC, mood * 0.55);
  hemi.color.setHex(0xdff1ff).lerp(moodC, mood * 0.7);
  if (under) sky.setHex(0x1c1611);
  else if (here.bolt > 0.02) {
    sky.lerp(WHITE, here.bolt * 0.85);
    here.bolt *= 0.82;
  }
  scene.fog.color.copy(sky);
  gl.setClearColor(sky);
  sun.intensity = under ? 0.55 : 1.05 - n * 0.75;
  sun.color.setHex(under ? 0xffd9a0 : n > 0.5 ? 0x9fb8ff : 0xfff1d6);
  hemi.intensity = under ? 0.62 : 0.72 - n * 0.34;
}
const BACK = new T.Quaternion(0, 1, 0, 0); // the front of a thing looks to the south, that of a vehicle to the north
// somebody drives it: it is where its driver is, not where the last answer of the server put it
function driven(a, to, t, dt) {
  const g = a.g,
    p = to.position;
  if (dt > 0) a.v = Math.hypot(p.x - a.x, p.z - a.z) / dt;
  const walk = a.v > 0.25;
  if (walk) a.step += dt * (4 + Math.min(9, a.v) * 1.7);
  a.x = p.x;
  a.z = p.z;
  a.ly = p.y - (a.d.up || 0) - a.fly;
  a.hs = a.down = a.up = 0;
  g.position.copy(p);
  g.quaternion.copy(to.quaternion).multiply(BACK);
  g.scale.setScalar(a.size);
  g.visible = to.visible;
  a.a = Math.atan2(
    2 * (g.quaternion.x * g.quaternion.z + g.quaternion.w * g.quaternion.y),
    1 - 2 * (g.quaternion.x ** 2 + g.quaternion.y ** 2),
  );
  if (g.visible) stirs(a, t, walk);
}
// what turns, bobs, blinks, flaps and steps on it
function stirs(a, t, walk) {
  for (const m of a.g.userData.mv) {
    const u = m.userData;
    if (u.k === 'spin') m.rotation.y = t * 2;
    else if (u.k === 'roll') m.rotation.z = t * 40;
    else if (u.k === 'bob') m.position.y = u.y + Math.sin(t * 2.4 + a.id) * 0.14;
    else if (u.k === 'blink') m.visible = Math.sin(t * 7 + a.id) > -0.2;
    else if (u.k === 'flap') m.rotation.z = Math.sin(t * (a.fly ? 11 : 4) + a.id) * 0.5 * u.s;
    else if (u.k === 'step')
      m.rotation.x = walk ? Math.sin(a.step + (u.s > 0 ? 0 : Math.PI) + (u.z < -0.1 ? Math.PI : 0)) * 0.65 : 0;
  }
}
// every moving thing: its way between two answers of the server, its steps, its look
function things(t, T0, dt) {
  const me = here.me ? here.me.hero : null,
    seated = unseen(here.F, !!styled(), seat.behind, A.get(me), here.F.eye && here.F.eye.position) ? me : null;
  for (const a of A.values()) {
    const to = led.get(a.id);
    if (to) {
      driven(a, to, t, dt);
      continue;
    }
    const q = a.q;
    if (q && q.length) {
      while (q.length > 2 && q[1].t <= T0) q.shift();
      const b = q[0],
        c = q[1] || q[0],
        k = c.t > b.t ? Math.min(1.15, Math.max(0, (T0 - b.t) / (c.t - b.t))) : 1,
        ox = a.x,
        oz = a.z;
      a.x = b.x + (c.x - b.x) * k;
      a.z = b.z + (c.z - b.z) * k;
      const far = Math.hypot(b.x - c.x, b.z - c.z) > 12;
      if (far) {
        a.x = c.x;
        a.z = c.z;
      }
      const da = Math.atan2(Math.sin(c.a - a.a), Math.cos(c.a - a.a));
      a.a += da * Math.min(1, dt * 9);
      a.v = Math.hypot(a.x - ox, a.z - oz) / Math.max(dt, 0.001);
    }
    const lf = a.lf === undefined ? a.lv : a.lf;
    a.ly += (lf * LH + lift(a.x, a.z, lf) - a.ly) * Math.min(1, dt * 4.5);
    const g = a.g,
      on = vis(a.lv) && a.id !== seated,
      walk = (a.v || 0) > 0.25 && a.st !== 1;
    a.hs = (a.hs || 0) + ((a.hi || 0) - (a.hs || 0)) * Math.min(1, dt * 5);
    const base = a.ly + (a.d.up || 0) + a.hs;
    g.visible = on;
    a.up = (a.up || 0) + ((a.st === 4 && !a.fly ? 1.9 : 0) - (a.up || 0)) * Math.min(1, dt * 2.5);
    for (const h of g.userData.herd || []) h.position.y = walk ? Math.abs(Math.sin(a.step + h.userData.ph)) * 0.16 : 0;
    if (walk) a.step += dt * (4 + Math.min(9, a.v) * 1.7);
    a.down += ((a.st === 1 ? 1 : 0) - a.down) * Math.min(1, dt * 7);
    a.lunge = Math.max(0, (a.lunge || 0) - dt * 4);
    a.flash = Math.max(0, (a.flash || 0) - dt * 5);
    if (a.d.walks) {
      const lw = landOf(a.x, a.z);
      a.sz = (a.sz || 1) + ((lw ? lw.feel.size : 1) - (a.sz || 1)) * Math.min(1, dt * 4);
    }
    g.position.set(
      a.x + Math.sin(a.a) * a.lunge * 0.5,
      base +
        (a.fly
          ? a.fly * (1 - a.down) + Math.sin(t * 2 + a.id) * 0.2
          : a.up <= 0.05 && walk && a.d.ext < 2
            ? Math.abs(Math.sin(a.step)) * 0.1
            : a.up > 0.05
              ? a.up + Math.sin(t * 1.8 + a.id) * 0.25
              : 0),
      a.z + Math.cos(a.a) * a.lunge * 0.5,
    );
    if (g.rotation.order !== 'YXZ') g.rotation.order = 'YXZ';
    g.rotation.y = a.a;
    if (a.d.solid) {
      g.rotation.z = -(a.roll || 0);
      g.scale.set(a.size, a.size * (1 - a.down * 0.75), a.size);
    } else {
      g.rotation.z = a.down * 1.45 - (a.roll || 0);
      const s = (1 + a.flash * 0.12) * (a.sz || 1) * a.size;
      g.scale.set(s, s, s);
    }
    if (a.st === 2 && !a.d.solid) g.rotation.x = Math.sin(t * 14) * 0.18 + (a.lean || 0);
    else g.rotation.x = a.lean || 0;
    if (on) stirs(a, t, walk);
  }
}
// who rides sits on the mount and turns with it
function riders() {
  for (const a of A.values()) {
    if (!a.ride) continue;
    const r = A.get(a.ride),
      s = r ? null : here.ST.find((e) => e.id === a.ride),
      d = r ? r.d : s && s.d;
    if (!d) continue;
    const high = d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5),
      k = r ? r.size : s.tall / high,
      seat = d.seat || [0, high, 0],
      w = r ? r.g.rotation.y : 0,
      bx = r ? r.g.position.x : s.x,
      by = r ? r.g.position.y : s.ly,
      bz = r ? r.g.position.z : s.z,
      x = bx + (seat[0] * Math.cos(w) + seat[2] * Math.sin(w)) * k,
      y = by + seat[1] * k,
      z = bz + (-seat[0] * Math.sin(w) + seat[2] * Math.cos(w)) * k;
    a.g.position.set(x, y, z);
    a.g.rotation.set(0, w, 0);
    if (r) a.g.visible = r.g.visible;
  }
}
// a chest that may be opened hops, an arrow stands over it
function prizes(t) {
  for (const g of chestG.children) {
    const y0 = g.userData.y0 || 0;
    if (g.userData.hop) {
      g.position.y = y0 + 0.3 + Math.abs(Math.sin(t * 4)) * 0.5;
      g.rotation.y = t;
    }
    if (g.userData.pin) {
      g.position.y = y0 + 2.2 + Math.sin(t * 3) * 0.25;
      g.rotation.y = t * 2;
    }
  }
}
// what was thrown is on its way and leaves a trail
function shots(dt) {
  for (let i = tracers.length; i--;) {
    const s = tracers[i];
    s.t += dt;
    const k = Math.min(1, s.t / s.l),
      x = s.x + (s.X - s.x) * k,
      z = s.z + (s.Z - s.z) * k,
      y = s.y + (s.f + 0.8 - s.y) * k + (s.over ? Math.sin(k * Math.PI) * 5 : 0);
    if (bits.length < 400)
      bits.push({ x, y, z, f: s.f, vx: 0, vy: 0, vz: 0, g: 0, t: 0, l: s.over ? 0.35 : 0.16, c: s.c });
    if (k >= 1) {
      burst(s.X, s.f + 0.8, s.Z, s.c, 6, 2, 2, 12, s.f);
      tracers.splice(i, 1);
    }
  }
}
// the small bits fall
function dust(dt) {
  let c = 0;
  for (let i = bits.length; i--;) {
    const b = bits[i];
    b.t += dt;
    if (b.t > b.l) {
      bits.splice(i, 1);
      continue;
    }
    b.vy -= b.g * dt;
    b.x += b.vx * dt;
    b.y = Math.max((b.f || 0) + 0.05, b.y + b.vy * dt);
    b.z += b.vz * dt;
    if (c < 420 && vis(Math.round((b.f || 0) / LH))) {
      const s = 1.3 * (1 - b.t / b.l) + 0.3;
      m4.makeScale(s, s, s);
      m4.setPosition(b.x, b.y, b.z);
      bitM.setMatrixAt(c, m4);
      bitM.setColorAt(c, C.set(b.c).convertSRGBToLinear());
      c++;
    }
  }
  bitM.count = c;
  bitM.instanceMatrix.needsUpdate = true;
  if (bitM.instanceColor) bitM.instanceColor.needsUpdate = true;
}
// the ring where the player clicked
function goal(now) {
  if (flag.visible) {
    const k = (now - flag.userData.t) / 900;
    flag.scale.setScalar(1 + Math.sin(Math.min(1, k) * Math.PI) * 0.6);
    flag.material.opacity = Math.max(0, 1 - k * 0.5);
    if (k > 2) flag.visible = false;
  }
}
// the eye goes softly to where it has to stand, and the sun goes with it
function eye(now, dt, h0) {
  if (here.aim) {
    here.dist += (here.aim - here.dist) * Math.min(1, dt * 3);
    if (Math.abs(here.aim - here.dist) < 0.2) here.aim = 0;
  }
  if (here.following && h0 && !here.me.guest)
    here.focus = [h0.x, h0.z - (now - (h0.aboard || -1e9) < 1000 ? h0.g.position.y * 0.775 : 0)];
  if (here.focus) {
    const k = Math.hypot(here.focus[0] - target.x, here.focus[1] - target.z) > 90 ? 1 : Math.min(1, dt * 4);
    target.x += (here.focus[0] - target.x) * k;
    target.z += (here.focus[1] - target.z) * k;
    if (k === 1) here.fitAt = 0;
  }
  target.x = Math.min(EDGE - 4, Math.max(4, target.x));
  target.z = Math.min(EDGE - 4, Math.max(4, target.z));
  cam.position.set(
    target.x + Math.sin(yaw) * here.dist * 0.62,
    here.ty + here.dist * 0.8,
    target.z + Math.cos(yaw) * here.dist * 0.62,
  );
  cam.lookAt(target.x, here.ty, target.z);
  sun.position.set(target.x - 53, here.ty + 110, target.z + 46);
  sun.target.position.set(target.x, here.ty, target.z);
  scene.fog.near = here.dist + 70;
  scene.fog.far = here.dist + 300;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (away()) return; // a world on another server is before ours, and the graphics card belongs to it
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000,
    T0 = here.lag === null ? 0 : t - here.lag - 0.62,
    n0 = Math.min(1, Math.max(0, here.day > 0.62 ? Math.min((here.day - 0.62) / 0.06, (1 - here.day) / 0.06) : 0)),
    // no evening comes to an inner world by itself
    tw = (landOf(target.x, target.z) || { feel: {} }).feel.time || (here.place ? 'day' : '');
  dusk += ((tw === 'night' ? 1 : tw === 'day' ? 0 : n0) - dusk) * Math.min(1, dt * 2);
  const n = dusk;
  const h0 = here.me && A.get(here.me.hero);
  follow(h0, dt);
  const under = here.VL < 0;
  storey(under);
  ground(now, under);
  light(dt, n, under);
  things(t, T0, dt);
  riders();
  here.Y.frame(T0, dt, n);
  prizes(t);
  shots(dt);
  if (!under) weather();
  dust(dt);
  goal(now);
  for (const ch of CH.values()) for (const w of ch.water) w.position.y = Math.sin(t * 1.3) * 0.025;
  eye(now, dt, h0);
  here.F.frame(now, dt);
  here.RC.frame(now, dt, here.VL >= 0 && !here.place);
  const come = Models.tend(looks);
  if (come) redress(come);
  const E = here.RC.on ? here.RC.eye : here.F.on ? here.F.eye : cam;
  if (!picture(E, dt, n, under)) gl.render(scene, E);
  if (!here.F.on && !here.RC.on) here.Q.frame(now);
}

export { frame };
