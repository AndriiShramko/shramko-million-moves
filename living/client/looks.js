// The picture has to be quick: shadows are drawn anew only now and then, and a slow computer gets fewer dots.
import { paused, st } from './cockpit.js';
import { gl, scene } from './scene.js';
import { eye, seat } from './seat.js';
import { modelled, styled } from './style.js';
import { THREE as T } from './three.js';

const sun = scene.children.find((o) => o.isDirectionalLight),
  small = new Map(),
  S0 = new T.Vector3();

// dots of the screen, how often the shadows are drawn, their size, how far one sees, and how small a far thing may look before it is left out
const LOOKS = [
  [1.5, 3, 2048, 116, 0.005],
  [1.1, 5, 1024, 116, 0.007],
  [0.85, 8, 1024, 104, 0.01],
  [0.65, 14, 1024, 84, 0.014],
];

let looks = 1,
  count = 0,
  slowN = 0,
  slowAt = 0,
  slowLast = 0,
  first = null; // how it was before the picture was made simpler: [looks, best, milliseconds]; false when that is no help here

function quality(n) {
  looks = n;
  slowN = 0;
  const [r, , m] = LOOKS[n];
  gl.shadowMap.autoUpdate = false;
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, r));
  shade(m);
}

function shade(m) {
  if (styled() && !(modelled() && looks > 1)) m *= 2; // the shadows reach farther there
  if (sun.shadow.mapSize.x !== m) {
    sun.shadow.mapSize.set(m, m);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  gl.shadowMap.needsUpdate = true;
}

function quick(now) {
  if (++count % LOOKS[looks][1] === 0) gl.shadowMap.needsUpdate = true;
  if (count % 9 === 0) trim();
  const gap = now - slowLast;
  slowLast = now;
  if (st !== 'fly' || paused || gap > 600) {
    slowN = 0;
    return;
  }
  if (!slowN++) {
    slowAt = now;
    return;
  }
  const span = now - slowAt,
    one = span / (slowN - 1);
  if (span < 800) return;
  if (one > 22.5) {
    // some windows show only 30 pictures a second whatever one draws: a simpler picture that is no quicker is only uglier
    if (first && looks === LOOKS.length - 1) {
      const [l, best, ms] = first;
      if (one > ms * 0.93) {
        first = false;
        seat.best = best;
        quality(l);
        return;
      }
    }
    if (first !== false && looks < LOOKS.length - 1) {
      if (!first) first = [looks, seat.best, one];
      seat.best = looks + 1;
      quality(looks + 1);
    }
    slowN = 0;
  } else if (span > 4000) {
    if (one < 13 && looks > seat.best) quality(looks - 1);
    slowN = 0;
  }
}

// hundreds of things far away are a dot or two on the screen: they are not drawn while somebody flies
function trim() {
  const lim = LOOKS[looks][4];
  for (const root of scene.children) {
    if (root.userData.air || !root.visible) continue;
    root.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const b = o.geometry.boundingSphere,
        was = small.has(o),
        d = S0.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(eye.position),
        k = lim * (o.geometry.type === 'PlaneGeometry' ? 2.5 : 1) * (was ? 1.1 : 1),
        tiny = b.radius * o.matrixWorld.getMaxScaleOnAxis() < (d - 1) * k;
      if (tiny && !was) {
        small.set(o, o.layers.mask);
        o.layers.mask = 0;
      } else if (!tiny && was) {
        o.layers.mask = small.get(o);
        small.delete(o);
      }
    });
  }
  for (const o of small.keys()) {
    let p = o;
    while (p.parent) p = p.parent;
    if (p !== scene) small.delete(o);
  }
}

function dear() {
  for (const [o, m] of small) o.layers.mask = m;
  small.clear();
  gl.shadowMap.autoUpdate = true;
  gl.setPixelRatio(seat.usual);
  shade(2048);
}

export { dear, looks, LOOKS, quality, quick };
