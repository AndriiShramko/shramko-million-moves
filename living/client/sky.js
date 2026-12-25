// The sky of the real style: air, clouds and sun are computed once by the graphics card, and light everything below them.
import { gl, hemi, scene, sun } from './scene.js';
import { THREE as T } from './three.js';

const SUN = new T.Vector3(-0.62, 0.47, 0.55).normalize(),
  HAZE = [new T.Color(0.6, 0.64, 0.68), new T.Color(0.012, 0.018, 0.034)],
  WIDE = 105, // metres around the eye in which things throw shadows
  VERTEX =
    'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const AIR = `varying vec3 d; uniform vec3 s; uniform float night;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
  float fb(vec2 p) { float a = .5, r = 0.; for (int i = 0; i < 6; i++) { r += a * n(p); p = p * 2.03 + 17.; a *= .5; } return r; }
  void main() {
    vec3 v = normalize(d); float y = max(v.y, 0.), m = max(dot(v, s), 0.);
    vec3 c = mix(vec3(.62, .66, .69), vec3(.10, .23, .47), pow(y, .52));
    c = mix(c, vec3(.98, .74, .48), pow(1. - y, 7.) * (.22 + .6 * pow(m, 3.)));
    c += vec3(1., .72, .42) * pow(m, 24.) * .35;
    if (v.y > .015) {
      vec2 p = v.xz / (v.y + .14) * 1.35;
      float q = fb(p), q2 = fb(p + s.xz * .16), k = smoothstep(.47, .78, q) * smoothstep(.015, .16, v.y);
      vec3 w = mix(vec3(.5, .53, .59), vec3(1.12, 1.02, .9), clamp(.55 + (q - q2) * 3.4, 0., 1.));
      c = mix(c, w + vec3(1., .7, .4) * pow(m, 9.) * .55, k * .88);
    }
    if (v.y < 0.) c = mix(c, vec3(.37, .35, .33), smoothstep(0., -.06, v.y));
    gl_FragColor = vec4(mix(c, c * vec3(.055, .075, .13), night), 1.);
    #include <encodings_fragment>
  }`;
const SHOWN = `varying vec3 d; uniform samplerCube air; uniform vec3 s; uniform float night;
  void main() {
    vec3 v = normalize(d), c = textureCube(air, v).rgb;
    float m = dot(v, s);
    c += vec3(1., .9, .7) * smoothstep(.9994, .9998, m) * mix(24., 0.9, night);
    vec3 g = floor(v * 190.); // stars
    c += night * step(.9985, fract(sin(dot(g, vec3(12.98, 78.23, 37.71))) * 43758.54)) * step(.02, v.y) * .5;
    gl_FragColor = vec4(c, 1.);
  }`;
let dome = null,
  made = -1,
  env = null,
  cube = null,
  before = null;
const ball = (r, fragment, uniforms) => {
  const m = new T.Mesh(
    new T.SphereGeometry(r, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: fragment,
    }),
  );
  m.frustumCulled = false;
  m.userData.air = true;
  return m;
};
// the air of an hour: a picture of it all around, and the light that it gives
function air(night) {
  if (made === night) return;
  made = night;
  const s = new T.Scene(),
    old = [cube, env];
  s.add(ball(50, AIR, { s: { value: SUN }, night: { value: night } }));
  cube = new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType, generateMipmaps: false });
  new T.CubeCamera(1, 100, cube).update(gl, s);
  const p = new T.PMREMGenerator(gl);
  env = p.fromScene(s, 0, 1, 100);
  p.dispose();
  for (const t of old) if (t) t.dispose();
  scene.environment = env.texture;
  dome.material.uniforms.air.value = cube.texture;
  dome.material.uniforms.night.value = night;
}
function raise() {
  if (!dome) {
    dome = ball(1, SHOWN, { s: { value: SUN }, night: { value: 0 }, air: { value: null } });
    dome.renderOrder = -999;
    dome.material.depthTest = false;
  }
  scene.add(dome);
  const c = sun.shadow.camera;
  before = { l: c.left, r: c.right, t: c.top, b: c.bottom, n: c.near, f: c.far, bias: sun.shadow.normalBias };
  Object.assign(c, { left: -WIDE, right: WIDE, top: WIDE, bottom: -WIDE, near: 20, far: 620 });
  c.updateProjectionMatrix();
  sun.shadow.normalBias = 0.1;
}
function lower() {
  scene.remove(dome);
  scene.environment = null;
  const c = sun.shadow.camera;
  Object.assign(c, { left: before.l, right: before.r, top: before.t, bottom: before.b, near: before.n, far: before.f });
  c.updateProjectionMatrix();
  sun.shadow.normalBias = before.bias;
}
const V = new T.Vector3(),
  M = new T.Matrix4(),
  STEP = (2 * WIDE) / 1024;
// once a picture. eye: the camera, n: how much of a night it is, from 0 to 1
function shine(eye, n) {
  const night = n > 0.5 ? 1 : 0;
  air(night);
  dome.position.copy(eye.position);
  dome.scale.setScalar(eye.far * 0.5);
  sun.color.setRGB(...(night ? [0.5, 0.65, 1] : [1, 0.72, 0.46]));
  sun.intensity = night ? 0.4 : 1.35;
  hemi.intensity = 0;
  scene.fog.color.copy(HAZE[night]);
  scene.fog.near = 60;
  scene.fog.far = 3200;
  // the light goes along with the eye in whole steps of its own picture, else the edges of the shadows swim
  eye.getWorldDirection(V);
  V.y = 0;
  V.normalize()
    .multiplyScalar(WIDE * 0.55)
    .add(eye.position);
  V.y = 0;
  M.lookAt(SUN, new T.Vector3(), new T.Vector3(0, 1, 0));
  const I = M.clone().invert();
  V.applyMatrix4(I);
  V.x = Math.round(V.x / STEP) * STEP;
  V.y = Math.round(V.y / STEP) * STEP;
  V.applyMatrix4(M);
  sun.target.position.copy(V);
  sun.position.copy(V).addScaledVector(SUN, 320);
}

// another sky was over this one, and its light went with it
const fresh = () => {
  if (env) scene.environment = env.texture;
};

export { fresh, lower, raise, shine };
