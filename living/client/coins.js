// Coins in the air, and the gate that shines because it is the next one.
import { Q1 } from './cockpit.js';
import { sim } from './drone.js';
import { counts } from './instruments.js';
import { next } from './laps.js';
import { scene } from './scene.js';
import { RAD, app, pos, prev, seat } from './seat.js';
import { burst } from './show.js';
import * as M from './solid.js';
import { THREE as T } from './three.js';

const coins = new Map(),
  lin = (c) => new T.Color(c).convertSRGBToLinear(),
  flat = (r) => {
    const g = new T.CylinderGeometry(r, r, r * 0.22, 22);
    g.rotateX(Math.PI / 2);
    return g;
  },
  m4 = new T.Matrix4(),
  one = new T.Vector3(1, 1, 1),
  up = new T.Vector3(0, 1, 0),
  P3 = new T.Vector3();

const heap = [
  [0.42, '#c4763a'],
  [0.5, '#e3e9f0'],
  [0.72, '#ffcc22'],
].map(([r, c]) => {
  const m = new T.InstancedMesh(
    flat(r),
    new T.MeshLambertMaterial({ color: lin(c), emissive: lin(c).multiplyScalar(0.45) }),
    420,
  );
  m.count = 0;
  m.frustumCulled = false;
  scene.add(m);
  return m;
});

function pick(c) {
  burst(
    c.x,
    c.y,
    c.z,
    [
      ['#c4763a', '#ffe0b8'],
      ['#e3e9f0', '#ffffff'],
      ['#ffcc22', '#fff6c8', '#ff9f1c'],
    ][c.kind],
    c.kind === 2 ? 30 : 12,
    2.4,
    2,
    8,
    0,
  );
  app.tune(['e6 a6', 'e6 b6', 'c6 e6 g6 c7:2'][c.kind], 900, 'triangle', 0.09);
}

// a coin near the way is gone at once; when the server does not agree it comes back after some seconds
function take1(now) {
  if (sim.crashed) return;
  const r = 1.35;
  for (const l of coins.values())
    for (const c of l) {
      if (c.off > now || Math.abs(c.x - pos[0]) > 6 || Math.abs(c.z - pos[2]) > 6) continue;
      if (M.passed(prev, pos, [c.x, c.y, c.z]) <= r) {
        c.off = now + 3000;
        seat.sum[c.kind]++;
        pick(c);
        counts();
      }
    }
}

function paint(now) {
  const n = [0, 0, 0],
    a = now / 620;
  for (const [k, l] of coins) {
    if (
      typeof k === 'number' &&
      Math.hypot((k % 1024) * 32 + 16 - pos[0], Math.floor(k / 1024) * 32 + 16 - pos[2]) > 190
    ) {
      coins.delete(k);
      continue;
    }
    for (const c of l) {
      if (c.off > now || n[c.kind] >= 420) continue;
      Q1.setFromAxisAngle(up, a + c.x);
      heap[c.kind].setMatrixAt(n[c.kind]++, m4.compose(P3.set(c.x, c.y + Math.sin(a * 1.6 + c.z) * 0.1, c.z), Q1, one));
    }
  }
  heap.forEach((m, i) => {
    m.count = n[i];
    m.instanceMatrix.needsUpdate = true;
  });
  const g = next();
  glowGate.visible = !!g;
  if (g) {
    glowGate.position.set(g.x, g.y, g.z);
    glowGate.rotation.y = -g.turn * RAD;
    glowGate.scale.set(g.size, g.size, 1);
    glowGate.material.opacity = 0.16 + 0.1 * Math.sin(now / 180);
  }
}

const glowGate = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({
    color: lin('#ffe14d'),
    transparent: true,
    opacity: 0.2,
    side: T.DoubleSide,
    depthWrite: false,
    fog: false,
  }),
);
glowGate.visible = false;
scene.add(glowGate);

export { coins, glowGate, heap, paint, pick, take1 };
