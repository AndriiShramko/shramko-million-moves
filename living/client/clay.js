// The clay style of an inner world (rules.feel.style 'clay'): everything looks modelled by hand and set up on a table, as for a puppet film. This file is its
// stuff: one small relief of finger marks, and materials that lay it over whatever is drawn. Nothing is loaded, and one light is enough, so that a weak
// graphics card can do it too.
import { THREE as T } from './three.js';

const S = 256,
  night = { value: 0 }, // from 0 to 1, the same for all
  LIT = 64;
let q = 9;
const rnd = () => {
    q = (q * 16807) % 2147483647;
    return q / 2147483647;
  },
  again = (n) => (q = n),
  lin = (c) => new T.Color(c).convertSRGBToLinear(),
  wrap = (a) => ((a % S) + S) % S;
function noise(cells) {
  const g = Array.from({ length: cells * cells }, rnd),
    h = new Float32Array(S * S),
    soft = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const X = (x * cells) / S,
        Y = (y * cells) / S,
        i = Math.floor(X),
        j = Math.floor(Y),
        u = soft(X - i),
        v = soft(Y - j),
        a = (m, n) => g[(n % cells) * cells + (m % cells)];
      h[y * S + x] =
        (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v;
    }
  return h;
}
// marks of a thumb: a shallow hollow, in some of them the lines of the skin
function thumbs(h, n, small, large, f) {
  for (let i = 0; i < n; i++) {
    const cx = rnd() * S,
      cy = rnd() * S,
      r = small + rnd() * (large - small),
      a = rnd() * 6.283;
    for (let y = -r | 0; y <= r; y++)
      for (let x = -r | 0; x <= r; x++) {
        const u = (x * Math.cos(a) + y * Math.sin(a)) / r,
          v = (y * Math.cos(a) - x * Math.sin(a)) / r,
          d = u * u * 1.7 + v * v;
        if (d < 1) h[wrap((cy + y) | 0) * S + wrap((cx + x) | 0)] += f(u, v, 1 - d);
      }
  }
}
let print = null,
  table = null;
// the relief, as the way each of its points looks
function relief() {
  if (print) return print;
  const keep = q;
  q = 9;
  const a = noise(4),
    b = noise(13),
    h = a.map((v, i) => v * 9 + b[i] * 1.6),
    d = new Uint8Array(S * S * 4);
  thumbs(h, 16, 20, 45, (u, v, k) => -k * k * 2.6);
  thumbs(h, 8, 15, 22, (u, v, k) => Math.sin(Math.hypot(u * 1.25, v * 0.8 + 0.25) * 34) * 0.3 * k);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const m = h[y * S + wrap(x + 1)] - h[y * S + wrap(x - 1)],
        n = h[wrap(y + 1) * S + x] - h[wrap(y - 1) * S + x],
        l = Math.hypot(m, n, 2),
        i = (y * S + x) * 4;
      d[i] = 128 - (m / l) * 127;
      d[i + 1] = 128 - (n / l) * 127;
      d[i + 2] = Math.min(255, h[y * S + x] * 14);
      d[i + 3] = 255;
    }
  print = new T.DataTexture(d, S, S);
  print.wrapS = print.wrapT = T.RepeatWrapping;
  print.minFilter = T.LinearMipmapLinearFilter;
  print.magFilter = T.LinearFilter;
  print.generateMipmaps = true;
  print.anisotropy = 4;
  print.needsUpdate = true;
  q = keep;
  return print;
}
// behind which window there is light: the painted windows far away and the modelled ones near by read the same table
const lamps = new Uint8Array(LIT * LIT);
{
  let s = 77;
  for (let i = 0; i < lamps.length; i++) lamps[i] = ((s = (s * 48271) % 2147483647) / 2147483647) * 255;
}
function lights() {
  if (table) return table;
  const d = new Uint8Array(LIT * LIT * 4);
  lamps.forEach((v, i) => d.set([v, v, v, 255], i * 4));
  table = new T.DataTexture(d, LIT, LIT);
  table.wrapS = table.wrapT = T.RepeatWrapping;
  table.needsUpdate = true;
  return table;
}
const lamp = (x, y) => lamps[(((y % LIT) + LIT) % LIT) * LIT + (((x % LIT) + LIT) % LIT)] / 255;

// No wall made by hand is straight: everything that stands leans a little, always the same at the same place (attribute `bends`)
const BEND = `attribute float bends;
  vec3 crooked(vec3 p) {
    float u = bends * clamp((p.y - 1.0) / 6.0, 0.0, 1.0);
    return p + u * 1.35 * vec3((sin(p.z * 0.13 + 1.0) * 0.35 + sin(p.y * 0.27 + p.z * 0.1) * 0.22) * min(1.6, 0.5 + p.y / 18.0),
      sin(p.z * 0.21 + p.x * 0.1) * 0.16, (sin(p.x * 0.12) * 0.35 + sin(p.y * 0.3 + p.x * 0.2) * 0.2) * min(1.6, 0.5 + p.y / 18.0));
  }`;
// the same for the picture of the shadows and of the depth
const lean = (s) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\n' + BEND)
    .replace(
      '#include <project_vertex>',
      `vec4 stood = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        stood = instanceMatrix * stood;
      #endif
      stood = modelMatrix * stood; stood.xyz = crooked(stood.xyz);
      vec4 mvPosition = viewMatrix * stood; gl_Position = projectionMatrix * mvPosition;`,
    )
    .replace('#include <worldpos_vertex>', 'vec4 worldPosition = stood;');
};
const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
deep.onBeforeCompile = lean;

// what is painted on a wall that is too far away for real windows. uv: windows and floors; panes.x: which kind, .y: where in the table of lights
const WALL = `
  float slab(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
  float cover(float d, float w) { return 1.0 - smoothstep(-w, w, d); }
  void windows(inout vec3 c, inout float shine) {
    vec2 cell = floor(vPane.xy), p = (fract(vPane.xy) - 0.5) * vec2(3.3, vPanes.z);
    vec2 fw = fwidth(vPane.xy) * vec2(3.3, vPanes.z); float w = clamp(max(fw.x, fw.y), 0.012, 0.6);
    float kind = vPanes.x, on = step(1.0 - mix(0.08, 0.62, night), texture2D(lamp, (cell + vec2(vPanes.y, vPanes.y * 7.0) + 0.5) / 64.0).r);
    if (kind > 3.5 && kind < 4.5) { // stones of the lowest floors
      vec2 s = vec2(vPane.x * 3.3 + step(1.0, mod(vPane.w, 2.0)) * 0.7, vPane.w); vec2 f = (fract(s / vec2(1.4, 1.0)) - 0.5) * vec2(1.4, 1.0);
      c *= mix(0.72, 0.97 + 0.1 * fract(sin(dot(floor(s / vec2(1.4, 1.0)), vec2(12.9, 78.2))) * 437.5), cover(slab(f, vec2(0.66, 0.46), 0.14), max(w, 0.03)));
    }
    if (kind > 5.5) { // tiles of a roof: each row lies over the one below
      vec2 s = vec2(vPane.x / 0.8 + 0.5 * mod(floor(vPane.y / 0.6), 2.0), vPane.y / 0.6), f = fract(s); float k = clamp(fwidth(vPane.y) * 1.8, 0.0, 1.0);
      c *= mix((0.86 + 0.24 * fract(sin(dot(floor(s), vec2(12.9, 78.2))) * 437.5)) * (1.0 - 0.42 * smoothstep(0.72, 1.0, f.y)) * (1.0 - 0.35 * smoothstep(0.4, 0.5, abs(f.x - 0.5))), 0.9, k); return;
    }
    if (kind < 0.5) return;
    vec2 half1 = kind > 4.5 ? vec2(1.3, vPanes.z * 0.4) : kind > 2.5 && kind < 3.5 ? vec2(1.5, vPanes.z * 0.42) : vec2(0.95, 1.32);
    float o = slab(p, half1 + 0.02, 0.16), g = slab(p, half1 - (kind > 2.5 && kind < 3.5 ? 0.06 : 0.24), 0.08);
    c *= 1.0 - 0.34 * cover(slab(p + vec2(-0.12, 0.16), half1 + 0.05, 0.2), max(w, 0.16));
    vec3 pane = mix(vec3(0.075, 0.125, 0.17), mix(vec3(0.92, 0.6, 0.19), vec3(1.0, 0.68, 0.24), night), on);
    float bar = min(abs(p.x), abs(p.y - 0.3)) - 0.05;
    vec3 f = mix(vec3(0.83, 0.75, 0.6), pane, cover(g, w)); f = mix(f, vec3(0.88, 0.82, 0.7), cover(bar, w) * cover(g, w));
    float a = cover(o, w); c = mix(c, f, a);
    float sill = cover(slab(p + vec2(0.0, half1.y + 0.12), vec2(1.15, 0.12), 0.08), w); if (kind < 2.5) c = mix(c, vec3(0.62, 0.54, 0.42), sill);
    shine = cover(g, w) * (1.0 - cover(bar, w)); lit = shine * on;
  }`;
const GROUND = `
  void stones(inout vec3 c) { // paving, laid by hand
    vec2 s = vAt.xz / vec2(1.9, 1.6); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = abs(fract(s) - 0.5) * vec2(1.9, 1.6), w = fwidth(s) * 2.0;
    float far1 = clamp(max(w.x, w.y) * 1.6, 0.0, 1.0), gap = smoothstep(0.86, 0.95, f.x) + smoothstep(0.71, 0.8, f.y);
    c *= mix(1.0 - 0.35 * min(gap, 1.0), 0.93, far1) * (0.93 + 0.12 * mix(fract(sin(dot(floor(s), vec2(12.9, 78.2))) * 437.5), 0.5, far1));
  }`;
// a thing out of the forms of a look: glass, metal and gold shine, camouflage is flat pieces of darker and paler clay pressed on
const LOOK = `
  glassy = max(glassy, vStuff.x > 0.0 ? smoothstep(0.5, 0.1, vStuff.x) : 0.0);
  float spot = sin(vAt.x * 2.1 + sin(vAt.z * 1.3) * 1.7) + sin(vAt.z * 1.7 + sin(vAt.y * 2.3 + vAt.x) * 1.5) + sin(vAt.y * 2.6 + vAt.z);
  diffuseColor.rgb *= mix(1.0, spot > 0.75 ? 0.5 : spot < -0.8 ? 1.3 : 1.0, vStuff.z);`;
// o.size: how large the relief lies, o.deep: how deep it is, o.wall, o.ground: what is painted on it, o.thing: the relief sticks to a thing that moves,
// o.glow: how much its colour shines by itself in the night (and, .day, by day)
function clay(o = {}) {
  const m = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: o.shine || 18,
    specular: new T.Color().setScalar(o.gloss === undefined ? 0.09 : o.gloss),
    side: o.both ? T.DoubleSide : T.FrontSide,
    color: o.color || 0xffffff,
  });
  const size = (o.size || 0.3).toFixed(3),
    glow = (o.glow || 0).toFixed(2),
    day = (o.day || 0).toFixed(2);
  m.onBeforeCompile = (s) => {
    s.uniforms.print = { value: relief() };
    s.uniforms.lamp = { value: lights() };
    s.uniforms.night = night;
    lean(s);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 pane; attribute vec4 panes; attribute vec4 mark; attribute vec3 dye; attribute float shut; attribute vec3 stuff; varying vec3 vStuff;
        varying vec4 vPane, vPanes, vMark; varying vec3 vAt, vUp, vDye; varying vec2 vTurn; varying float vShut;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPane = pane; vPanes = panes; vMark = mark; vDye = dye; vShut = shut; vStuff = stuff; vTurn = vec2(1.0, 0.0); vUp = normal; vAt = position;
        #ifdef USE_INSTANCING
          vTurn = normalize(instanceMatrix[0].xz + vec2(1e-5, 0.0)); vAt = position * vec3(length(instanceMatrix[0]), length(instanceMatrix[1]), length(instanceMatrix[2]))
            ${o.thing ? '' : '+ mod(instanceMatrix[3].xyz * 1.37, 17.0)'};
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D print, lamp; uniform float night; uniform mat3 normalMatrix;
        varying vec4 vPane, vPanes, vMark; varying vec3 vAt, vUp, vDye; varying vec2 vTurn; varying float vShut; varying vec3 vStuff; float lit = 0.0;
        ${o.wall ? WALL : ''} ${o.ground ? GROUND : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float glassy = vMark.x;
        ${o.look ? LOOK : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vDye, vMark.z);
        ${o.window ? 'if (vMark.w > 0.5) { diffuseColor.rgb = mix(vec3(0.075, 0.125, 0.17), mix(vec3(0.92, 0.6, 0.19), vec3(1.0, 0.68, 0.24), night), step(1.0 - mix(0.08, 0.62, night), vShut)); lit = step(1.0 - mix(0.08, 0.62, night), vShut); }' : ''}
        ${o.wall ? 'windows(diffuseColor.rgb, glassy);' : ''} ${o.ground ? 'stones(diffuseColor.rgb);' : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 bw = abs(normalize(vUp)); bw *= bw; bw *= bw; bw /= bw.x + bw.y + bw.z;
        vec3 rx = texture2D(print, vAt.zy * ${size}).xyz * 2.0 - 1.0, ry = texture2D(print, vAt.xz * ${size}).xyz * 2.0 - 1.0, rz = texture2D(print, vAt.xy * ${size}).xyz * 2.0 - 1.0;
        vec3 dent = (vec3(0.0, rx.y, rx.x) * bw.x + vec3(ry.x, 0.0, ry.y) * bw.y + vec3(rz.x, rz.y, 0.0) * bw.z) * ${(o.deep || 0.8).toFixed(2)} * (1.0 - glassy * 0.8);
        dent = vec3(vTurn.x * dent.x - vTurn.y * dent.z, dent.y, vTurn.y * dent.x + vTurn.x * dent.z);
        normal = normalize(normal + normalMatrix * dent);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += diffuseColor.rgb * (mix(${day}, ${glow}, night) + vMark.y * mix(0.25, 1.5, night) + lit * mix(0.12, 0.95, night));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        { // light goes a little way into clay: warm where it fades, pale at the rim
          float w = dot(normal, directionalLights[0].direction), rim = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          float edge = smoothstep(-0.7, 0.1, w) * (1.0 - smoothstep(0.1, 0.8, w));
          reflectedLight.directDiffuse += diffuseColor.rgb * (diffuseColor.rgb * 0.5 + vec3(0.5, 0.25, 0.15)) * directionalLights[0].color * edge * 0.1;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * hemisphereLights[0].skyColor * rim * rim * rim * 0.3;
          reflectedLight.directSpecular += hemisphereLights[0].skyColor * glassy * (0.03 + 0.4 * pow(rim, 3.0));
        }`,
      );
  };
  const key = 'clay' + JSON.stringify([size, o.deep, o.wall, o.ground, o.thing, o.window, o.look, glow, day]);
  m.customProgramCacheKey = () => key;
  return m;
}

export { again, clay, deep, lamp, lean, lin, night, rnd };
