// Circles, chests and the flowers for every thank-you.
import { scene } from './scene.js';
import { body, lit, shape } from './shapes.js';
import { here, LH, M, P } from './state.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

const ringG = new T.Group(),
  chestG = new T.Group();
scene.add(ringG, chestG);
// one small flower for every thank-you that the owner of a world got, at its front; after 24 the number says the rest
const FLOWERS = 24,
  still0 = new T.Object3D();
let bloom = null;
function flowers() {
  if (!bloom)
    bloom = ['#ff8fb1', '#fff4d6', '#b79bff', '#ff9d5c'].map(
      (c) =>
        shape([
          [0, 0, 0, 0.09, 0.62, 0.09, '#3f8f45'],
          [0.13, 0.16, 0, 0.2, 0.06, 0.12, '#5fb35a'],
          [-0.12, 0.28, 0.02, 0.18, 0.06, 0.11, '#5fb35a'],
          [0, 0.6, 0, 0.5, 0.13, 0.17, c],
          [0, 0.6, 0, 0.17, 0.13, 0.5, c],
          [0, 0.62, 0, 0.19, 0.19, 0.19, '#ffcf3a'],
        ]).still,
    );
  const at = bloom.map(() => []);
  for (const q of M.plots) {
    const n = q.no ? 0 : (P.get(q.p) || {}).thx || 0;
    for (let i = 0; i < Math.min(n, FLOWERS); i++) {
      const k = i >> 1,
        side = i % 2 ? 1 : -1,
        row = k % 2;
      at[(i + (i >> 1) + q.k) % bloom.length].push([
        q.x + side * (4.4 + k * 0.8),
        q.z + 15 + row * 0.55,
        0.85 + ((i * 7 + q.k) % 5) * 0.08,
        i * 1.7,
      ]);
    }
    if (n > FLOWERS)
      labels.push({ e: label('tag zone', S.say('flowers', { n })), x: q.x + 6, y: 0.1, z: q.z + 16.5, lv: 0 });
  }
  at.forEach((l, i) => {
    if (!l.length) return;
    const m = new T.InstancedMesh(bloom[i], lit, l.length);
    l.forEach((f, j) => {
      still0.position.set(f[0], 0, f[1]);
      still0.rotation.y = f[3];
      still0.scale.setScalar(f[2]);
      still0.updateMatrix();
      m.setMatrixAt(j, still0.matrix);
    });
    m.castShadow = true;
    m.frustumCulled = false;
    m.userData.lv = 0;
    ringG.add(m);
  });
}
function rings() {
  for (const m of ringG.children) if (m.isInstancedMesh) m.dispose();
  ringG.clear();
  flowers();
  const ring = (c, col, lv, y, k, mine) => {
    const g = new T.Mesh(
        new T.CircleGeometry(c.r, 64),
        new T.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: (mine ? 0.04 : 0.11) * k,
          depthWrite: false,
        }),
      ),
      o = new T.Mesh(
        new T.RingGeometry(c.r - 0.3, c.r, 72),
        new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 * k, depthWrite: false }),
      );
    g.rotation.x = o.rotation.x = -Math.PI / 2;
    g.position.set(c.x, y + 0.05, c.z);
    o.position.set(c.x, y + 0.06, c.z);
    g.renderOrder = 1;
    o.renderOrder = 2;
    g.userData.lv = o.userData.lv = lv;
    ringG.add(g, o);
  };
  // a treasure is only a small mark on the ground; its ring is drawn for the one who looks for it (quiet.js decides)
  for (const c of M.circles) {
    if (!here.Q.ring(c)) continue;
    const p = P.get(c.p),
      col = p ? p.color : '#ffffff',
      mine = here.me && c.p === here.me.id,
      lv = c.level || 0;
    ring(c, col, lv, lv * LH, 1, mine);
    if (lv < 0) ring(c, col, 0, 0, 0.45, mine);
  } // one under the ground shows on the ground too, paler: people must know where to go down
  for (const q of here.Q.spots()) {
    const m = body([
      [0, 0, 0, 1.5, 0.05, 0.34, '#f1e3bd'],
      [0, 0, 0, 0.34, 0.05, 1.5, '#f1e3bd'],
    ]);
    m.position.set(q.x, q.lv * LH + 0.04, q.z);
    m.rotation.y = Math.PI / 4;
    m.userData.lv = q.lv;
    ringG.add(m);
  }
  for (const w of M.worlds)
    for (const z of w.zones)
      if (z.level) {
        const p = P.get(w.p),
          m = new T.Mesh(
            new T.CircleGeometry(z.r, 40),
            new T.MeshBasicMaterial({
              color: p ? p.color : '#ffffff',
              transparent: true,
              opacity: 0.3,
              depthWrite: false,
            }),
          );
        m.rotation.x = -Math.PI / 2;
        m.position.set(z.x, z.level * LH + 0.04, z.z);
        m.userData.lv = z.level;
        ringG.add(m);
      }
}
function chests() {
  chestG.clear();
  for (const l of M.loot) {
    const g = body(l.look),
      s = l.state === 'safe' ? 1 : 1.5,
      lv = l.state === 'safe' ? 0 : l.level || 0;
    g.position.set(l.x + 0.5, lv * LH + 0.05, l.z + 0.5);
    if (l.state === 'safe') g.position.set(l.x - 0.2, 0.05, l.z - 0.2);
    g.scale.setScalar(s);
    g.userData.hop = l.state === 'ground';
    g.userData.y0 = lv * LH;
    g.userData.lv = lv;
    chestG.add(g);
  }
  if (here.Q.own() && here.me && here.me.treasure && here.me.treasure.state === 'hidden' && here.me.treasure.at) {
    const q = M.circles.find((c) => c.p === here.me.id);
    if (q) {
      const m = new T.Mesh(new T.ConeGeometry(0.4, 1, 4), new T.MeshBasicMaterial({ color: 0xffd23f })),
        lv = here.me.treasure.at[2] || 0;
      m.rotation.x = Math.PI;
      m.position.set(here.me.treasure.at[0], lv * LH + 2.2, here.me.treasure.at[1]);
      m.userData.pin = 1;
      m.userData.y0 = lv * LH;
      m.userData.lv = lv;
      chestG.add(m);
    }
  }
}

export { chestG, chests, ringG, rings };
