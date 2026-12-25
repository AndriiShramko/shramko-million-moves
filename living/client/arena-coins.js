// The coins of the Crater Ring: where they lie, how they turn, and which of them this page has already taken.
import { group, K } from './arena-state.js';
import { THREE as T } from './three.js';

let coins = null;
const m4 = new T.Matrix4(),
  q4 = new T.Quaternion(),
  v4 = new T.Vector3(),
  one = new T.Vector3(1, 1, 1),
  up = new T.Vector3(0, 1, 0),
  gone = new Map();

function purse() {
  coins = [
    ['#e39a4f', 0.5],
    ['#eef3f8', 0.62],
  ].map(([c, r]) => {
    const g = new T.CylinderGeometry(r, r, r * 0.24, 18);
    g.rotateX(Math.PI / 2);
    const k = new T.Color(c).convertSRGBToLinear(),
      m = new T.InstancedMesh(
        g,
        new T.MeshLambertMaterial({ color: k, emissive: k.clone().multiplyScalar(0.45) }),
        K.coins.length,
      );
    m.count = 0;
    m.frustumCulled = false;
    group.add(m);
    return m;
  });
}

function shine1(now, eye) {
  const n = [0, 0],
    a = now / 620;
  K.coins.forEach((c, i) => {
    if (
      (gone.get(i) || 0) > now ||
      (Math.abs(c[0] - eye.x) < 3.2 && Math.abs(c[2] - eye.z) < 3.2 && Math.abs(c[1] - eye.y) < 3)
    )
      return;
    q4.setFromAxisAngle(up, a + i * 0.4);
    coins[c[3]].setMatrixAt(n[c[3]]++, m4.compose(v4.set(c[0], c[1] + Math.sin(a * 1.6 + i) * 0.08, c[2]), q4, one));
  });
  coins.forEach((m, i) => {
    m.count = n[i];
    m.instanceMatrix.needsUpdate = true;
  });
}

export { gone, purse, shine1 };
