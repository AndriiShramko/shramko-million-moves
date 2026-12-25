// What lies on the road of a race for a vehicle that is not the one of its maker: water for a boat, planks for wheels where the maker has water, and planks over a hole
// that this vehicle can not jump over.
import { col, geo, heap, lit, quad } from './mesh.js';
import { at } from './stage-road.js';
import { surface } from './stage-water.js';
import { THREE as T } from './three.js';

// how high the water of a guest stands over the paint and the kerbs of the road
const LIFT = 0.1;
const WOOD = ['#b98a55', '#ad7f4c', '#c2945e'];
// planks across the road from s0 to s1, a small gap between two of them
function boards(h, R, s0, s1) {
  const A = {},
    B = {};
  for (let s = s0, n = 0; s < s1 - 0.01; s++, n++) {
    const e = Math.min(s + 0.94, s1);
    R.at(s, 0, A);
    R.at(e, 0, B);
    quad(h, at(R, s, -A.hw, 0.02), at(R, s, A.hw, 0.02), at(R, e, B.hw, 0.02), at(R, e, -B.hw, 0.02), col(WOOD[n % 3]));
    quad(h, at(R, e, -B.hw, 0.02), at(R, e, B.hw, 0.02), at(R, e, B.hw, -0.2), at(R, e, -B.hw, -0.2), col('#6f5232'));
  }
}
// g: the place as the guest finds it (race-guest.js)
function dress(g) {
  const { K, base } = g,
    R = K.main,
    h = heap(),
    over = (g.over = new T.Group()),
    wet = K.V.way === 'water' && base.V.way === 'ground';
  g.dry = K.V.way === 'ground' && base.V.way === 'water';
  if (g.dry) boards(h, R, 0, R.len);
  for (const [a, b] of K.planks) boards(h, R, (a - 0.5) * R.step, (b + 0.5) * R.step);
  if (g.dry || K.planks.length) {
    const m = new T.Mesh(geo(h), lit);
    m.receiveShadow = true;
    over.add(m);
  }
  if (wet) {
    g.tide = { value: 0 };
    g.lift = LIFT;
    // where a short cut leaves the main road, its water lies a little lower
    K.ways.forEach((W, i) => {
      const m = surface(K, W, g.tide);
      m.position.y = LIFT - i * 0.012;
      over.add(m);
    });
  }
  over.visible = false;
  base.root.add(over);
}
// g: the guest whose things lie there now, or nothing. t: the clock of the waves
function lay(z, g, t) {
  for (const e of z.guests.values()) e.over.visible = e === g;
  if (g && g.tide) g.tide.value = t;
  if (z.sea) z.sea.visible = !(g && g.dry);
}
function clear(z) {
  if (z.guests) for (const g of z.guests.values()) g.over.traverse((m) => m.geometry && m.geometry.dispose());
}

export { clear, dress, lay };
