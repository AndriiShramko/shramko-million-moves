// Draws the splats of a real place with three.js, in the same picture as everything else. The solid things of the game are drawn first and leave their depth;
// then come the splats, from far to near, each a small sheet that lets light through: they ask for the depth, so a wall of the game hides them, and they
// lie over a thing that stands behind them. They leave no depth themselves.
//
// All numbers of the splats lie in one big sheet of numbers on the graphics card (eight for each, sog.js), and a second sheet says which one is drawn when
// (scan-pages.js). three.js can only send a whole sheet, so parts of it are sent here by hand.
import { PAGE } from './scan-pages.js';
import { WORDS } from './sog.js';
import { THREE as T } from './three.js';

const WIDE = 2048, // numbers of a row; a splat is two dots of four numbers
  ROW = WIDE / 2,
  HERD = 128; // so many splats are one thing for the card: single ones are slow on many
const VERTEX = `
  precision highp usampler2D;
  uniform usampler2D splats, order;
  uniform vec2 focal, dots;
  uniform int many, film;
  uniform float widest;
  out vec2 at;
  flat out vec4 tint;
  mat3 turned(uint q) {
    vec3 a = (vec3(q & 255u, (q >> 8) & 255u, (q >> 16) & 255u) / 255.0 - 0.5) * 1.41421356;
    float d = sqrt(max(0.0, 1.0 - dot(a, a)));
    uint k = (q >> 24) & 3u;
    vec4 r = k == 0u ? vec4(a, d) : k == 1u ? vec4(d, a.y, a.z, a.x) : k == 2u ? vec4(a.y, d, a.z, a.x) : vec4(a.y, a.z, d, a.x);
    vec3 p = r.xyz * 2.0;
    vec3 xx = r.x * p, yy = r.y * p, ww = r.w * p; float zz = r.z * p.z;
    return mat3(1.0 - yy.y - zz, xx.y + ww.z, xx.z - ww.y, xx.y - ww.z, 1.0 - xx.x - zz, yy.z + ww.x, xx.z + ww.y, yy.z - ww.x, 1.0 - xx.x - yy.y);
  }
  // A scan holds colours as a screen shows them. In the usual style that is what goes to the screen. The other styles go through the film of a camera
  // (lens.js), so here is the light that this film turns into just this colour
  vec3 light(vec3 c) {
    if (film == 0) return c;
    c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)) * 0.85;
    if (film == 2) return -log(1.0 - c) / 1.5;
    const mat3 one = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 two = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    vec3 y = clamp(inverse(two) * c, 0.0, 0.9);
    vec3 a = y * 0.983729 - 1.0, b = y * 0.432951 - 0.0245786, k = y * 0.238081 + 0.000090537;
    return max(vec3(0.0), inverse(one) * ((-b - sqrt(b * b - 4.0 * a * k)) / (2.0 * a)) / 1.75);
  }
  void main() {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    int i = gl_InstanceID * ${HERD} + int(position.z);
    if (i >= many) return;
    uint s = texelFetch(order, ivec2(i & ${WIDE - 1}, i >> 11), 0).r;
    ivec2 c = ivec2(int(s & ${ROW - 1}u) * 2, int(s >> 10));
    uvec4 A = texelFetch(splats, c, 0), B = texelFetch(splats, c + ivec2(1, 0), 0);
    vec4 tone = vec4(A.w & 255u, (A.w >> 8) & 255u, (A.w >> 16) & 255u, A.w >> 24) / 255.0;
    vec3 mid = (modelViewMatrix * vec4(uintBitsToFloat(A.xyz), 1.0)).xyz;
    float deep = -mid.z;
    if (deep < 0.05 || tone.a < 0.004) return;
    vec4 clip = projectionMatrix * vec4(mid, 1.0);
    vec3 size = vec3(unpackHalf2x16(B.x), unpackHalf2x16(B.y).x);
    mat3 V = mat3(modelViewMatrix) * turned(B.z);
    // how wide it is on the screen: each of its three sides as an arrow there, and from them the ellipse
    vec2 p = mid.xy / deep, f = focal / deep;
    vec2 a = f * (V[0].xy + p * V[0].z) * size.x, b = f * (V[1].xy + p * V[1].z) * size.y, e = f * (V[2].xy + p * V[2].z) * size.z;
    float xx = a.x * a.x + b.x * b.x + e.x * e.x + 0.3, yy = a.y * a.y + b.y * b.y + e.y * e.y + 0.3, xy = a.x * a.y + b.x * b.y + e.x * e.y;
    float half1 = (xx + yy) * 0.5, r = length(vec2((xx - yy) * 0.5, xy)), big = half1 + r, small = max(half1 - r, 0.1);
    float reach = min(sqrt(2.0 * big), widest);
    if (any(greaterThan(abs(clip.xy), clip.w * (1.0 + 4.0 * reach / dots)))) return;
    vec2 way = abs(xy) < 0.0001 ? (xx >= yy ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) : normalize(vec2(xy, big - xx));
    vec2 one = reach * way, two = min(sqrt(2.0 * small), widest) * vec2(way.y, -way.x);
    at = position.xy;
    tint = vec4(light(tone.rgb), tone.a);
    gl_Position = clip;
    gl_Position.xy += (at.x * one + at.y * two) * 2.0 / dots * clip.w;
    // the sky of a scan lies farther away than the page looks
    gl_Position.z = min(clip.z, clip.w * 0.99999);
  }`,
  FRAGMENT = `
  in vec2 at;
  flat in vec4 tint;
  out vec4 dot1;
  void main() {
    float d = dot(at, at);
    if (d > 4.0) discard;
    dot1 = vec4(tint.rgb, tint.a * (exp(-d) - 0.0183));
  }`;

const sheet = (w, h, format, inner) => {
  const t = new T.DataTexture(null, w, h, format, T.UnsignedIntType);
  t.internalFormat = inner;
  t.magFilter = t.minFilter = T.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};
// 128 sheets with four corners each; the third number of a corner is the number of its sheet
function herd() {
  const at = new Float32Array(HERD * 12),
    ix = new Uint16Array(HERD * 6);
  for (let i = 0; i < HERD; i++) {
    [-2, -2, i, 2, -2, i, -2, 2, i, 2, 2, i].forEach((v, k) => (at[i * 12 + k] = v));
    [0, 1, 2, 2, 1, 3].forEach((v, k) => (ix[i * 6 + k] = i * 4 + v));
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(at, 3));
  g.setIndex(new T.BufferAttribute(ix, 1));
  g.instanceCount = 0;
  g._maxInstanceCount = Infinity; // three.js works it out from numbers for each thing, and there are none
  return g;
}

class Splats {
  // gl: the renderer of three.js, room: how many splats fit
  constructor(gl, room) {
    this.gl = gl;
    this.room = Math.ceil(room / ROW) * ROW;
    this.data = sheet(WIDE, this.room / ROW, T.RGBAIntegerFormat, 'RGBA32UI');
    this.order = sheet(WIDE, Math.ceil(this.room / WIDE), T.RedIntegerFormat, 'R32UI');
    this.value = {
      splats: { value: this.data },
      order: { value: this.order },
      focal: { value: new T.Vector2() },
      dots: { value: new T.Vector2() },
      many: { value: 0 },
      film: { value: 0 },
      widest: { value: 1024 },
    };
    const paint = new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: this.value,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      m = (this.mesh = new T.Mesh(herd(), paint));
    m.frustumCulled = false;
    m.renderOrder = -1; // before the water and the smoke of the game
    // in a scan y goes down: half a turn makes it stand
    m.rotation.z = Math.PI;
    m.onBeforeRender = (r, scene, eye) => {
      r.getDrawingBufferSize(this.value.dots.value);
      const { x, y } = this.value.dots.value,
        e = eye.projectionMatrix.elements;
      this.value.focal.value.set((e[0] * x) / 2, (e[5] * y) / 2);
      paint.uniformsNeedUpdate = true;
    };
    this.root = new T.Group();
    this.root.userData.air = true; // looks.js and style.js leave it alone
    this.root.add(m);
  }
  // a part of a sheet, from the numbers in data
  send(to, x, y, w, h, format, data) {
    const { gl } = this,
      c = gl.getContext();
    if (!gl.properties.get(to).__webglTexture) gl.initTexture(to);
    gl.state.activeTexture(c.TEXTURE0);
    gl.state.bindTexture(c.TEXTURE_2D, gl.properties.get(to).__webglTexture);
    c.pixelStorei(c.UNPACK_FLIP_Y_WEBGL, false);
    c.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    c.pixelStorei(c.UNPACK_ALIGNMENT, 4);
    c.texSubImage2D(c.TEXTURE_2D, 0, x, y, w, h, format, c.UNSIGNED_INT, data);
    gl.state.unbindTexture();
  }
  // pages: their numbers, data: PAGE splats for each
  put(pages, data) {
    const c = this.gl.getContext(),
      each = PAGE * WORDS,
      line = ROW / PAGE;
    for (let i = 0, n; i < pages.length; i += n) {
      const p = pages[i];
      // pages that lie side by side in one row go together
      for (n = 1; i + n < pages.length && pages[i + n] === p + n && (p + n) % line;) n++;
      this.send(
        this.data,
        (p % line) * PAGE * 2,
        Math.floor(p / line),
        n * PAGE * 2,
        1,
        c.RGBA_INTEGER,
        data.subarray(i * each, (i + n) * each),
      );
    }
  }
  // the first n numbers of `list` say what is drawn, from far to near. The list is as long as the sheet
  sorted(list, n) {
    const c = this.gl.getContext();
    if (n)
      this.send(
        this.order,
        0,
        0,
        WIDE,
        Math.ceil(n / WIDE),
        c.RED_INTEGER,
        list.subarray(0, Math.ceil(n / WIDE) * WIDE),
      );
    this.value.many.value = n;
    this.mesh.geometry.instanceCount = Math.ceil(n / HERD);
    this.mesh.visible = n > 0;
  }
  list() {
    return new Uint32Array(Math.ceil(this.room / WIDE) * WIDE);
  }
  drop() {
    this.data.dispose();
    this.order.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}

export { Splats };
