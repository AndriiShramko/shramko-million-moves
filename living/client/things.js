// The things of the server on the screen: each moving one by itself, the still ones of a plot together.
import { lift } from './scan-lift.js';
import { figure, laid } from './models.js';
import { scene } from './scene.js';
import { body, formOf, many, parts, tinted } from './shapes.js';
import { A, here, LH, M } from './state.js';
import { THREE as T } from './three.js';

const ringOf = (a) => {
  const d = a.d;
  if (!d.field) return;
  const c = new T.Mesh(
    new T.RingGeometry(d.field.r - 0.25, d.field.r, 48),
    new T.MeshBasicMaterial({
      color: d.field.color,
      transparent: true,
      opacity: 0.5,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  c.rotation.x = -Math.PI / 2;
  c.position.y = 0.07 - a.fly;
  a.g.add(c);
};
// a figure of a kind: its real model when it has come, else its boxes
const wears = (d) => (d.model ? (look, tint) => figure(d) || body(look, tint) : body);
function actor(u) {
  const d = here.D[u[5]];
  if (!d) return null;
  const tint = u[12] || '',
    g = many(d.look, d.crowd, d.ext, u[0], tint, wears(d)),
    lf = u[10] || 0,
    lv = Math.round(lf),
    a = {
      id: u[0],
      d,
      g,
      n: u[5],
      pose: 0,
      tint,
      text: '',
      lv,
      lf,
      ly: lf * LH + lift(u[1] / 20, u[2] / 20, lf),
      size: (u[11] || 10) / 10,
      x: u[1] / 20,
      z: u[2] / 20,
      a: u[3] / 20,
      from: null,
      to: null,
      step: Math.random() * 9,
      r: Math.max(0.6, Math.min(d.ext, 8)),
      tall: d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5),
      p: u[9],
      down: 0,
      hand: null,
      fly: d.flies ? 2.6 : 0,
    };
  g.position.set(a.x, a.ly, a.z);
  ringOf(a);
  scene.add(g);
  A.set(a.id, a);
  return a;
}
// what a line of the server says about a thing besides its place: its state, level, size, colour and the words over it
function apply(a, u) {
  a.hp = u[4];
  a.st = u[6];
  a.p = u[9];
  a.lf = u[10] || 0;
  a.lv = Math.round(a.lf);
  a.ride = u[14] || 0;
  a.hi = (u[15] || 0) / 10;
  a.roll = ((u[16] || 0) * Math.PI) / 180;
  a.lean = ((u[17] || 0) * Math.PI) / 180;
  a.size = (u[11] || 10) / 10;
  const t = u[12] || '',
    s = u[13] || '';
  if (a.pose !== u[8] || a.tint !== t) {
    a.pose = u[8];
    a.tint = t;
    dress(a);
  }
  hands(a, u[7]);
  a.text = s;
}
function gone(a) {
  scene.remove(a.g);
  A.delete(a.id);
}
function stills(ch) {
  const st = (ch.st = []),
    by = new Map(),
    keep = new Set(),
    m4 = new T.Matrix4(),
    qt = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    P3 = new T.Vector3(),
    S3 = new T.Vector3();
  if (parts.size > 4000) parts.clear();
  for (const u of ch.d.still) {
    const d = here.D[u[5]];
    ch.used.add(u[10] || 0);
    if (!d) continue;
    const s = formOf(d);
    if (s.moves.length || s.words.length) {
      keep.add(u[0]);
      let a = A.get(u[0]);
      if (a && a.n !== u[5]) {
        gone(a);
        a = null;
      }
      if (!a) a = actor(u);
      if (a) {
        a.still = 1;
        a.ch = ch.k;
        a.q = null;
        a.x = u[1] / 20;
        a.z = u[2] / 20;
        a.a = u[3] / 20;
        apply(a, u);
        a.ly = a.lv * LH + lift(a.x, a.z, a.lv);
      }
      continue;
    }
    const lv = u[10] || 0,
      k = u[5] + '|' + lv + '|' + (u[12] || ''),
      size = (u[11] || 10) / 10;
    let l = by.get(k);
    if (!l) by.set(k, (l = []));
    l.push(u);
    st.push({
      id: u[0],
      d,
      x: u[1] / 20,
      z: u[2] / 20,
      lv,
      ly: lv * LH + lift(u[1] / 20, u[2] / 20, lv) + (d.up || 0),
      p: u[9],
      st: u[6],
      fly: 0,
      r: Math.max(0.6, Math.min(d.ext, 8)) * size,
      tall: d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5) * size,
    });
  }
  for (const a of [...A.values()]) if (a.still && a.ch === ch.k && !keep.has(a.id)) gone(a);
  for (const l of by.values()) {
    const u0 = l[0],
      d = here.D[u0[5]],
      s = formOf(d),
      lv = u0[10] || 0,
      [lit1, glow1] = tinted(u0[12] || ''),
      real = laid(d),
      add = (geo, mat, shade, size = 1, turn = 0) => {
        const m = new T.InstancedMesh(geo, mat, l.length);
        l.forEach((u, i) => {
          const k = ((u[11] || 10) / 10) * size;
          m.setMatrixAt(
            i,
            m4.compose(
              P3.set(u[1] / 20 - ch.ox, lv * LH + lift(u[1] / 20, u[2] / 20, lv) + (d.up || 0), u[2] / 20 - ch.oz),
              qt.setFromAxisAngle(up, u[3] / 20 + turn),
              S3.set(k, k * (u[6] === 1 ? 0.25 : 1), k),
            ),
          );
        });
        m.castShadow = shade;
        m.receiveShadow = true;
        m.frustumCulled = false;
        m.userData.lv = lv;
        if (real) m.userData.model = 1;
        m.userData.ids = l.map((u) => u[0]);
        ch.g.add(m);
      };
    if (real) for (const [geo, mat, shade] of real.parts) add(geo, mat, shade, real.size, real.turn);
    if (s.still && !real) add(s.still, lit1, true);
    if (s.glow && !real) add(s.glow, glow1, false);
  }
}
function dress(a) {
  const l = a.pose && a.d.poses[a.pose] ? a.d.poses[a.pose] : a.d.look,
    g = many(l, a.d.crowd, a.d.ext, a.id, a.tint, wears(a.d));
  g.position.copy(a.g.position);
  g.rotation.copy(a.g.rotation);
  scene.remove(a.g);
  a.g = g;
  a.hand = null;
  a.h = 0;
  ringOf(a);
  scene.add(g);
}
function hands(a, h) {
  if (a.h === h) return;
  a.h = h;
  if (a.hand) {
    a.g.remove(a.hand);
    a.hand = null;
  }
  if (!h) return;
  let l = null,
    one = body;
  if (h === -1) {
    const q = M.hands.find((e) => e.u === a.id);
    if (!q) {
      a.h = undefined;
      if (Date.now() - here.ringAt > 1500) here.ringAt = 0;
      return;
    }
    l = q.look;
  } else if (here.D[h]) {
    l = here.D[h].look;
    one = wears(here.D[h]);
  }
  if (l) {
    a.hand = one(l);
    a.hand.position.set(0, a.tall + 0.1, 0);
    a.g.add(a.hand);
  }
}

export { actor, apply, dress, gone, stills };
