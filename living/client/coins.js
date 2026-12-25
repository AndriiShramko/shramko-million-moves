// Coins in the air, and the gate that shines because it is the next one.
import { Q1 } from './cockpit.js';
import { counts } from './instruments.js';
import { next, wrong } from './laps.js';
import { scene } from './scene.js';
import { dist, mark } from './pilots.js';
import { RAD, VALUE, app, el, eye, pos, prev, seat, txt, ui } from './seat.js';
import { burst } from './show.js';
import * as M from './solid.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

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

const REACH = 2.2, // metres: that near one has to come to a coin. The server has a little more (GRAB in server/fly.js), so what the page gives stays given
  MISSED = 8; // metres above or below: whoever is further away does not try to take it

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

// what one got stands for a moment where the coin was, or before the eyes of whoever flew right through it: a moment later it is behind him
const paid = [],
  STAYS = 1200;

function pay(c, now) {
  const e = el('div', 'fl-plus k' + c.kind);
  e.append(el('b', '', '+' + VALUE[c.kind]));
  ui.append(e);
  const near = Math.hypot(c.x - eye.position.x, c.y - eye.position.y, c.z - eye.position.z) < 3;
  paid.push({ e, c, near, at: now });
}

// one flies over a coin and gets nothing: how much lower or higher the nearest one hangs, as long as one is about to pass it
const over = el('div');
over.id = 'fl-coin';
over.append(el('b'));
over.hidden = true;
ui.append(over);

function aside(now) {
  let best = null,
    d = 10;
  for (const l of coins.values())
    for (const c of l) {
      const f = Math.hypot(c.x - pos[0], c.z - pos[2]);
      if (c.off > now || f >= d || Math.abs(c.y - pos[1]) > MISSED) continue;
      d = f;
      best = c;
    }
  const h = best ? best.y - pos[1] : 0;
  over.hidden = Math.abs(h) < REACH;
  if (over.hidden) return;
  txt(over.firstChild, S.say(h > 0 ? 'flCoinUp' : 'flCoinDown', { d: dist(Math.abs(h)) }));
  mark(over, best.x, best.y + 0.9, best.z, false);
}

// one has it: sparks, a sound and how much it was
function pick(c, now) {
  pay(c, now);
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
  for (const l of coins.values())
    for (const c of l) {
      if (c.off > now || Math.abs(c.x - pos[0]) > 6 || Math.abs(c.z - pos[2]) > 6) continue;
      if (M.passed(prev, pos, [c.x, c.y, c.z]) <= REACH) {
        c.off = now + 3000;
        seat.sum[c.kind]++;
        pick(c, now);
        counts();
      }
    }
}

// pays: is there anything to win in this vehicle
function paint(now, pays = true) {
  const n = [0, 0, 0],
    a = now / 620,
    where = seat.place.play().coins || (() => null);
  for (const [k, l] of coins) {
    const at = where(k);
    if (at && Math.hypot(at.x - pos[0], at.z - pos[2]) > 190) {
      coins.delete(k);
      continue;
    }
    for (const c of l) {
      if (!pays || c.off > now || n[c.kind] >= 420) continue;
      Q1.setFromAxisAngle(up, a + c.x);
      heap[c.kind].setMatrixAt(n[c.kind]++, m4.compose(P3.set(c.x, c.y + Math.sin(a * 1.6 + c.z) * 0.1, c.z), Q1, one));
    }
  }
  heap.forEach((m, i) => {
    m.count = n[i];
    m.instanceMatrix.needsUpdate = true;
  });
  for (let i = paid.length - 1; i >= 0; i--) {
    const { e, c, near, at } = paid[i],
      up = (now - at) / STAYS;
    if (up > 1) {
      e.remove();
      paid.splice(i, 1);
    } else if (near) e.style.transform = `translate(50vw, ${(42 - up * 14).toFixed(1)}vh)`;
    else mark(e, c.x, c.y + 0.6 + up * 1.4, c.z, false);
  }
  if (pays) aside(now);
  else over.hidden = true;
  const g = next();
  glowGate.visible = !!g;
  if (g) {
    glowGate.position.set(g.x, g.y, g.z);
    glowGate.rotation.y = -g.turn * RAD;
    glowGate.scale.set(g.size, g.size, 1);
    const not = wrong(g); // red from the side from which it does not count
    glowGate.material.color.copy(not ? NOT : YES);
    glowGate.material.opacity = (not ? 0.32 : 0.16) + 0.1 * Math.sin(now / 180);
  }
}

const YES = lin('#ffe14d'),
  NOT = lin('#ff3b30');
const glowGate = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({
    color: YES.clone(),
    transparent: true,
    opacity: 0.2,
    side: T.DoubleSide,
    depthWrite: false,
    fog: false,
  }),
);
glowGate.visible = false;
scene.add(glowGate);

// the flight is over
function clear() {
  coins.clear();
  for (const m of heap) m.count = 0;
  glowGate.visible = false;
  over.hidden = true;
  for (const { e } of paid.splice(0)) e.remove();
}

export { clear, coins, paint, pick, take1 };
