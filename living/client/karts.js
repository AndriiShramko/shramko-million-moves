// The cars: the boxes they are made of, the wheels, who sits in them, how they lean, their shadow and the ghost of the best lap.
import { body } from './arena-state.js';
import { col, geo, heap, lit, quad, tri } from './mesh.js';
import { THREE as T } from './three.js';

let wheel = null;
const tyre = () =>
  wheel ||
  (wheel = (() => {
    const h = heap(),
      n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        p = (t, r, x) => [x, Math.sin(t) * r, Math.cos(t) * r];
      quad(h, p(a, 1, -0.5), p(b, 1, -0.5), p(b, 1, 0.5), p(a, 1, 0.5), col('#1a1c21'));
      for (const x of [-0.5, 0.5]) {
        quad(h, p(a, 0.55, x), p(b, 0.55, x), p(b, 1, x), p(a, 1, x), col('#23262e'));
        tri(h, p(a, 0.55, x), p(b, 0.55, x), [x, 0, 0], col(i % 4 < 2 ? '#e9ecf1' : '#8b93a1'));
      }
    }
    return geo(h);
  })());
const base = (c, c2) => [
  [0, 0.14, 0.05, 0.92, 0.14, 1.75, '#23262e'],
  [0, 0.2, -0.72, 0.62, 0.2, 0.75, c],
  [0, 0.2, -1.12, 1.24, 0.12, 0.2, c2],
  [-0.56, 0.16, 0.12, 0.28, 0.3, 0.95, c],
  [0.56, 0.16, 0.12, 0.28, 0.3, 0.95, c],
  [-0.56, 0.46, 0.12, 0.3, 0.04, 0.8, c2],
  [0.56, 0.46, 0.12, 0.3, 0.04, 0.8, c2],
  [0, 0.26, 0.5, 0.6, 0.6, 0.14, '#17191e'],
  [0, 0.24, 0.84, 0.78, 0.36, 0.34, c],
  [0, 0.6, 0.8, 0.5, 0.1, 0.3, '#5b6673'],
  [-0.27, 0.4, 1.02, 0.16, 0.1, 0.03, '#ff5a4d', 'glow'],
  [0.27, 0.4, 1.02, 0.16, 0.1, 0.03, '#ff5a4d', 'glow'],
  [-0.3, 0.17, 0.95, 0.1, 0.1, 0.3, '#8b93a1'],
  [0.3, 0.17, 0.95, 0.1, 0.1, 0.3, '#8b93a1'],
  [0, 0.95, 0.92, 1.16, 0.07, 0.34, c2],
  [-0.6, 0.88, 0.92, 0.04, 0.22, 0.4, c],
  [0.6, 0.88, 0.92, 0.04, 0.22, 0.4, c],
  [-0.5, 0.5, 0.92, 0.06, 0.46, 0.2, '#23262e'],
  [0.5, 0.5, 0.92, 0.06, 0.46, 0.2, '#23262e'],
  [0, 0.55, -0.28, 0.32, 0.05, 0.05, '#17191e'],
];
const person = (c) => [
  [0, 0.3, 0.26, 0.42, 0.46, 0.3, '#f6f3ec'],
  [-0.26, 0.52, 0.04, 0.13, 0.13, 0.44, '#f6f3ec'],
  [0.26, 0.52, 0.04, 0.13, 0.13, 0.44, '#f6f3ec'],
  [0, 0.77, 0.24, 0.38, 0.36, 0.4, c],
  [0, 0.84, 0.02, 0.32, 0.15, 0.05, '#10131a'],
  [0, 1.13, 0.24, 0.1, 0.03, 0.4, '#ffffff'],
];
// a virtual driver never looks like a person: a grey head with two lights and an aerial
const robot = [
    [0, 0.3, 0.26, 0.44, 0.4, 0.3, '#7b8594'],
    [-0.27, 0.5, 0.06, 0.1, 0.1, 0.42, '#9aa3b0'],
    [0.27, 0.5, 0.06, 0.1, 0.1, 0.42, '#9aa3b0'],
    [0, 0.74, 0.24, 0.46, 0.34, 0.36, '#c9d3dd'],
    [-0.1, 0.85, 0.04, 0.1, 0.1, 0.05, '#3fe0ff', 'glow'],
    [0.1, 0.85, 0.04, 0.1, 0.1, 0.05, '#3fe0ff', 'glow'],
    [0, 1.08, 0.24, 0.03, 0.3, 0.03, '#5b6673'],
    [0, 1.36, 0.24, 0.1, 0.1, 0.1, '#3fe0ff', 'glow'],
  ],
  WHEELS = [
    [-0.62, -0.72, 0.24, 0.25],
    [0.62, -0.72, 0.24, 0.25],
    [-0.66, 0.66, 0.3, 0.32],
    [0.66, 0.66, 0.3, 0.32],
  ];
const PAINT = ['#6c7a89', '#8a7f6a', '#6a8a7f', '#7f6a8a', '#8a6a6f', '#6a758a', '#7d8a6a', '#8a8577'],
  safe = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#ffd23f');
// a soft dark spot under a car that drives: it is always exactly there, and the real shadows need not be counted again for every picture
const spot1 = () =>
  spot1.m ||
  (spot1.m = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d'),
      q = c.createRadialGradient(32, 32, 6, 32, 32, 31);
    q.addColorStop(0, '#000000b0');
    q.addColorStop(0.55, '#00000078');
    q.addColorStop(1, '#00000000');
    c.fillStyle = q;
    c.fillRect(0, 0, 64, 64);
    const g = new T.PlaneGeometry(2.1, 2.9);
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(cv),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
    );
    m.position.y = 0.035;
    m.renderOrder = 1;
    return m;
  })());

function kart(color, no) {
  // no: the number of a virtual driver, undefined for a person, null: nobody sits in it
  const c = no >= 0 && no !== null ? PAINT[no % 8] : safe(color),
    g = new T.Group(),
    b = body([
      ...base(c, no >= 0 && no !== null ? '#3a4048' : '#fffdf7'),
      ...(no === null ? [] : no >= 0 ? robot : person(c)),
    ]);
  g.add(b);
  const ws = WHEELS.map(([x, z, w, r]) => {
    const m = new T.Mesh(tyre(), lit),
      t = new T.Group();
    m.scale.set(w, r, r);
    t.position.set(x, r, z);
    t.add(m);
    g.add(t);
    return { t, m };
  });
  g.userData = { b, ws, roll: 0 };
  g.scale.setScalar(1.12);
  if (no !== null) {
    g.traverse((o) => {
      o.castShadow = false;
    });
    g.add((g.userData.sh = spot1().clone()));
  }
  return g;
}

// where it is, how it leans: steer turns the front wheels, slide turns the whole car a little more than it goes
function pose(g, x, y, z, yaw, sl, v, steer, slide, dt) {
  const u = g.userData;
  g.position.set(x, y, z);
  g.rotation.set(0, -yaw - (slide || 0) * 0.34, 0, 'YXZ');
  g.rotation.order = 'YXZ';
  g.rotation.x = Math.atan(sl || 0);
  u.b.rotation.z = -(steer || 0) * Math.min(1, v / 14) * 0.07;
  u.roll -= v * dt * 3.2;
  u.ws.forEach((w, i) => {
    w.m.rotation.x = u.roll;
    if (i < 2) w.t.rotation.y = -(steer || 0) * 0.42;
  });
}

function shadow() {
  const g = kart('#bfe6ff');
  g.remove(g.userData.sh);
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
// a car that one drives through is see-through for that moment
const glass = new Map(),
  clear = (m) => {
    let k = glass.get(m);
    if (!k) {
      k = m.clone();
      k.transparent = true;
      k.opacity = 0.32;
      k.depthWrite = false;
      glass.set(m, k);
    }
    return k;
  };

function thin(g, on) {
  const u = g.userData;
  if (!!u.thin === on) return;
  u.thin = on;
  if (!u.skin) {
    u.skin = [];
    g.traverse((o) => {
      if (o.isMesh && o !== u.sh) u.skin.push([o, o.material]);
    });
  }
  for (const [o, m] of u.skin) o.material = on ? clear(m) : m;
  if (u.sh) u.sh.visible = !on;
}

export { kart, PAINT, person, pose, robot, safe, shadow, spot1, thin, tyre };
