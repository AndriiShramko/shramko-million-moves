// The rings of treasures.
import { bar } from './quiet-bar.js';
import { dugAt } from './quiet-say.js';
import { M3, app, hero, now, quiet } from './quiet-state.js';
import { ownTill } from './quiet-touch.js';

// ---------- treasures are silent until somebody looks for one ----------
const hunting = () => (!!quiet.hunted && now() < quiet.huntTill) || now() - dugAt < M3;
function ring(c) {
  const me = app.me,
    h = hero();
  if (me && c.p === me.id) return now() < ownTill;
  if (c.p === quiet.hunted && now() < quiet.huntTill) return true;
  return now() - dugAt < M3 && !!h && Math.hypot(h.x - c.x, h.z - c.z) < c.r;
}
const spots = () => {
  const l = [];
  for (const c of app.M.circles) {
    if (app.me && c.p === app.me.id) continue;
    const q = l.find((s) => s.lv === (c.level || 0) && Math.hypot(s.x - c.x, s.z - c.z) < 3);
    if (q) q.l.push(c);
    else l.push({ x: c.x, z: c.z, lv: c.level || 0, l: [c] });
  }
  return l;
};
let ringT = 0;
const again = (ms) => {
  clearTimeout(ringT);
  ringT = setTimeout(() => {
    app.rings();
    bar();
  }, ms + 50);
};

export { again, hunting, ring, spots };
