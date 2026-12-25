// The picture: where the eye is, how much a slow computer is asked to draw, the own car and the ghost of the best lap.
import * as crafts from './crafts.js';
import { mark, O, V } from './race-others.js';
import { arena, best, craft, crater, pl, pose, R, world } from './race-places.js';
import { clamp, el, eye, gl, mix, names, race, scene, touchy, turnOf } from './race-state.js';
import * as W from './ribbon.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

const LOOKS = [
  [1.6, 2, 2048, 300],
  [1.25, 3, 1024, 260],
  [1, 4, 1024, 220],
  [0.9, 8, 1024, 180],
  [0.75, 20, 1024, 150],
];
let looks;
let count = 0;
let slowN = 0;
let slowAt = 0;
let slowLast = 0;
let upAt = -1e9;
let hold = 9000;
let fov = 66;
let sun;

function shade(m) {
  if (sun.shadow.mapSize.x !== m) {
    sun.shadow.mapSize.set(m, m);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  gl.shadowMap.needsUpdate = true;
}

function quality(n) {
  looks = n;
  slowN = 0;
  gl.shadowMap.autoUpdate = false;
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOOKS[n][0]));
  shade(LOOKS[n][2]);
}

function dear() {
  gl.shadowMap.autoUpdate = true;
  gl.setPixelRatio(race.usual);
  shade(2048);
}

function pace(now) {
  if (++count % LOOKS[looks][1] === 0) gl.shadowMap.needsUpdate = true;
  const gap = now - slowLast;
  slowLast = now;
  if (race.paused || gap > 600 || now < race.settled) {
    slowN = 0;
    return;
  }
  if (!slowN++) {
    slowAt = now;
    return;
  }
  const span = now - slowAt,
    one = span / (slowN - 1);
  if (span < 900) return;
  slowN = 0;
  // two slow seconds in a row: a simpler picture. Smooth for a while: a better one again, and when that was too much, the next try comes much later
  if (one > 21) {
    if (++race.bad < 2 && one < 40) return;
    race.bad = 0;
    if (looks < LOOKS.length - 1) {
      if (now - upAt < 6000) hold = Math.min(6e5, hold * 3);
      quality(looks + 1);
    }
    race.calmAt = now;
  } else {
    race.bad = 0;
    if (one > 17.6) race.calmAt = now;
    else if (looks > 0 && now - race.calmAt > hold) {
      upAt = race.calmAt = now;
      quality(looks - 1);
    }
  }
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  ease = (k) => k * k * (3 - 2 * k);

function camera(now, dt) {
  const tall = innerWidth < innerHeight,
    v = W.speed(race.c),
    cy = race.c.y + race.c.up,
    d = tall ? 6.6 : 5.7,
    way = v > 4 && !race.c.air ? Math.atan2(race.c.vx, -race.c.vz) : race.c.yaw,
    back = Math.abs(turnOf(way, race.c.yaw)) > 1.6,
    aim = back ? race.c.yaw : race.c.yaw + turnOf(way, race.c.yaw) * 0.55;
  race.camYaw += turnOf(aim, race.camYaw) * (1 - Math.exp(-dt * 7));
  fov += ((tall ? 80 : 62) + Math.min(15, v * 0.5) + (race.c.boost > 0 ? 7 : 0) - fov) * Math.min(1, dt * 4);
  eye.aspect = innerWidth / innerHeight;
  eye.fov = fov;
  eye.near = 0.15 * pl.frame.s;
  eye.far = LOOKS[looks][3] + 60;
  const sx = Math.sin(race.camYaw),
    cz = -Math.cos(race.camYaw),
    hill = race.c.sl * (sx * race.c.tx + cz * race.c.tz),
    y = cy + 2.15 + Math.max(0, -hill * d) * 0.85;
  race.camY = race.camY === null ? y : race.camY + (y - race.camY) * (1 - Math.exp(-dt * 11));
  A.set(race.c.x - sx * d, race.camY, race.c.z - cz * d);
  if (!race.c.air) {
    const w = race.c.on || R,
      l = w.find(A.x, race.c.y, A.z, race.c.i, 14, O).lat,
      m = Math.max(0.5, O.hw - 0.9);
    if (Math.abs(l) > m) {
      const s = O.s;
      w.at(s, l, O);
      const x = O.x,
        z = O.z;
      w.at(s, Math.sign(l) * m, O);
      A.x += O.x - x;
      A.z += O.z - z;
    }
  }
  /* the eye stays over the road: behind the walls stand the arrows */ B.set(
    race.c.x + sx * 6,
    cy + 1.05 + hill * 4,
    race.c.z + cz * 6,
  );
  if (race.st === 'end' || race.st === 'wait') {
    const a = race.camYaw + Math.PI + ((now - race.finAt) / 1000) * 0.22,
      k = ease(clamp((now - race.finAt) / 1600, 0, 1));
    A.lerp(V.set(race.c.x + Math.sin(a) * 6.4, cy + 2.6, race.c.z - Math.cos(a) * 6.4), k);
    B.lerp(V.set(race.c.x, cy - (tall ? 2.2 : 1.7), race.c.z), k);
  }
  const k = clamp((now - race.swoop) / 2300, 0, 1);
  if (k < 1) {
    const e = ease(k);
    A.lerp(V.set(...pl.eye), 1 - e);
    B.lerp(V.set(...pl.look), 1 - e);
  }
  if (race.shake > 0.01) {
    A.y += (Math.random() - 0.5) * race.shake * 0.22;
    A.x += (Math.random() - 0.5) * race.shake * 0.16;
    race.shake *= Math.exp(-dt * 9);
  }
  eye.position.set(...world([A.x, A.y, A.z]));
  eye.lookAt(...world([B.x, B.y, B.z]));
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
}
let paint = '';
let shade1;

function own(b) {
  const col = race.me && race.me.color ? race.me.color : '#ffd23f';
  if (b && (!race.mine || paint !== col)) {
    if (race.mine) race.mine.parent.remove(race.mine);
    race.mine = craft(pl, col);
    paint = col;
    pl.root.add(race.mine);
  }
  if (race.mine) race.mine.visible = b;
  if (b && !race.ghost) {
    race.ghost = pl === crater ? arena.shadow() : crafts.shadow(pl.d);
    pl.root.add(race.ghost);
  }
}

function spirit(now, dt) {
  const p = best.p,
    t = now - race.lapAt;
  race.ghost.visible = false;
  shade1.hidden = true;
  if (race.st !== 'race' || !race.lapAt || p.length < 20 || race.lapNo >= race.laps) return;
  let i = Math.min(p.length - 2, Math.max(0, Math.floor(t / 100)));
  while (i > 0 && p[i][0] > t) i--;
  while (i < p.length - 2 && p[i + 1][0] <= t) i++;
  if (t > p[p.length - 1][0]) return;
  const a = p[i],
    b = p[i + 1],
    k = clamp((t - a[0]) / Math.max(1, b[0] - a[0]), 0, 1),
    x = mix(a[1], b[1], k) / 20,
    y = mix(a[2], b[2], k) / 20,
    z = mix(a[3], b[3], k) / 20;
  if (Math.hypot(x - race.c.x, y - race.c.y - race.c.up, z - race.c.z) < 2.2 || Math.hypot(x - A.x, z - A.z) < 4)
    return;
  race.ghost.visible = true;
  mark(shade1, ...world([x, y + 1.9, z]), Math.hypot(x - race.c.x, z - race.c.z) < 45 && Math.abs(y - race.c.y) < 5);
  pose(pl, race.ghost, x, y, z, a[4] / 100 + turnOf(b[4] / 100, a[4] / 100) * k, 0, 20, 0, 0, dt);
}

function readyView() {
  looks = touchy ? 1 : 0;
  sun = scene.children.find((o) => o.isDirectionalLight);
  shade1 = el('div', 'fl-tag');
  shade1.append(el('b', '', S.raGhost));
  names.append(shade1);
  shade1.hidden = true;
}

export { camera, dear, looks, LOOKS, own, pace, quality, readyView, shade1, spirit };
