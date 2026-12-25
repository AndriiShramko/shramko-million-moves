// A drone that is steered with keys or fingers does not run into a wall: it gets slower before it, slides along it and stops.
// Whoever flies with the sticks of a radio decides everything alone, this file never touches that.
// It asks two things about the place: what is solid near a point, and where the earth rises like a wall (dist and hill of solid.js), so it holds in every world.
// how early: the drone answers LATE seconds after the wish, a big one later, and loses SLOW m/s in a second; between it and the wall stays ROOM
const LATE = 0.4,
  SLOW = 5,
  ROOM = 0.3,
  FAR = 34,
  UP = 8;
// the speed from which it still stops within d metres
const allowed = (d, late) => {
  d -= ROOM;
  return d <= 0 ? 0 : Math.sqrt(SLOW * SLOW * late * late + 2 * SLOW * d) - SLOW * late;
};
const reach = (v, late) => ROOM + v * late + (v * v) / (2 * SLOW);
// how much room is above, 14 m at most. What touches the drone from below or from the side is no roof: the ground it stands on, the wall it flies along
const above = (space, pos, size) => {
  const ball = 0.18 + size * 1.3,
    off = new Set();
  for (let t = 0, i = 0; t < 14 && i < 90; i++) {
    const d = space.dist(pos[0], pos[1] + t, pos[2], off);
    if (d >= ball) {
      t += Math.max(0.1, d - ball * 0.8);
      continue;
    }
    const what = space.hit.b;
    if (space.normal(pos[0], pos[1] + t, pos[2]).y < -0.3) return t;
    off.add(what);
  }
  return 14;
};
// wish: { forward, strafe, turn, lift } from -1 to 1; pos and vel in the world; aim: where forward is, in degrees; top: metres a second of a full wish; size: from the middle of the drone to its outermost point
function careful(space, pos, vel, wish, aim, top, size) {
  const ball = 0.18 + size * 1.3,
    late = LATE + size * 0.6,
    a = (aim * Math.PI) / 180,
    s = Math.sin(a),
    c = Math.cos(a),
    n = Math.max(1, Math.hypot(wish.forward, wish.strafe)),
    f = (wish.forward / n) * top,
    r = (wish.strafe / n) * top;
  let x = f * s + r * c,
    z = -f * c + r * s,
    hit = null;
  // the first wall on the way (vx, vz): how far it is and which way is out of it. What one flies along, and a floor or a ceiling close by, is in nobody's way and is left out
  const look = (vx, vz, v, far) => {
    const dx = vx / v,
      dz = vz / v,
      off = new Set([null]);
    for (let t = 0, i = 0; t < far && i < 90; i++) {
      const X = pos[0] + dx * t,
        Z = pos[2] + dz * t,
        d = space.dist(X, pos[1], Z, off),
        g = space.hill(X, pos[1], Z);
      if (g && g.d < ball) {
        const l = Math.hypot(g.x, g.z);
        if (l > 0.4 && dx * g.x + dz * g.z < -0.02) return { d: t, x: g.x / l, z: g.z / l, hill: true };
      }
      if (d >= ball) {
        t += Math.max(0.1, Math.min(d, g ? Math.max(g.d, 0.3 + ball * 0.8) : d) - ball * 0.8);
        continue;
      }
      const box = space.hit.b,
        m = space.normal(X, pos[1], Z),
        l = Math.hypot(m.x, m.z);
      if (l > 0.4 && dx * m.x + dz * m.z < -0.02) return { d: t, x: m.x / l, z: m.z / l };
      off.add(box);
    }
    return null;
  };
  // takes from the wish what goes too fast into that wall, and gives back what is left of (vx, vz) along it: a corner has two walls
  const wall = (vx, vz) => {
    const v = Math.hypot(vx, vz),
      w = v < 0.3 ? null : look(vx, vz, v, Math.min(FAR, reach(v, late) + 0.5));
    if (!w) return null;
    const into = -(vx * w.x + vz * w.z);
    if (into <= 0.05) return null;
    const over = into - allowed((w.d * into) / v, late);
    if (over > 0) {
      x += w.x * over;
      z += w.z * over;
      hit = { d: (w.d * into) / v, x: w.x, z: w.z, hill: !!w.hill };
    }
    return [vx + w.x * into, vz + w.z * into];
  };
  const slide = wall(vel[0], vel[2]);
  if (slide) wall(slide[0], slide[1]);
  if (wall(x, z)) wall(x, z);
  const k = Math.min(1, top / Math.max(1e-6, Math.hypot(x, z)));
  x *= k;
  z *= k;
  let lift = wish.lift;
  if (lift > 0 || vel[1] > 0.5) {
    const d = above(space, pos, size);
    if (d < 14) lift = Math.min(lift, allowed(d, late) / UP);
  }
  return hit || lift !== wish.lift
    ? {
        forward: (x * s - z * c) / top,
        strafe: (x * c + z * s) / top,
        turn: wish.turn,
        lift,
        near: hit, // the wall that it was held back from: how many metres to it, the way out of it, and is it a hill
        roof: wish.lift > 0.2 && lift < 0.1,
      }
    : wish;
}
export { careful, above };
