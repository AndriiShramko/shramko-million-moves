// The picture of a style of its own, as a small camera takes it: more light than a screen can show, shade in corners, bright things that bloom, the tone of a
// film, and from inside a drone its wide lens. Everything runs on the graphics card of whoever looks; a slow one leaves out the dear parts (looks.js).
import { step } from './fumes.js';
import { over } from './heaven.js';
import { looks } from './looks.js';
import { gl, scene } from './scene.js';
import * as Scan from './scan.js';
import { seat } from './seat.js';
import * as Clay from './clay-sky.js';
import { evening } from './skins.js';
import * as Real from './sky.js';
import { here, landOf, target } from './state.js';
import { change, modelled, styled, styleOf } from './style.js';
import { THREE as T } from './three.js';
import { tend } from './town.js';

const FAR = 3800,
  VERTEX = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  sheet = new T.Mesh(new T.PlaneGeometry(2, 2)),
  stage = new T.Scene();
sheet.frustumCulled = false;
stage.add(sheet);
const pass = (fragmentShader, names, more) =>
  new T.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: Object.fromEntries(names.split(' ').map((n) => [n, { value: null }])),
    ...more,
  });
// how much of the sky a point sees: from the depth around it
const SHADE = pass(
  `varying vec2 u; uniform sampler2D depth; uniform mat4 back; uniform vec2 dot1; uniform float zoom;
  vec3 at(vec2 p) { vec4 v = back * vec4(vec3(p, texture2D(depth, p).x) * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  void main() {
    vec3 p = at(u);
    if (-p.z > 400.0) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalize(cross(dFdx(p), dFdy(p)));
    float r = 1.7, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283, o = 0.0;
    vec2 wide = clamp(vec2(zoom * dot1.x / dot1.y, zoom) * r / -p.z, dot1 * 3.0, vec2(0.18));
    for (int i = 0; i < 14; i++) {
      float f = (float(i) + 0.5) / 14.0; a += 2.39996;
      vec3 v = at(u + vec2(cos(a), sin(a)) * f * wide) - p;
      float l = length(v);
      o += max(0.0, dot(v, n) / (l + 0.001) - 0.12) * smoothstep(r * 1.6, 0.0, l);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - o / 14.0 * 2.6, 0.0, 1.0)), 1.0);
  }`,
  'depth back dot1 zoom',
  { extensions: { derivatives: true } },
);
const BRIGHT = pass(
    `varying vec2 u; uniform sampler2D pic; uniform vec2 dot1;
    void main() {
      vec3 c = vec3(0.0);
      for (int i = 0; i < 4; i++) c += min(texture2D(pic, u + dot1 * vec2(i < 2 ? -1.0 : 1.0, mod(float(i), 2.0) * 2.0 - 1.0)).rgb, vec3(12.0));
      c *= 0.25; float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(1.0, 2.2, l), 1.0);
    }`,
    'pic dot1',
  ),
  BLUR = pass(
    `varying vec2 u; uniform sampler2D pic; uniform vec2 dot1;
    void main() {
      vec3 c = texture2D(pic, u).rgb * 0.227;
      c += (texture2D(pic, u + dot1 * 1.385).rgb + texture2D(pic, u - dot1 * 1.385).rgb) * 0.316;
      c += (texture2D(pic, u + dot1 * 3.231).rgb + texture2D(pic, u - dot1 * 3.231).rgb) * 0.0703;
      gl_FragColor = vec4(c, 1.0);
    }`,
    'pic dot1',
  ),
  FILM = pass(
    `varying vec2 u; uniform sampler2D pic, shade, glow, glow2; uniform vec2 dot1; uniform float shaded, glows, puppets, lens, sight, time, tall, lost;
    vec3 film(vec3 c) {
      c = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c * 1.75;
      c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081);
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
    }
    float stroke(float d, float w) { return 1.0 - smoothstep(w, w + 1.0, abs(d)); }
    void main() {
      vec2 q = u - 0.5; float w = dot(q, q);
      vec2 p = 0.5 + q * (1.0 - lens * 0.16 * (0.5 - w));
      vec2 e = q * lens * w * 0.009;
      vec3 c = vec3(texture2D(pic, p + e).r, texture2D(pic, p).g, texture2D(pic, p - e).b);
      if (shaded > 0.5) {
        float s = 0.0;
        for (int i = 0; i < 9; i++) s += texture2D(shade, p + dot1 * 2.0 * vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0)).r;
        c *= mix(1.0, s / 9.0, smoothstep(3.0, 0.8, max(c.r, c.g)));
      }
      if (glows > 0.5) c += texture2D(glow, p).rgb * 0.45 + texture2D(glow2, p).rgb * 0.4;
      c = puppets > 0.5 ? 1.0 - exp(-c * 1.5) : film(c);
      c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, puppets > 0.5 ? 1.22 : 1.08);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c *= 1.0 - w * mix(0.35, puppets > 0.5 ? 0.5 : 0.95, lens);
      c += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * mix(0.012, puppets > 0.5 ? 0.012 : 0.035, lens);
      if (sight > 0.5) {
        vec2 d = q * vec2(dot1.y / dot1.x, 1.0) * tall;
        float l = length(d), k = max(stroke(l - 15.0, 0.6), max(stroke(d.x, 0.6) * step(20.0, abs(d.y)) * step(abs(d.y), 30.0), stroke(d.y, 0.6) * step(20.0, abs(d.x)) * step(abs(d.x), 30.0)));
        c = mix(c, vec3(0.75, 1.0, 0.75), max(k, 1.0 - smoothstep(1.0, 2.0, l)) * 0.85);
      }
      // the last pictures of a camera that is no more
      float z = fract(sin(dot(floor(gl_FragCoord.xy / 3.0) + floor(time * 0.06), vec2(12.9898, 78.233))) * 43758.5453);
      c = mix(c, vec3(z * (0.35 + 0.3 * step(0.7, fract(u.y * 9.0 + time * 0.004)))), lost);
      gl_FragColor = vec4(c, 1.0);
    }`,
    'pic shade glow glow2 dot1 shaded glows puppets lens sight time tall lost',
  );
const NOTHING = new T.MeshBasicMaterial({ colorWrite: false });

let sky = null, // the one that is up
  skied = false; // the owner of the place has a sky of their own over it
const SEES = [1, 0.85, 0.6, 0.42]; // how far small things are drawn, for each step of looks.js
let R = null; // the sheets the picture goes through, as large as the canvas
const size = new T.Vector2();
function sheets() {
  gl.getDrawingBufferSize(size);
  const { x: w, y: h } = size,
    many = looks < 3 && !Scan.up() ? 4 : 0, // splats are soft by themselves, and four times as many dots are dear for them
    key = [w, h, many].join();
  if (R && R.key === key) return;
  if (R) for (const t of R.all) t.dispose();
  const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter },
    make = (k, more) =>
      new T.WebGLRenderTarget(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)), {
        ...o,
        depthBuffer: false,
        ...more,
      }),
    pic = many ? new T.WebGLMultisampleRenderTarget(w, h, o) : new T.WebGLRenderTarget(w, h, o),
    deep = make(2, { type: T.UnsignedByteType, depthBuffer: true });
  deep.depthTexture = new T.DepthTexture(deep.width, deep.height, T.UnsignedIntType);
  R = {
    key,
    pic,
    deep,
    shade: make(2, { type: T.UnsignedByteType }),
    a: make(4),
    b: make(4),
    c: make(16),
    d: make(16),
  };
  R.all = [R.pic, R.deep, R.shade, R.a, R.b, R.c, R.d];
}
function draw(m, to, set) {
  for (const k in set) m.uniforms[k].value = set[k];
  sheet.material = m;
  gl.setRenderTarget(to);
  gl.render(stage, flat);
}
const dot = (t, x = 1, y = 1) => new T.Vector2(x / t.width, y / t.height);
// a second look at the world that only measures how far everything is, half as large
function corners(eye) {
  const thin = [],
    dyed = [];
  scene.traverseVisible((o) => {
    if (o.userData.thin || o.isSprite || (o.material && o.material.transparent)) thin.push(o);
    else if (o.isInstancedMesh && o.instanceColor) dyed.push([o, o.instanceColor]);
  });
  for (const o of thin) o.visible = false;
  for (const [o] of dyed) o.instanceColor = null; // one material for all: it can not have colours of some of them
  const auto = gl.shadowMap.autoUpdate,
    due = gl.shadowMap.needsUpdate;
  gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false;
  scene.overrideMaterial = NOTHING;
  gl.setRenderTarget(R.deep);
  gl.render(scene, eye);
  scene.overrideMaterial = null;
  gl.shadowMap.autoUpdate = auto;
  gl.shadowMap.needsUpdate = due;
  for (const o of thin) o.visible = true;
  for (const [o, c] of dyed) o.instanceColor = c;
  draw(SHADE, R.shade, {
    depth: R.deep.depthTexture,
    back: eye.projectionMatrixInverse,
    dot1: dot(R.shade),
    zoom: eye.projectionMatrix.elements[5] * 0.5,
  });
}
function bloom() {
  draw(BRIGHT, R.a, { pic: R.pic.texture, dot1: dot(R.pic) });
  for (const [a, b] of [
    [R.a, R.b],
    [R.c, R.d],
  ]) {
    if (a === R.c) draw(BLUR, R.c, { pic: R.a.texture, dot1: dot(R.a) });
    for (let i = 0; i < 2; i++) {
      draw(BLUR, b, { pic: a.texture, dot1: dot(a, 1, 0) });
      draw(BLUR, a, { pic: b.texture, dot1: dot(b, 0, 1) });
    }
  }
}

// once for every picture. False: this place has the usual style, and the page draws it as ever
function picture(eye, dt, night, under) {
  tend(eye, night, SEES[looks]);
  Scan.tend(eye);
  const w = landOf(target.x, target.z),
    want = here.place && !under && gl.capabilities.isWebGL2 ? styleOf(w) : '';
  if (change(want, scene)) {
    if (sky) sky.lower();
    sky = want ? { real: Real, clay: Clay }[want] : null;
    if (sky) sky.raise();
  }
  const own = here.place && !under && w && w.feel.sky;
  if (!styled()) {
    if (!here.RC.on) over(eye, own, '');
    return false;
  }
  const far = eye.far,
    near = eye.near,
    inside = here.F.on && !seat.behind;
  eye.far = FAR;
  eye.near = here.F.on ? 0.08 : 1;
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  sky.shine(eye, night, Scan.up());
  if (over(eye, own, want)) skied = true;
  else if (skied) {
    skied = false;
    if (sky.fresh) sky.fresh(night);
  }
  if (!modelled()) evening(night);
  step(dt, eye);
  sheets();
  gl.setRenderTarget(R.pic);
  gl.render(scene, eye);
  if (looks < 2) corners(eye);
  if (looks < 3) bloom();
  draw(FILM, null, {
    pic: R.pic.texture,
    shade: R.shade.texture,
    glow: R.a.texture,
    glow2: R.c.texture,
    dot1: dot(R.shade),
    shaded: looks < 2 ? 1 : 0,
    glows: looks < 3 ? 1 : 0,
    puppets: modelled() ? 1 : 0,
    lens: inside ? 1 : 0,
    sight: inside && seat.ride && (seat.ride.show || []).includes('shots') ? 1 : 0,
    time: performance.now() % 1000,
    tall: innerHeight,
    lost:
      inside && seat.lost
        ? Math.max(0, Math.min(1, (performance.now() - seat.lost - 120) / 90)) *
          (performance.now() - seat.lost < 1500 ? 1 : 0)
        : 0,
  });
  eye.far = far;
  eye.near = near;
  eye.updateProjectionMatrix();
  return true;
}

export { picture };
