// The sky that the owner of an inner world has named in numbers (rules.feel.sky, server/sky.js): colours above and at the edge, haze, where the sun
// stands and how strong it is. It is laid over the light of whatever style the place has, anew for every picture, so nothing has to be put back but the dome.
import { gl, hemi, scene, sun } from './scene.js';
import { here } from './state.js';
import { THREE as T } from './three.js';

const PAINT = `varying vec3 d; uniform vec3 top, low, lamp, s; uniform float stars, lift;
  float grain(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
  void main() {
    vec3 v = normalize(d); float y = max(v.y, 0.0), m = max(dot(v, s), 0.0);
    vec3 c = mix(low, top, pow(y, 0.6));
    c += lamp * (pow(m, 14.0) * 0.28 + smoothstep(0.9988, 0.9994, m) * 3.0);
    c += stars * step(0.9985, grain(floor(v * 190.0))) * smoothstep(0.02, 0.2, v.y) * 0.8;
    c = mix(c, low, lift > 1.0 ? 0.45 : 0.0) * lift; // what lies in the shade gets light from the whole bright edge
    gl_FragColor = vec4(c, 1.0);
    #include <encodings_fragment>
  }`;
const lin = (c) => new T.Color(c).convertSRGBToLinear(),
  V = new T.Vector3(),
  M = new T.Matrix4(),
  I = new T.Matrix4(),
  UP = new T.Vector3(0, 1, 0),
  O = new T.Vector3();
const LIFT = 2.6;
let dome = null,
  shown = '', // the sky that is painted on the dome now
  env = null,
  lit = '';

// where the sun stands: from is the side of the world (0 north, that is -z, 90 east), high its angle above the land
function toward(s, usual) {
  const flat = Math.atan2(usual.x, -usual.z),
    from = s.from === undefined ? flat : (s.from * Math.PI) / 180,
    high = s.high === undefined ? Math.asin(usual.y) : (s.high * Math.PI) / 180;
  return new T.Vector3(Math.sin(from) * Math.cos(high), Math.sin(high), -Math.cos(from) * Math.cos(high));
}
function paint(s, dir) {
  if (!dome) {
    dome = new T.Mesh(
      new T.SphereGeometry(1, 32, 20),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        uniforms: Object.fromEntries(['top', 'low', 'lamp', 's', 'stars', 'lift'].map((k) => [k, { value: null }])),
        vertexShader:
          'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: PAINT,
      }),
    );
    dome.renderOrder = -998; // over the sky of a style, below all that stands
    dome.frustumCulled = false;
    dome.userData.air = dome.userData.thin = true;
  }
  const u = dome.material.uniforms;
  u.top.value = lin(s.top || s.low || '#6fa8d8');
  u.low.value = lin(s.low || s.haze || s.top || '#cfe0e8');
  u.lamp.value = lin(s.sun || '#fff1d6').multiplyScalar(s.bright === undefined ? 1 : s.bright);
  u.s.value = dir;
  u.stars.value = s.stars ? 1 : 0;
  u.lift.value = 1;
}
// the light that comes from the whole sky, for the style that lives from it (sky.js)
function around(key) {
  if (lit === key) return;
  lit = key;
  const p = new T.PMREMGenerator(gl),
    s = new T.Scene(),
    ball = new T.Mesh(dome.geometry, dome.material),
    old = env;
  ball.scale.setScalar(50);
  s.add(ball);
  // the eye gets used to a dark evening, a lens does not: what the sky gives to the things is more than one sees of it
  dome.material.uniforms.lift.value = LIFT;
  env = p.fromScene(s, 0, 1, 100);
  dome.material.uniforms.lift.value = 1;
  p.dispose();
  if (old) old.dispose();
}
// the shadows keep to whole steps of their own picture, else their edges swim while the eye goes on
function light(dir) {
  const far = sun.position.distanceTo(sun.target.position),
    step = (2 * sun.shadow.camera.right) / sun.shadow.mapSize.x;
  M.lookAt(dir, O, UP);
  V.copy(sun.target.position).applyMatrix4(I.copy(M).invert());
  V.x = Math.round(V.x / step) * step;
  V.y = Math.round(V.y / step) * step;
  sun.target.position.copy(V.applyMatrix4(M));
  sun.position.copy(V).addScaledVector(dir, far);
}
function clear() {
  if (!shown) return;
  scene.remove(dome);
  shown = lit = '';
  if (env) env.dispose();
  env = null;
}
// once a picture, after the light of the style. s: the sky of the place or nothing, style: '', 'real' or 'clay'. The answer: is it ours?
function over(eye, s, style) {
  if (!s) {
    clear();
    return false;
  }
  const dir = toward(s, V.copy(sun.position).sub(sun.target.position).normalize().clone()),
    key = JSON.stringify([s, style]);
  if (s.top || s.low || s.stars || s.high !== undefined || s.from !== undefined) {
    if (shown !== key) paint(s, dir);
    if (!dome.parent) scene.add(dome);
    dome.position.copy(eye.position);
    dome.scale.setScalar(eye.far * 0.5);
  }
  shown = shown === key || dome ? key : '';
  if (style === 'real' && dome && dome.parent) {
    around(key);
    scene.environment = env.texture;
  }
  if (s.high !== undefined || s.from !== undefined) light(dir);
  if (s.sun) sun.color.copy(lin(s.sun));
  if (s.bright !== undefined) sun.intensity *= s.bright;
  if (s.top && style !== 'real') hemi.color.lerp(lin(s.top), 0.6);
  const haze = s.haze || s.low || s.top;
  if (haze) {
    scene.fog.color.copy(lin(haze));
    if (!style) gl.setClearColor(scene.fog.color);
  }
  if (s.fog) {
    const from = here.F.on ? 0 : here.dist; // whoever looks from above stands outside of the fog
    scene.fog.near = from + s.fog * 0.12;
    scene.fog.far = from + s.fog;
  }
  return true;
}

export { over, toward };
