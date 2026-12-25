// The hands of the player: a click, a finger, two fingers, the wheel, the keys. A click lands on the level the player looks at.
import { level, press } from './eye.js';
import { order } from './net.js';
import { cam, canvas, scene } from './scene.js';
import { $, A, EDGE, here, LH, M, target, vis } from './state.js';
import { THREE as T } from './three.js';
import { alone, windowKey } from './windows.js';

const ray = new T.Raycaster(),
  V = new T.Vector3(),
  plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
let drag = null,
  pinch = 0;
const ptr = new Map(),
  flag = new T.Mesh(
    new T.RingGeometry(0.35, 0.55, 24),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }),
  );
flag.rotation.x = -Math.PI / 2;
flag.visible = false;
scene.add(flag);
const spot = (x, y) => {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, cam);
  return ray.ray.intersectPlane(plane, V)
    ? [Math.min(EDGE - 2, Math.max(2, V.x)), Math.min(EDGE - 2, Math.max(2, V.z))]
    : null;
};
// an animal, a car, the board of a race: nothing that a chat could name by a number. "This" is not the thing they touched before it any more
const other = () => here.Q.point({});
function click(x, y) {
  here.Q.touched();
  const beast = here.Y.at(x, y);
  if (here.Q.tap(x, y, beast)) return;
  if (here.RC.tap(x, y)) return other();
  let hit = null,
    best = 30;
  const probe = (a) => {
    if ((here.me && a.id === here.me.hero) || !vis(a.lv)) return;
    V.set(a.x, a.tall * 0.5 + a.fly + a.ly, a.z).project(cam);
    const px = ((V.x + 1) / 2) * innerWidth,
      py = ((1 - V.y) / 2) * innerHeight,
      r = Math.max(16, ((a.r * innerHeight) / here.dist) * 0.9),
      d = Math.hypot(px - x, py - y);
    if (d < r && d < best + a.r * 6 && V.z < 1) {
      best = d;
      hit = a;
    }
  };
  for (const a of A.values()) probe(a);
  for (const a of here.ST) probe(a);
  if (beast && (!hit || beast.d < best * 0.6)) {
    here.Y.tap(beast.v);
    return other();
  }
  // a board of a problem is wide: a finger anywhere on it means the board, not the ground behind it
  if (!hit) {
    const ids = new Set(M.moves.flatMap((m) => m.pu || [])),
      on = (a) => {
        const w = a.d.look.reduce((m, b) => Math.max(m, Math.abs(b[0]) + b[3] / 2), 0.5),
          at = (p, q) => {
            V.set(p, q + a.fly + a.ly, a.z).project(cam);
            return [((V.x + 1) / 2) * innerWidth, ((1 - V.y) / 2) * innerHeight, V.z];
          },
          p = at(a.x - w, a.tall),
          q = at(a.x + w, 0);
        return p[2] < 1 && x > p[0] && x < q[0] && y > p[1] && y < q[1];
      };
    for (const a of [...A.values(), ...here.ST]) if (!hit && ids.has(a.id) && vis(a.lv) && on(a)) hit = a;
  }
  const by = hit ? null : here.Y.at(x, y, true);
  if (by) {
    here.Y.tap(by.v);
    return other();
  }
  const s = spot(x, y);
  if (!s) return;
  const loot = M.loot.find(
    (l) => l.state === 'ground' && (l.level || 0) === here.VL && Math.hypot(l.x - s[0], l.z - s[1]) < 2,
  );
  if (loot) {
    order({ take: [loot.x, loot.z, here.VL] });
    mark(loot.x, loot.z);
    return other();
  }
  if (hit && hit.d.item) {
    order({ take: hit.id });
    here.Q.point({ id: hit.id });
    return;
  }
  // a thing with strength is looked at; through a thing without strength one may walk, so the click also sends the person there
  const walk = !hit || (hit.d.soft && hit.d.kind !== 'person');
  if (hit) {
    here.Q.info(hit);
    if (here.Q.asks(hit) || (!walk && hit.d.solid)) return; /* reading a board is no walk: the view stays where it is */
  } else here.Q.ground(s[0], s[1]);
  const c = M.circles.find(
    (q) =>
      (!here.me || q.p !== here.me.id) &&
      here.Q.ring(q) &&
      (q.level || 0) === here.VL &&
      Math.hypot(q.x - s[0], q.z - s[1]) < q.r,
  );
  if (!c && (!here.me || here.me.guest)) return;
  mark(s[0], s[1]);
  if (walk) order(c ? { dig: [s[0], s[1], here.VL] } : { go: [s[0], s[1], here.VL] });
  /* somebody who looks at a world far away stays there with their eyes: the view does not run home to their little person */ const h =
    A.get(here.me.hero);
  if (h && Math.hypot(h.x - s[0], h.z - s[1]) < 48) here.following = true;
  press();
}
function mark(x, z) {
  flag.position.set(x, here.VL * LH + 0.08, z);
  flag.visible = true;
  flag.userData.t = performance.now();
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, at: target.clone(), t: performance.now() };
  else {
    drag = null;
    const [a, b] = [...ptr.values()];
    pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptr.has(e.pointerId)) return;
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    here.dist = Math.min(150, Math.max(12, (here.dist * pinch) / d));
    here.aim = 0;
    here.Q.moved();
    pinch = d;
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag.far = Math.max(drag.far, Math.hypot(dx, dy));
  if (drag.far > 7) {
    if (here.following) {
      here.following = false;
      press();
    }
    here.Q.moved();
    here.focus = null;
    const k = (here.dist * 0.72) / innerHeight;
    target.set(drag.at.x - dx * k, 0, drag.at.z - dy * k * 1.35);
  }
});
const up = (e) => {
  if (!ptr.delete(e.pointerId)) return;
  if (drag && drag.far <= 7 && e.type === 'pointerup') click(e.clientX, e.clientY);
  drag = null;
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    here.aim = 0;
    here.Q.moved();
    here.dist = Math.min(150, Math.max(12, here.dist * Math.exp(e.deltaY * 0.001)));
  },
  { passive: false },
);
$('follow').onclick = () => here.Q.home();
$('dig').onclick = () => {
  const a = here.me && A.get(here.me.hero);
  if (a) order({ dig: [a.x, a.z] });
};
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (windowKey(e)) return;
  if (e.key === ' ') {
    e.preventDefault();
    $('dig').onclick();
  }
  if (e.key === 'PageUp' || e.key === 'PageDown') {
    e.preventDefault();
    level(here.VL + (e.key === 'PageUp' ? 1 : -1));
  }
  const d = {
      ArrowUp: [0, -4],
      ArrowDown: [0, 4],
      ArrowLeft: [-4, 0],
      ArrowRight: [4, 0],
      w: [0, -4],
      s: [0, 4],
      a: [-4, 0],
      d: [4, 0],
    }[e.key],
    h = here.me && A.get(here.me.hero);
  if (d && h) {
    e.preventDefault();
    here.following = true;
    press();
    order({ go: [h.x + d[0], h.z + d[1]] });
  }
  if (e.key === 'Escape') alone('');
});

export { flag, plane };
