// What a box of a look can be besides a box: round things, slopes, wings (the tenth value of a box, laws.js), how it is tilted, and what it is made of.
// Every form fills the room of its box, so the size of a thing and what one can bump into stay what they were.
import { person, ROLES } from './clay-folk.js';
import { THREE as T } from './three.js';

const V = (l) => l.map((p) => new T.Vector2(...p)),
  C = new T.Color(),
  made = new Map();
// an outline seen from the side (z to the front, y up), one wide
const side = (pts) => {
    const g = new T.ExtrudeGeometry(new T.Shape(V(pts)), { depth: 1, bevelEnabled: false, curveSegments: 20 });
    return g.translate(0, 0, -0.5).rotateY(-Math.PI / 2);
  },
  half = (r, tube) => new T.TorusGeometry(r, tube, 10, 32, Math.PI);

// the forms, one step in size, their middle at 0
const FORMS = {
  tube: () => new T.CylinderGeometry(0.5, 0.5, 1, 24),
  ball: () => new T.SphereGeometry(0.5, 24, 16),
  dome: () => new T.SphereGeometry(0.5, 28, 10, 0, 7, 0, Math.PI / 2).scale(1, 2, 1).translate(0, -0.5, 0),
  cone: () => new T.CylinderGeometry(0.02, 0.5, 1, 24),
  cut: () => new T.CylinderGeometry(0.42, 0.7071, 1, 4, 1).rotateY(Math.PI / 4),
  wedge: () =>
    side([
      [-0.5, -0.5],
      [0.5, -0.5],
      [-0.5, 0.5],
    ]),
  // a wing with its point to the front
  delta: () =>
    new T.ExtrudeGeometry(
      new T.Shape(
        V([
          [0, 0.5],
          [0.07, 0.42],
          [0.5, -0.36],
          [0.5, -0.5],
          [0.12, -0.44],
          [-0.12, -0.44],
          [-0.5, -0.5],
          [-0.5, -0.36],
          [-0.07, 0.42],
        ]),
      ),
      { depth: 0.7, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.15, bevelSegments: 3 },
    )
      .translate(0, 0, -0.35)
      .rotateX(Math.PI / 2),
  ring: () => new T.TorusGeometry(0.42, 0.08, 10, 40).scale(1, 1, 6.25),
  arch: () => half(0.45, 0.05).scale(1, 2, 10).translate(0, -0.5, 0),
};
// a tube lies along the side that is not like the two others: a mast stands, a barrel lies, a wheel is a slice
const along = (w, h, d) => {
  const l = [Math.abs(h - d), Math.abs(w - d), Math.abs(w - h)];
  return l[1] <= l[0] && l[1] <= l[2] ? 'y' : l[0] <= l[2] ? 'x' : 'z';
};
// round edges: the bevel is as wide on every side, so it has to know the size
function soft(w, h, d) {
  const r = Math.min(w, h, d) * 0.22,
    s = new T.Shape(
      V([
        [-w / 2 + r, -h / 2 + r],
        [w / 2 - r, -h / 2 + r],
        [w / 2 - r, h / 2 - r],
        [-w / 2 + r, h / 2 - r],
      ]),
    );
  return new T.ExtrudeGeometry(s, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 3,
  }).translate(0, 0, -d / 2 + r);
}
function form(kind, w, h, d) {
  if (kind === 'soft') return soft(w, h, d);
  const way = kind === 'tube' || kind === 'cone' ? along(w, h, d) : '',
    key = kind + (kind === 'cone' ? '' : way);
  let g = made.get(key);
  if (!g) {
    g = kind ? FORMS[kind]() : new T.BoxGeometry(1, 1, 1);
    if (kind === 'tube' && way === 'x') g.rotateZ(Math.PI / 2);
    if (kind === 'tube' && way === 'z') g.rotateX(Math.PI / 2);
    made.set(key, g);
  }
  return g.clone().scale(w, h, d);
}
// one of the people of the clay style, as tall as the box; looks to the front
const folk = new Map();
function figure(role, w, h, d) {
  let g = folk.get(role);
  if (!g) {
    g = person(role, 0.8);
    g.computeBoundingBox();
    const b = g.boundingBox,
      s = b.getSize(new T.Vector3());
    g.translate(0, -(b.min.y + b.max.y) / 2, 0).scale(1 / s.x, 1 / s.y, 1 / s.x);
    g.userData.deep = s.z / s.x;
    folk.set(role, g);
  }
  const k = Math.min(w, d / g.userData.deep);
  return g.clone().scale(k, h, k);
}
// rough, metal, camouflage
const STUFF = {
  metal: [0.38, 0.85, 0],
  paint: [0.42, 0.25, 0],
  glass: [0.06, 0.65, 0],
  rubber: [0.92, 0.001, 0],
  stone: [0.72, 0.001, 0],
  gold: [0.24, 1, 0],
  camo: [0.78, 0.12, 1],
  wood: [0.8, 0.001, 0],
};

// the boxes of a look as one mesh, like merged() of shapes.js, when at least one of them has a form or a tilt
function formed(bs) {
  const p = [],
    n = [],
    c = [],
    s = [],
    ix = [],
    turn = new T.Euler(),
    M = new T.Matrix4();
  for (const b of bs) {
    const l = String(b[9] || '').split(' '),
      who = l.find((k) => ROLES[k]),
      kind = l.find((k) => FORMS[k] || k === 'soft') || '',
      stuff = STUFF[l.find((k) => STUFF[k])] || [0, 0, 0],
      g = who ? figure(who, b[3], b[4], b[5]) : form(kind, b[3], b[4], b[5]);
    if (b[10]) g.applyMatrix4(M.makeRotationFromEuler(turn.set(...b[10].map((v) => (v * Math.PI) / 180), 'YXZ')));
    g.translate(b[0], b[1] + b[4] / 2, b[2]);
    C.set(b[6]).convertSRGBToLinear();
    const own = who && g.attributes,
      from = p.length / 3,
      many = g.attributes.position.count,
      i = g.index ? g.index.array : Array.from({ length: many }, (_, k) => k);
    for (const v of g.attributes.position.array) p.push(v);
    for (const v of g.attributes.normal.array) n.push(v);
    for (let k = 0; k < many; k++) {
      if (!own) c.push(C.r, C.g, C.b);
      else {
        const d = own.mark.getZ(k), // its clothes take the colour of the box
          m = (v, w) => v * (1 - d + d * w);
        c.push(m(own.color.getX(k), C.r), m(own.color.getY(k), C.g), m(own.color.getZ(k), C.b));
      }
      s.push(...stuff);
    }
    for (const v of i) ix.push(from + v);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setAttribute('stuff', new T.Float32BufferAttribute(s, 3));
  g.setIndex(ix);
  return g;
}

export { formed };
