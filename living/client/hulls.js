// How a vehicle looks from outside: from its answer `look` (docs/cockpit.md, section 2) to a thing in the picture. The own one and those of the others.
import { craft, stir } from './crafts.js';
import { seat } from './seat.js';
import { body } from './shapes.js';
import { THREE as T } from './three.js';

const RED = '#ff5a4d',
  drone = (color) =>
    body([
      [0, 0, 0, 0.16, 0.07, 0.32, '#23262e'],
      [0, 0.07, 0, 0.12, 0.05, 0.2, color],
      [-0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0, 0.015, 0, 0.4, 0.03, 0.05, '#3a3f4a'],
      [0, 0.02, -0.17, 0.07, 0.05, 0.03, '#dff2ff', 'glow'],
      [0, 0.02, 0.17, 0.09, 0.04, 0.02, RED, 'glow'],
      ...[
        [-0.19, -0.2],
        [0.19, -0.2],
        [-0.19, 0.2],
        [0.19, 0.2],
      ].flatMap(([x, z]) => [
        [x, 0.04, z, 0.05, 0.05, 0.05, color],
        [x, 0.095, z, 0.3, 0.012, 0.035, '#d5dbe4', 'spin'],
      ]),
    ]);

// What swims brings its own water along where the place has none: a boat a round lake that ends in nothing, what dives a drop
const once = (f) => {
    let v = null;
    return () => v || (v = f());
  },
  paint = (o) =>
    new T.MeshBasicMaterial({
      color: new T.Color('#2f9fd8').convertSRGBToLinear(),
      transparent: true,
      depthWrite: false,
      ...o,
    }),
  lake = once(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d'),
      q = c.createRadialGradient(64, 64, 20, 64, 64, 63);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.7, '#ccc');
    q.addColorStop(1, '#000');
    c.fillStyle = q;
    c.fillRect(0, 0, 128, 128);
    const g = new T.CircleGeometry(5.5, 36);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.05, 0);
    return [
      g,
      paint({ alphaMap: new T.CanvasTexture(cv), opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }),
    ];
  }),
  drop = once(() => {
    const g = new T.SphereGeometry(1, 22, 14);
    g.scale(1.9, 1.7, 3.1);
    g.translate(0, 0.5, 0);
    return [g, paint({ opacity: 0.24, side: T.DoubleSide })];
  });

// what drives, swims or sails: the same boxes as in the races (crafts.js), and its water
function driven(look, water) {
  const g = new T.Group(),
    c = craft(look, look.color),
    w = water && new T.Mesh(...water());
  g.add(c);
  if (w) {
    w.renderOrder = 1;
    g.add(w);
  }
  c.userData.real = true; // how it leans comes from its law, for the own one and for those of the others
  g.userData = { c, w, yaw: null, steer: 0, seen: [1, 1.6], tall: 1.9 };
  return g;
}

// A thing of a player is its own picture, with its poses and its words: frame.js puts it where this empty place goes. Only the water is ours
const led = new Map(); // the number of a thing that somebody drives -> the place where it is
function thing(look) {
  const g = new T.Group(),
    water = { boat: lake, submarine: drop }[look.ride],
    [, h, l] = look.size || [1, 1.6, 3.4];
  g.userData = { thing: look.thing, seen: [1, 1], tall: h + 0.4 };
  if (water) {
    const w = (g.userData.w = new T.Mesh(...water()));
    w.scale.setScalar(Math.max(1, l / 3.4));
    w.renderOrder = 1;
    g.add(w);
  }
  return g;
}

const HULLS = {
  drone: (look) => drone(look.color),
  car: (look) => driven(look),
  offroad: (look) => driven(look),
  boat: (look) => driven(look, lake),
  ship: (look) => driven(look),
  submarine: (look) => driven(look, drop),
};

// look: { ride, color, look }, or { ride, thing, size } for a thing of a player. Whoever brings a new vehicle adds one line to HULLS. seen: how much larger than real one is drawn for the others,
// from a vehicle and from above; tall: how high over it its name stands
const kind = (ride) => (HULLS[ride] ? ride : 'drone'),
  hull = (look) => {
    const g = look.thing ? thing(look) : HULLS[kind(look.ride)](look);
    g.userData = { seen: [1.9, 3.4], tall: 0.5, ...g.userData };
    return g;
  };

const NOSE = new T.Vector3(),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// What moves on it follows from how it goes: v is its speed [x, y, z], dt the time since the last picture, 0 in a pause. run: do its motors run
function spin(g, run, v, dt) {
  const u = g.userData;
  if (u.thing) return swim(g);
  if (!u.c) {
    if (run) for (const m of u.mv || []) m.rotation.y += 0.9;
    return;
  }
  if (!(dt > 0)) return;
  NOSE.set(0, 0, -1).applyQuaternion(g.quaternion);
  const yaw = Math.atan2(NOSE.x, -NOSE.z),
    turn = u.yaw === null ? 0 : wrap(yaw - u.yaw) / dt;
  u.yaw = yaw;
  u.steer += (Math.max(-1, Math.min(1, turn / 1.6)) - u.steer) * Math.min(1, dt * 8);
  stir(u.c, v[0] * NOSE.x + v[2] * NOSE.z, u.steer, dt);
  swim(g);
}
// its own water is seen only where the place has none
function swim(g) {
  const { w } = g.userData;
  if (!w) return;
  const { x, y, z } = g.position,
    sea = seat.place.water && seat.place.water(x, z);
  w.visible = !(Number.isFinite(sea) && sea > y - 0.3);
  if (w.geometry === lake()[0]) w.quaternion.copy(g.quaternion).invert(); // a lake stays level when its boat climbs
}

export { hull, kind, led, spin };
