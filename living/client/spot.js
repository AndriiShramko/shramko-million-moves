// Where there is room for whoever starts or comes back: a free spot beside a point with the longest view, and the place before a gate. The place
// (docs/cockpit.md, section 1) is asked for its walls and its ground, nothing here knows which one it is.
const RAD = Math.PI / 180,
  AIR = 1.3; // metres over the ground: here a flight begins

const floor = (place, x, z) => (place.ground ? place.ground(x, z) : 0);

// the way with the longest view, a little sooner the way one came from
function view(space, x, y, z, like) {
  let best = 0,
    far = -1;
  for (let a = 0; a < 360; a += 30) {
    const t = a * RAD,
      d =
        space.ray(x, y, z, Math.sin(t), 0, -Math.cos(t), 0.5, 40) +
        (like === undefined ? 0 : Math.cos((a - like) * RAD) * 12);
    if (d > far) {
      far = d;
      best = a;
    }
  }
  return best;
}

function free(place, x, z, like) {
  const S = place.solid;
  for (let r = 0; r < 19; r += 1.5)
    for (let a = 0; a < (r ? 10 : 1); a++) {
      const X = x + Math.cos(a * 0.628) * r,
        Z = z + Math.sin(a * 0.628) * r,
        Y = floor(place, X, Z) + AIR;
      if (S.clear(X, Y, Z, 1.1) && S.open(X, Y, Z)) return { x: X, y: Y, z: Z, turn: view(S, X, Y, Z, like) };
    }
  const low = floor(place, x, z);
  for (let y = low + 4; y < low + 150; y += 3)
    if (S.clear(x, y, z, 1.8) && S.open(x, y, z)) return { x, y, z, turn: view(S, x, y, z, like) };
  return { x, y: low + 150, z, turn: 0 };
}

function gateFront(place, g) {
  const S = place.solid,
    t = g.turn * RAD,
    nx = Math.sin(t),
    nz = -Math.cos(t);
  for (const d of [8, 6.5, 5, 3.5, 2.5, 1.5]) {
    const x = g.x - nx * d,
      z = g.z - nz * d;
    if (S.clear(x, g.y, z, 0.6) && S.ray(x, g.y, z, nx, 0, nz, 0.3, d) >= d - 0.1)
      return { x, y: g.y, z, turn: g.turn };
  }
  return { x: g.x, y: g.y, z: g.z, turn: g.turn };
}

export { floor, free, gateFront, view };
