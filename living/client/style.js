// The style of a world: how it is drawn. The usual one is plain colour and boxes. `real` (rules.feel.style) is light, stuff and air as a camera sees them.
// `clay` is a puppet film: everything is modelled by hand and stands on a table (clay.js).
// All of it is made by the computer of whoever looks: the server says one word. This file holds which style it is, and the materials of things in each.
import { clay } from './clay.js';
import { THREE as T } from './three.js';

let on = ''; // '', 'real' or 'clay'
const styled = () => !!on,
  modelled = () => on === 'clay',
  STYLES = ['real', 'clay'],
  styleOf = (w) => (w && STYLES.includes(w.feel.style) ? w.feel.style : '');

// The stuff of a thing comes with its points: how rough, how much of a metal, how much of it is camouflage. Dirt and colour that is worn a little are
// painted by the graphics card, so no picture has to be loaded for them.
const HEAD = `
  varying vec3 vAt; varying vec3 vStuff;
  float grain(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float cloud(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(grain(i), grain(i + vec3(1,0,0)), f.x), mix(grain(i + vec3(0,1,0)), grain(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(grain(i + vec3(0,0,1)), grain(i + vec3(1,0,1)), f.x), mix(grain(i + vec3(0,1,1)), grain(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;
function worn(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 stuff; varying vec3 vAt; varying vec3 vStuff;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vStuff = stuff;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>' + HEAD)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float spots = cloud(vAt * 1.3) * 0.65 + cloud(vAt * 3.1) * 0.35, dirt = cloud(vAt * 2.2) * 0.6 + cloud(vAt * 11.0) * 0.4;
      diffuseColor.rgb *= mix(1.0, spots > 0.56 ? 0.45 : spots > 0.42 ? 0.8 : 1.35, vStuff.z);
      diffuseColor.rgb *= 0.78 + dirt * 0.36;`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      'float roughnessFactor = clamp((vStuff.x > 0.0 ? vStuff.x : 0.86) + (dirt - 0.5) * 0.25, 0.04, 1.0);',
    )
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStuff.y;');
}
const twins = { real: new Map(), clay: new Map() }, // a material of the usual style -> the one that stands for it in another
  plain = new Map(); // and back
function twin(m) {
  if (plain.has(m)) return m;
  let t = twins[on].get(m);
  if (t) return t;
  if (on === 'clay') {
    const shines = !m.isMeshLambertMaterial;
    t = clay({ thing: 1, look: 1, size: 0.5, deep: 0.6, color: m.color, glow: shines ? 1 : 0, day: shines ? 0.7 : 0 });
  } else if (m.isMeshLambertMaterial) {
    t = new T.MeshStandardMaterial({ vertexColors: true, color: m.color });
    t.onBeforeCompile = worn;
    t.customProgramCacheKey = () => 'worn';
  } else {
    t = m.clone();
    t.color = m.color.clone().multiplyScalar(2.4); // what glows is brighter than white, so that the lens blooms
  }
  twins[on].set(m, t);
  plain.set(t, m);
  return t;
}
const dressed = (m) => (on ? twin(m) : m);

// from one style to the other: everything that stands already changes its material. Only what is painted by its points has two
function change(v, scene) {
  if (v === on) return false;
  on = v;
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.air || o.userData.model || !o.material.vertexColors) return;
    o.material = plain.get(o.material) || o.material;
    if (v && (o.material.isMeshLambertMaterial || o.material.isMeshBasicMaterial)) o.material = twin(o.material);
  });
  return true;
}

export { change, dressed, modelled, styled, styleOf };
