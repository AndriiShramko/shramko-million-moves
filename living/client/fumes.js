// Fire, smoke, dust and pieces that fly, in the styles that have them. In the real one they are
// one mesh of soft pictures that always look at the eye, drawn in one go; in the one of clay they are balls of clay and cotton that swell and shrink.
import { clay, deep, lin } from './clay.js';
import { kit } from './clay-kit.js';
import { scene } from './scene.js';
import { puff } from './skins.js';
import { modelled } from './style.js';
import { THREE as T } from './three.js';

const MOST = 700,
  PIECES = 160,
  rnd = Math.random,
  C = new T.Color(),
  O = new T.Object3D();
let mesh = null,
  bits = null,
  flash = null,
  fires = [];
const list = [],
  flying = Array.from({ length: PIECES }, () => ({ l: 0, p: new T.Vector3(), v: new T.Vector3(), floor: 0 }));
let next = 0;

function ready() {
  if (mesh) return;
  const g = new T.InstancedBufferGeometry(),
    q = new T.PlaneGeometry(1, 1),
    many = (n) => new T.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(T.DynamicDrawUsage);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('at', many(4)); // the place and the size
  g.setAttribute('tone', many(4)); // the colour and how thick
  g.setAttribute('kind', many(2)); // how it is turned, and 1 for fire
  mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { pic: { value: puff() }, haze: { value: scene.fog.color } },
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 at, tone; attribute vec2 kind; varying vec2 u; varying vec4 c; varying float hot, light, away;
        void main() {
          float s = sin(kind.x), k = cos(kind.x);
          vec4 p = viewMatrix * vec4(at.xyz, 1.0);
          p.xy += mat2(k, s, -s, k) * position.xy * at.w;
          u = uv; c = tone; hot = kind.y; light = position.y; away = smoothstep(60.0, 3200.0, -p.z);
          light = (mat2(k, s, -s, k) * position.xy).y;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform sampler2D pic; uniform vec3 haze; varying vec2 u; varying vec4 c; varying float hot, light, away;
        void main() {
          vec4 t = texture2D(pic, u);
          float a = t.a * c.a;
          vec3 smoke = mix(c.rgb * t.rgb / max(t.a, 0.01) * (0.75 + light * 0.8), haze, away);
          gl_FragColor = hot > 0.5 ? vec4(c.rgb * a * a * 1.6, a * 0.15) : vec4(smoke * a, a);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.userData.air = true;
  mesh.renderOrder = 50;
  bits = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.16),
    new T.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.9 }),
    PIECES,
  );
  bits.frustumCulled = false;
  bits.userData.air = true;
  flash = new T.PointLight(0xffa04a, 0, 90, 1.8);
}
// the same as balls: fire shines, smoke does not. Such films are made of single pictures, twelve in a second
let lumps = null;
const BALLS = 220,
  FIRE = ['#ff6a2a', '#ffb02e', '#ffd75a', '#f2452e'].map(lin);
function balls() {
  if (!lumps)
    lumps = [clay({ size: 0.5, glow: 0.9, day: 0.75 }), clay({ size: 0.4, deep: 1, gloss: 0.02 })].map((m) => {
      const g = kit(0.6)
          .lump('#ffffff', 0, 0, 0, 0.5, { a: 0.13, n: 16, m: [0, 0, 1, 0] })
          .done(0),
        o = new T.InstancedMesh(g, m, BALLS);
      g.setAttribute(
        'dye',
        new T.InstancedBufferAttribute(new Float32Array(BALLS * 3), 3).setUsage(T.DynamicDrawUsage),
      );
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.frustumCulled = false;
      o.customDepthMaterial = deep;
      o.userData.air = true;
      return o;
    });
  if (!lumps[0].parent) scene.add(...lumps);
  const n = [0, 0];
  for (let i = list.length; i--;) {
    const e = list[i],
      k = e.hot ? 0 : 1;
    if (n[k] >= BALLS || e.hot > 4) continue;
    const t = Math.floor(e.t * 12) / 12 / e.l,
      s = (e.s0 + (e.s1 - e.s0) * (1 - Math.pow(1 - t, 2.4))) * 0.55 * Math.min(1, (1 - t) * 2.2);
    O.position.set(e.x, e.y, e.z);
    O.rotation.set(e.a, e.a * 2 + Math.floor(e.t * 6) * 0.4, 0);
    O.scale.setScalar(Math.max(0.001, s));
    O.updateMatrix();
    lumps[k].setMatrixAt(n[k], O.matrix);
    const c = e.hot ? FIRE[Math.floor(e.a * 7) & 3] : e;
    lumps[k].geometry.attributes.dye.setXYZ(n[k]++, c.r, c.g, c.b);
  }
  O.scale.setScalar(1);
  lumps.forEach((o, k) => {
    o.count = n[k];
    o.instanceMatrix.needsUpdate = o.geometry.attributes.dye.needsUpdate = true;
  });
}
// one soft piece. s0, s1: its size when it comes and when it goes, l: seconds, o: how thick, hot: it is fire
function add(x, y, z, c, s0, s1, l, o, v, hot = 0, rise = 0) {
  if (list.length >= MOST) list.shift();
  C.set(c).convertSRGBToLinear();
  if (hot) C.multiplyScalar(hot);
  list.push({
    x,
    y,
    z,
    r: C.r,
    g: C.g,
    b: C.b,
    s0,
    s1,
    l,
    o,
    v,
    hot,
    rise,
    t: 0,
    a: rnd() * 6.3,
    w: (rnd() - 0.5) * 0.8,
  });
}
const way = (s, up = 0) => {
  const a = rnd() * 6.283,
    y = rnd() * 0.8 - 0.1,
    k = s * (0.4 + rnd() * 0.6);
  return [Math.cos(a) * k, y * k + up, Math.sin(a) * k];
};
function smoke(x, y, z, k, l = 3, c = '#6a665f') {
  add(x, y, z, c, k * 0.5, k * 2.6, l, 0.5, [rnd() - 0.2, 1.4 + rnd() * 1.6, rnd() - 0.5], 0, 0.5);
}
// what burns, once
function flame(x, y, z, k) {
  add(
    x + (rnd() - 0.5) * k,
    y,
    z + (rnd() - 0.5) * k,
    rnd() < 0.5 ? '#ff9a40' : '#ff7a22',
    k,
    k * 1.6,
    0.45,
    0.9,
    [0, 2.4, 0],
    2.4,
  );
}
// an explosion, k is its size: 1 is a grenade of a drone
function blast(x, y, z, k = 1) {
  k = Math.min(4, Math.max(0.3, k));
  ready();
  add(x, y, z, '#fff0c8', 4 * k, 11 * k, 0.13, 1, [0, 0, 0], 5);
  for (let i = 0; i < 13; i++)
    add(x, y, z, i % 2 ? '#ff8a30' : '#ffb050', 1.6 * k, 5.5 * k, 0.4 + rnd() * 0.4, 0.95, way(9 * k), 2.8);
  for (let i = 0; i < 20; i++)
    add(
      x,
      y,
      z,
      i % 3 ? '#4a443f' : '#8a7f72',
      2.2 * k,
      (8 + rnd() * 6) * k,
      2.4 + rnd() * 3,
      0.7,
      way(6 * k, 2.6),
      0,
      1.6,
    );
  for (let i = 0; i < 22; i++) {
    const e = flying[next++ % PIECES];
    e.p.set(x, y, z);
    e.v.set(...way(24 * k, 6));
    e.l = 3;
  }
  flash.position.set(x, y + 2, z);
  flash.intensity = 14 * k;
}
// it burns for a while
function blaze(x, y, z, k = 1, l = 2.4) {
  ready();
  fires.push({ x, y, z, k: Math.min(3, k), l });
  if (fires.length > 12) fires.shift();
}
// what the usual style shows as small cubes: much of it is an explosion, little of it sparks and dust
function fumes(x, y, z, c, n, v) {
  ready();
  if (n >= 26) return blast(x, y, z, v / 5);
  const tone = Array.isArray(c) ? c[0] : c;
  for (let i = 0; i < Math.min(8, n / 3); i++) add(x, y, z, tone, 0.12, 0.3, 0.25 + rnd() * 0.2, 1, way(v * 3, 2), 2.5);
  for (let i = 0; i < Math.min(5, n / 4); i++)
    add(x, y, z, '#b0a898', 0.4, 1.8, 0.9 + rnd() * 0.6, 0.35, way(v * 0.6, 1));
}
const hit = (x, y, z) => fumes(x, y, z, '#ffd080', 12, 2.4);

const E = new T.Vector3();
function step(dt, eye) {
  ready();
  if (!mesh.parent) scene.add(mesh, bits, flash);
  flash.intensity *= Math.exp(-dt * 9);
  fires = fires.filter((f) => (f.l -= dt) > 0);
  for (const f of fires) {
    if (rnd() < dt * 16) flame(f.x, f.y, f.z, f.k * 1.3);
    if (rnd() < dt * 8) smoke(f.x, f.y + f.k, f.z, f.k * 2.4, 4.5, '#3a3632');
  }
  for (let i = list.length; i--;) {
    const e = list[i];
    e.t += dt;
    if (e.t >= e.l) {
      list.splice(i, 1);
      continue;
    }
    const slow = 1 - Math.min(1, dt * (e.rise ? 1.7 : 0.9));
    for (let k = 0; k < 3; k++) e.v[k] *= slow;
    e.v[1] += e.rise * dt;
    e.x += e.v[0] * dt;
    e.y = Math.max(0.1, e.y + e.v[1] * dt);
    e.z += e.v[2] * dt;
    e.a += e.w * dt;
    e.far = E.set(e.x, e.y, e.z).distanceToSquared(eye.position);
  }
  mesh.visible = !modelled();
  if (modelled()) balls();
  else if (lumps) for (const o of lumps) o.count = 0;
  list.sort((a, b) => b.far - a.far);
  const { at, tone, kind } = mesh.geometry.attributes;
  list.forEach((e, i) => {
    const t = e.t / e.l;
    at.setXYZW(i, e.x, e.y, e.z, e.s0 + (e.s1 - e.s0) * (1 - Math.pow(1 - t, 2.4)));
    tone.setXYZW(i, e.r, e.g, e.b, e.o * Math.min(1, t * 14) * Math.pow(1 - t, 1.3));
    kind.setXY(i, e.a, e.hot ? 1 : 0);
  });
  mesh.geometry.instanceCount = list.length;
  at.needsUpdate = tone.needsUpdate = kind.needsUpdate = true;
  flying.forEach((e, i) => {
    if ((e.l -= dt) > 0) {
      e.v.y -= 9.8 * dt;
      e.p.addScaledVector(e.v, dt);
      if (e.p.y < 0.15) {
        e.p.y = 0.15;
        e.v.multiplyScalar(0.35);
        e.v.y = Math.abs(e.v.y);
      }
    } else e.p.y = -50;
    O.position.copy(e.p);
    O.rotation.set(e.l * 7, i, e.l * 5);
    O.updateMatrix();
    bits.setMatrixAt(i, O.matrix);
  });
  bits.instanceMatrix.needsUpdate = true;
}

export { blast, blaze, fumes, hit, smoke, step };
