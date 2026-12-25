// What one rides in the races of players, besides the cars (karts.js): boat, space ship, submarine, off-road car, or the boxes of the player. How each is drawn,
// where one sits, how it leans; and the ghost of the best lap. The nose looks to the north.
import { kart, PAINT, person, robot as figure, roll, safe, spot1, tyre } from './karts.js';
import { block, bright, col, geo, heap, lit, quad } from './mesh.js';
import { body } from './shapes.js';
import { THREE as T } from './three.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  lift = (l, y, z = 0) => l.map((b) => [b[0], b[1] + y, b[2] + z, ...b.slice(3)]);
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
      ...[-0.6, 0, 0.6].flatMap((z) => [-1, 1].map((q) => [q * 0.56, 0.26, z, 0.05, 0.28, 0.28, '#fff3c0', 'glow'])),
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
  if (d.ride === 'car' && !d.look) return kart(d.color && no !== undefined && !robot ? d.color : who, no);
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
          ? lift(robot ? figure : person(who), ...seat)
          : robot
            ? [
                [0, 0.95, 0.3, 0.04, 0.3, 0.04, '#5b6673'],
                [0, 1.24, 0.3, 0.13, 0.13, 0.13, '#3fe0ff', 'glow'],
              ]
            : lift(person(who).slice(3), -0.06, -0.4)),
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
    if (!space && d.ride !== 'boat') g.add((u.sh = spot1().clone()));
  }
  return g;
}

// how it leans and what turns on it: a boat lifts its bow, what flies or dives leans into the bend
function stir(g, v, steer, dt) {
  const u = g.userData,
    { x, z } = g.position;
  if (!u.ride || u.ws.length) {
    roll(g, v, steer, dt);
    return;
  }
  if (u.real) {
    parts(u, v, dt);
    return;
  }
  const k = clamp(v / 14, 0, 1),
    t = performance.now() / 1000;
  u.lean = (u.lean || 0) + (-(steer || 0) * k - (u.lean || 0)) * Math.min(1, dt * 7);
  if (u.ride === 'boat') {
    u.b.position.y = Math.sin(t * 2.3 + x * 0.3) * 0.05;
    u.b.rotation.x = k * 0.09 + Math.sin(t * 1.7 + z * 0.3) * 0.02;
    u.b.rotation.z = u.lean * 0.16;
  } else u.b.rotation.z = u.lean * { offroad: 0.07, ship: 0.7 }[u.ride] || 0.25;
  parts(u, v, dt);
}
// what turns, burns and foams on it
function parts(u, v, dt) {
  const k = clamp(v / 14, 0, 1);
  if (u.flame) u.flame.scale.set(1, 1, 0.15 + k * (0.9 + Math.sin(performance.now() / 25) * 0.12));
  if (u.screw) u.screw.rotation.z += dt * (2 + v);
  if (u.wake) {
    u.wake.visible = v > 2;
    u.wake.scale.set(0.6 + k * 0.5, 1, 0.4 + k * 0.8);
  }
}
// where it stands on the road, and the same
function pose(g, x, y, z, yaw, sl, v, steer, slide, dt) {
  g.position.set(x, y, z);
  g.rotation.order = 'YXZ';
  g.rotation.set(Math.atan(sl || 0), -yaw - (slide || 0) * 0.34, 0);
  stir(g, v, steer, dt);
}

// The own vehicle as its law has it: how it stands, leans and jumps, and every wheel on its spring. c: its state, V: its numbers (rides.js)
const Q = new T.Vector3();
function ride(g, c, V, steer, dt) {
  const u = g.userData,
    s = Math.sin(c.yaw),
    k = Math.cos(c.yaw);
  u.real = true;
  g.position.set(c.x, c.y, c.z);
  g.quaternion.set(c.q1, c.q2, c.q3, c.q0);
  stir(g, c.vx * s - c.vz * k, steer, dt);
  if (u.sh) u.sh.visible = !c.air;
  if (V.law !== 'wheels') return;
  u.ws.forEach((w, i) => {
    if (w.y === undefined) w.y = w.t.position.y;
    const p = w.t.position;
    // the ground under this wheel against where the wheel hangs when the car stands
    Q.set(p.x, 0, p.z).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion);
    p.y = w.y + clamp(c.air ? -V.travel * 0.6 : c['g' + i] - c.y - Q.y, -V.travel, V.travel) / g.scale.x;
  });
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

export { craft, pose, ride, shadow, stir };
