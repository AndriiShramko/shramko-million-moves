// The channel of a race of boats: its water, its banks, the buoys on both sides.
import { SEA } from './afloat.js';
import { col, geo, heap, quad, round } from './mesh.js';
import { CROSS } from './ribbon.js';
import { at, ends, LH, pillar } from './stage-road.js';
import { THREE as T } from './three.js';

const LANES = 6,
  num = (v) => v.toFixed(6);
// The water on one road R of the course K: a net of its own that goes up and down with the waves the boats swim on. The card of the picture works them out, from the same numbers
// as the law (afloat.js). tide: the clock of the waves
function surface(K, R, tide) {
  const h = heap(),
    A = {},
    B = {},
    dark = col('#1f9fd0'),
    light = col('#2ba9d9');
  for (let s = 0; s < R.len - 0.01; s++) {
    const e = Math.min(s + 1, R.len - (R.closed ? 0 : 0.01));
    R.at(s, 0, A);
    R.at(e, 0, B);
    for (let i = 0; i < LANES; i++) {
      const a = (2 * i) / LANES - 1,
        b = (2 * (i + 1)) / LANES - 1;
      quad(
        h,
        at(R, s, A.hw * a, 0),
        at(R, s, A.hw * b, 0),
        at(R, e, B.hw * b, 0),
        at(R, e, B.hw * a, 0),
        (Math.floor(s / 2) + i) % 2 ? dark : light,
      );
    }
  }
  const high = { value: K.place.high },
    paint = new T.MeshLambertMaterial({ vertexColors: true });
  paint.onBeforeCompile = (S) => {
    Object.assign(S.uniforms, { tide, high });
    S.vertexShader = S.vertexShader
      .replace('void main() {', 'uniform float tide, high;\nvoid main() {\nfloat up = 0., dx = 0., dz = 0., f;')
      .replace(
        '#include <beginnormal_vertex>',
        SEA.map(
          ([a, x, y, w]) =>
            `f = ${num(x)} * position.x + ${num(y)} * position.z - ${num(w)} * tide;
             up += high * ${num(a)} * sin(f); dx += high * ${num(a * x)} * cos(f); dz += high * ${num(a * y)} * cos(f);`,
        ).join('\n') + 'vec3 objectNormal = normalize(vec3(-dx, 1., -dz));',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0., up, 0.);')
      // foam on the tops
      .replace(
        '#include <color_vertex>',
        'vColor = mix(color, vec3(.8, .95, 1.), smoothstep(.5, 1., up / max(high, .12)) * .6);',
      );
  };
  const m = new T.Mesh(geo(h), paint);
  m.receiveShadow = true;
  return m;
}

function water(z, h) {
  const R = z.K.main,
    base = (z.level * LH) / z.frame.s,
    A = {},
    B = {},
    rim = z.d.color || '#d9c48a',
    // the banks reach over the tops of the waves and down to their valleys
    low = -z.K.place.high - 0.1,
    top = 0.3 + z.K.place.high * 0.8;
  for (let s = 0; s < R.len - 0.01; s += 2) {
    const e = Math.min(s + 2, R.len - (R.closed ? 0 : 0.01)),
      n = Math.round(s / 2);
    R.at(s, 0, A);
    R.at(e, 0, B);
    const h0 = A.hw,
      h1 = B.hw,
      p = (S, l, up) => at(R, S, l, up),
      high = A.y - base > 1.2;
    for (const q of [-1, 1]) {
      if (A.fl & CROSS) continue;
      const k = (l, S, hw, up) => p(S, (hw + l) * q, up);
      quad(h, k(0, s, h0, low), k(0, e, h1, low), k(0.2, e, h1, top), k(0.2, s, h0, top), col(rim));
      quad(h, k(0.2, s, h0, top), k(0.2, e, h1, top), k(0.32, e, h1, top), k(0.32, s, h0, top), col('#eafaff'));
      quad(
        h,
        k(0.32, s, h0, top),
        k(0.32, e, h1, top),
        k(0.5, e, h1, top),
        k(0.5, s, h0, top),
        col(rim, n % 2 ? 1 : 0.93),
      );
      quad(
        h,
        k(0.5, s, h0, top),
        k(0.5, e, h1, top),
        k(0.7, e, h1, high ? -0.7 : base - B.y),
        k(0.7, s, h0, high ? -0.7 : base - A.y),
        col(rim, 0.8),
      );
    }
    if (high)
      quad(h, p(s, -h0 - 0.7, -0.7), p(s, h0 + 0.7, -0.7), p(e, h1 + 0.7, -0.7), p(e, -h1 - 0.7, -0.7), col('#8b7b52'));
    if (n % 3 === 0 && !(A.fl & CROSS))
      for (const q of [-1, 1]) {
        const o = p(s, (h0 - 0.35) * q, 0);
        round(
          h,
          o[0],
          o[2],
          [
            [0, o[1] + low],
            [0.24, o[1] + low],
            [0.28, o[1] + 0.16],
            [0.15, o[1] + 0.5],
            [0, o[1] + 0.58],
          ],
          7,
          (i) => col(i === 2 ? '#ffffff' : q < 0 ? '#e4572e' : '#2a9d6f'),
        );
      }
    pillar(z, R, A, h0, n, h);
  }
  ends(z, R, h, '#e4572e');
  z.tide = { value: 0 };
  z.sea = surface(z.K, R, z.tide);
  z.root.add(z.sea);
}

export { surface, water };
