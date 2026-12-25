// The sky of the clay style: a painted backdrop, clouds of cotton that somebody has kneaded, and at night a moon and stars on it. And the light of the set.
import { again, clay, lin, night as dark, rnd } from './clay.js';
import { kit } from './clay-kit.js';
import { gl, hemi, scene, sun } from './scene.js';
import { THREE as T } from './three.js';

const SUN = new T.Vector3(-34, 58, 30).normalize(),
  MOON = new T.Vector3(-0.5, 0.42, -0.75).normalize(),
  // sun, how strong, light from above, from below, how strong, haze, sky from high to low
  HOURS = [
    ['#ffe2b4', 1.05, '#cfe0f4', '#c8ac84', 0.62, '#d6e2e0', ['#6fadd2', '#a9d0e2', '#ece9dc']],
    ['#9fb0ee', 0.34, '#5a69a8', '#6a4a40', 0.42, '#26264a', ['#0c1024', '#1a1b42', '#3c3158']],
  ].map(([s, a, up, low, b, haze, sky]) => ({
    s: lin(s),
    a,
    up: lin(up),
    low: lin(low),
    b,
    haze: lin(haze),
    sky: sky.map(lin),
  }));
let set = null,
  before = null,
  wide = 90;

function build() {
  again(4242);
  const g = new T.Group(),
    dome = new T.Mesh(
      new T.SphereGeometry(1, 32, 20),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        uniforms: Object.fromEntries(['high', 'mid', 'low'].map((k) => [k, { value: new T.Color() }])),
        vertexShader:
          'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // strokes of a wide brush
        fragmentShader: `varying vec3 d; uniform vec3 high, mid, low;
          void main() {
            vec3 v = normalize(d); float a = atan(v.x, v.z);
            float y = v.y + 0.012 * sin(a * 9.0 + v.y * 40.0) + 0.006 * sin(a * 31.0 - v.y * 90.0);
            vec3 c = mix(low, mid, smoothstep(-0.02, 0.22, y)); c = mix(c, high, smoothstep(0.18, 0.75, y));
            gl_FragColor = vec4(c * (1.0 + 0.03 * sin(y * 160.0 + sin(a * 6.0) * 3.0)), 1.0);
          }`,
      }),
    );
  dome.renderOrder = -999;
  const K = kit(0.8);
  for (let i = 0; i < 17; i++) {
    const a = i * 0.37 * 6.283 + rnd(),
      far = 620 + rnd() * 900,
      s = 34 + rnd() * 34,
      x = Math.cos(a) * far,
      z = Math.sin(a) * far,
      y = 190 + rnd() * 190;
    K.at(x, y, z, -a + Math.PI / 2, s, () => {
      const n = 5 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const u = (k / (n - 1)) * 2 - 1;
        K.lump('#fffaf0', u * 1.7, (1 - u * u) * 0.5 + rnd() * 0.18, (rnd() - 0.5) * 0.7, 0.5 + (1 - u * u) * 0.42, {
          a: 0.1,
          n: 20,
        });
      }
    });
  }
  const cotton = clay({ size: 0.012, deep: 0.9, gloss: 0.02, day: 0.16, glow: 0.03 });
  cotton.fog = false;
  const clouds = new T.Mesh(K.done(0), cotton),
    N = kit(0.9),
    at = (v, r) => v.clone().multiplyScalar(r).toArray();
  N.ball('#ffe9b0', ...at(MOON, 1500), 95, { n: 30 });
  for (const [x, y, r] of [
    [-30, 20, 20],
    [25, -25, 15],
    [20, 35, 12],
    [-20, -40, 11],
  ])
    N.ball('#e8c988', ...at(MOON, 1424).map((v, i) => v + [x, y, -x * 0.6][i]), r, { q: [1, 1, 1], n: 12 });
  for (let i = 0; i < 170; i++) {
    const a = rnd() * 6.283,
      y = 0.08 + rnd() * 0.85,
      w = Math.sqrt(1 - y * y);
    N.ball(i % 4 ? '#fff0c8' : '#c8dcff', Math.cos(a) * w * 1500, y * 1500, Math.sin(a) * w * 1500, 2.2 + rnd() * 3.4, {
      n: 7,
    });
  }
  const shining = clay({ size: 0.01, glow: 0.95, day: 0.9, gloss: 0 });
  shining.fog = false;
  const stars = new T.Mesh(N.done(0), shining);
  g.add(dome, clouds, stars);
  g.traverse((o) => {
    o.frustumCulled = false;
    o.userData.air = o.userData.thin = true;
  });
  return { g, dome, clouds, stars };
}
function raise() {
  if (!set) set = build();
  scene.add(set.g);
  const c = sun.shadow.camera;
  before = {
    l: c.left,
    r: c.right,
    t: c.top,
    b: c.bottom,
    n: c.near,
    f: c.far,
    bias: sun.shadow.normalBias,
    up: hemi.color.clone(),
    low: hemi.groundColor.clone(),
  };
  Object.assign(c, { left: -wide, right: wide, top: wide, bottom: -wide, near: 20, far: 620 });
  c.updateProjectionMatrix();
  sun.shadow.normalBias = 0.16;
}
function lower() {
  scene.remove(set.g);
  const c = sun.shadow.camera;
  Object.assign(c, { left: before.l, right: before.r, top: before.t, bottom: before.b, near: before.n, far: before.f });
  c.updateProjectionMatrix();
  sun.shadow.normalBias = before.bias;
  hemi.color.copy(before.up);
  hemi.groundColor.copy(before.low);
  gl.shadowMap.needsUpdate = true;
}
const V = new T.Vector3(),
  M = new T.Matrix4(),
  I = new T.Matrix4(),
  O = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
// once a picture. eye: the camera, n: how much of a night it is, from 0 to 1. bare: a real place stands here and brings a sky of its own
function shine(eye, n, bare) {
  dark.value = n;
  const [a, b] = HOURS,
    u = set.dome.material.uniforms;
  set.g.position.set(eye.position.x, 0, eye.position.z);
  set.dome.position.y = eye.position.y;
  set.dome.scale.setScalar(eye.far * 0.5);
  set.clouds.rotation.y = performance.now() * 2e-6;
  set.clouds.material.color.setScalar(1 - 0.35 * n);
  set.stars.visible = n > 0.3 && !bare;
  set.clouds.visible = !bare;
  ['high', 'mid', 'low'].forEach((k, i) => u[k].value.lerpColors(a.sky[i], b.sky[i], n));
  sun.color.lerpColors(a.s, b.s, n);
  sun.intensity = a.a + (b.a - a.a) * n;
  hemi.color.lerpColors(a.up, b.up, n);
  hemi.groundColor.lerpColors(a.low, b.low, n);
  hemi.intensity = a.b + (b.b - a.b) * n;
  scene.fog.color.lerpColors(a.haze, b.haze, n);
  scene.fog.near = 110 - 50 * n;
  scene.fog.far = 1500 - 500 * n;
  // the light goes along with the eye in whole steps of its own picture, else the edges of the shadows swim
  const step = (2 * wide) / sun.shadow.mapSize.x;
  eye.getWorldDirection(V);
  V.y = 0;
  V.normalize()
    .multiplyScalar(wide * 0.6)
    .add(eye.position);
  V.y = 0;
  M.lookAt(SUN, O, UP);
  V.applyMatrix4(I.copy(M).invert());
  V.x = Math.round(V.x / step) * step;
  V.y = Math.round(V.y / step) * step;
  V.applyMatrix4(M);
  sun.target.position.copy(V);
  sun.position.copy(V).addScaledVector(SUN, 320);
}

export { lower, raise, shine };
