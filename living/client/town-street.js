// What stands along the streets of a town: trees, lamps, parked cars. Each kind is one mesh that the graphics card draws many times.
import { leaves, lin, rnd } from './skins.js';
import { THREE as T } from './three.js';

// several pieces as one, without their own materials
function join(l) {
  const p = [],
    n = [],
    u = [];
  for (const g0 of l) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    for (const v of g.attributes.position.array) p.push(v);
    for (const v of g.attributes.normal.array) n.push(v);
    for (const v of g.attributes.uv.array) u.push(v);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  return g;
}
const E = new T.Euler(),
  M = new T.Matrix4(),
  O = new T.Object3D(),
  C = new T.Color();
function crowd(g, m, n, shade = true) {
  const o = new T.InstancedMesh(g, m, n);
  o.castShadow = shade;
  o.receiveShadow = true;
  o.frustumCulled = false;
  o.userData.air = true;
  return o;
}
const triples = (l, n) => Array.from({ length: l.length / n }, (_, i) => l.slice(i * n, i * n + n));

function trees(l) {
  const cards = [],
    wood = [new T.CylinderGeometry(0.13, 0.24, 4.6, 7).translate(0, 2.3, 0)],
    V = new T.Vector3();
  for (let i = 0; i < 84; i++) {
    const g = new T.PlaneGeometry(1.9, 1.9),
      t = rnd() * 6.28,
      v = Math.acos(2 * rnd() - 1),
      r = 0.7 + rnd() * 2,
      at = g.attributes.position,
      nn = g.attributes.normal;
    g.applyMatrix4(M.makeRotationFromEuler(E.set(rnd() * 6, rnd() * 6, rnd() * 6)));
    g.translate(
      Math.sin(v) * Math.cos(t) * r * 1.15,
      5.7 + Math.cos(v) * r * 1.25,
      Math.sin(v) * Math.sin(t) * r * 1.15,
    );
    // the light falls on the crown as on a ball, not on every leaf by itself
    for (let k = 0; k < 4; k++) {
      V.set(at.getX(k), at.getY(k) - 4.9, at.getZ(k)).normalize();
      nn.setXYZ(k, V.x, V.y, V.z);
    }
    cards.push(g);
  }
  for (let i = 0; i < 5; i++) {
    const g = new T.CylinderGeometry(0.04, 0.1, 2.6, 5).translate(0, 1.3, 0);
    g.rotateZ(0.5 + rnd() * 0.4);
    g.rotateY(i * 1.26);
    wood.push(g.translate(0, 3.6, 0));
  }
  const leaf = new T.MeshStandardMaterial({
    map: leaves(),
    alphaTest: 0.4,
    side: T.DoubleSide,
    roughness: 0.75,
    color: new T.Color(2.1, 2, 1.7),
  });
  leaf.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;',
    );
  };
  const n = l.length / 2,
    crown = crowd(join(cards), leaf, n),
    trunk = crowd(join(wood), new T.MeshStandardMaterial({ color: lin('#8a7a68'), roughness: 1 }), n);
  crown.userData.thin = true; // the shade in corners (lens.js) does not know that a leaf has holes
  triples(l, 2).forEach(([x, z], i) => {
    const s = 0.8 + rnd() * 0.65;
    O.position.set(x, 0, z);
    O.rotation.set(0, rnd() * 6.3, 0);
    O.scale.set(s, s * (0.9 + rnd() * 0.3), s);
    O.updateMatrix();
    crown.setMatrixAt(i, O.matrix);
    trunk.setMatrixAt(i, O.matrix);
    crown.setColorAt(i, C.setHSL(0.2 + rnd() * 0.07, 0.25, 0.72 + rnd() * 0.25).convertSRGBToLinear());
  });
  O.scale.set(1, 1, 1);
  return [crown, trunk];
}
function lamps(l) {
  const g = join([
      new T.CylinderGeometry(0.07, 0.13, 9, 8).translate(0, 4.5, 0),
      new T.CylinderGeometry(0.05, 0.05, 2.4, 6).rotateX(1.45).translate(0, 9.05, 1.1),
      new T.BoxGeometry(0.3, 0.12, 0.8).translate(0, 9.15, 2.4),
    ]),
    m = new T.MeshStandardMaterial({ color: lin('#50565c'), metalness: 0.7, roughness: 0.5 }),
    o = crowd(g, m, l.length / 2);
  triples(l, 2).forEach(([x, z], i) => {
    O.position.set(x, 0, z);
    O.rotation.set(0, (i % 2) * Math.PI, 0);
    O.updateMatrix();
    o.setMatrixAt(i, O.matrix);
  });
  return [o];
}
// a car seen from the side, its front to x+
function car() {
  const s = new T.Shape(),
    c = new T.Shape(),
    wheels = [];
  s.moveTo(-2.15, 0.32);
  s.lineTo(-2.2, 0.8);
  s.quadraticCurveTo(-2.1, 1, -1.6, 1.02);
  s.quadraticCurveTo(-1.1, 1.45, -0.7, 1.48);
  s.lineTo(0.35, 1.46);
  s.quadraticCurveTo(0.7, 1.4, 1.15, 1);
  s.quadraticCurveTo(2, 0.92, 2.15, 0.72);
  s.lineTo(2.18, 0.34);
  c.moveTo(-1.45, 1.02);
  c.quadraticCurveTo(-1.05, 1.42, -0.7, 1.42);
  c.lineTo(0.32, 1.4);
  c.quadraticCurveTo(0.62, 1.34, 1, 1.02);
  for (const x of [-1.38, 1.35])
    for (const z of [-0.82, 0.82])
      wheels.push(new T.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateX(Math.PI / 2).translate(x, 0.33, z));
  return [
    new T.ExtrudeGeometry(s, {
      depth: 1.45,
      bevelEnabled: true,
      bevelSize: 0.14,
      bevelThickness: 0.16,
      bevelSegments: 3,
    }).translate(0, 0, -0.725),
    new T.ExtrudeGeometry(c, { depth: 1.8, bevelEnabled: false }).translate(0, 0, -0.9),
    join(wheels),
  ];
}
const PAINT = ['#e8e8e6', '#15171a', '#8d9296', '#5a5f64', '#7c1f1c', '#1f3657', '#b9b4a8', '#2b3a33'];
function cars(l) {
  const n = l.length / 3,
    [body, glass, wheel] = car(),
    A = crowd(
      body,
      new T.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
      n,
    ),
    B = crowd(glass, new T.MeshStandardMaterial({ color: lin('#3a4046'), roughness: 0.06, metalness: 0.6 }), n, false),
    D = crowd(wheel, new T.MeshStandardMaterial({ color: lin('#4a4a4a'), roughness: 0.8 }), n);
  triples(l, 3).forEach(([x, z, turn], i) => {
    O.position.set(x, 0.1, z);
    O.rotation.set(0, (turn * Math.PI) / 180, 0);
    O.updateMatrix();
    for (const o of [A, B, D]) o.setMatrixAt(i, O.matrix);
    A.setColorAt(i, C.copy(lin(PAINT[Math.floor(rnd() * PAINT.length)])));
  });
  return [A, B, D];
}
const street = (d) => [
  ...(d.trees.length ? trees(d.trees) : []),
  ...(d.lamps.length ? lamps(d.lamps) : []),
  ...(d.cars.length ? cars(d.cars) : []),
];

export { join, street };
