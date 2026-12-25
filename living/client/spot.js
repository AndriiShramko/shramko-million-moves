// Where there is room for whoever starts or comes back: a free spot beside a point with the longest view, and the place before a gate. The place
// (docs/cockpit.md, section 1) is asked for its walls and its ground, nothing here knows which one it is.
const RAD = Math.PI / 180,
  AIR = 1.3, // metres over the ground: here a flight begins
  SEE = 40, // metres: farther nobody looks for a way
  WAY = 12, // so much of it is enough to drive off
  FLY = 25, // and so much to fly off: a drone is there in four seconds
  SOFT = 4; // metres before the end of a place: from here on a drone is led back, and whoever comes here hears that it ends

const floor = (place, x, z) => (place.ground ? place.ground(x, z) : 0);

// how far the end of the place is from here, less than nothing behind it
function brink(place, x, z) {
  const q = place.size;
  return q ? Math.min(x - q.x0, q.x1 - x, z - q.z0, q.z1 - z) : Infinity;
}

// how far one gets this way before that end leads one back: behind it stands no wall, so there one would see farthest of all
function rim(place, x, z, dx, dz) {
  const q = place.size,
    to = (at, d, lo, hi) => (Math.abs(d) < 1e-9 ? SEE : ((d > 0 ? hi - SOFT : lo + SOFT) - at) / d);
  return q ? Math.max(0, Math.min(to(x, dx, q.x0, q.x1), to(z, dz, q.z0, q.z1))) : SEE;
}

// the way that goes farthest, rather into the place than along its end, a little sooner the way one came from. go(a): how far one gets that way
function best(place, x, z, go, like) {
  const b = { turn: 0, far: 0 };
  let most = -Infinity;
  for (let a = 0; a < 360; a += 30) {
    const dx = Math.sin(a * RAD),
      dz = -Math.cos(a * RAD),
      far = Math.min(go(a), rim(place, x, z, dx, dz)),
      d =
        far +
        Math.min(SEE, brink(place, x + dx * far, z + dz * far)) +
        (like === undefined ? 0 : Math.cos((a - like) * RAD) * 12);
    if (d > most) {
      most = d;
      b.turn = a;
      b.far = far;
    }
  }
  return b;
}

// through the air
const air = (place, x, y, z, like) =>
    best(place, x, z, (a) => place.solid.ray(x, y, z, Math.sin(a * RAD), 0, -Math.cos(a * RAD), 0.5, SEE), like),
  view = (...at) => air(...at).turn;

// over the ground or the water, as wide as the vehicle: until something is in the way that is higher than its step, or the ground breaks off
function road(place, B, x, z, a) {
  const dx = Math.sin(a * RAD),
    dz = -Math.cos(a * RAD),
    level = (X, Z) => Math.max(floor(place, X, Z), (place.water && place.water(X, Z)) ?? -Infinity);
  let was = level(x, z);
  for (let d = 0; d < SEE; d += 0.5) {
    const X = x + dx * d,
      Z = z + dz * d,
      y = level(X, Z);
    if (Math.abs(y - was) > 0.7) return d;
    was = y;
    for (const k of [-0.7, 0, 0.7])
      if (!place.solid.clear(X - dz * k * B.r, y + B.step + 0.35, Z + dx * k * B.r, 0.35)) return d;
  }
  return SEE;
}

// body: of a vehicle that needs a way over the ground too, { r: half its width, step: how high it climbs }. A stone in the grass is no wall for a drone
function free(place, x, z, like, body) {
  const S = place.solid;
  let some = null;
  for (let r = 0; r < 19; r += 1.5)
    for (let a = 0; a < (r ? 10 : 1); a++) {
      const X = x + Math.cos(a * 0.628) * r,
        Z = z + Math.sin(a * 0.628) * r,
        Y = floor(place, X, Z) + AIR;
      if (brink(place, X, Z) < 0 || !S.clear(X, Y, Z, 1.1) || !S.open(X, Y, Z)) continue;
      const b = body ? best(place, X, Z, (t) => road(place, body, X, Z, t), like) : air(place, X, Y, Z, like),
        p = { x: X, y: Y, z: Z, turn: b.turn };
      if (b.far >= (body ? WAY : FLY)) return p;
      if (!some || b.far > some.far) some = { p, far: b.far };
    }
  if (some) return some.p;
  const low = floor(place, x, z);
  for (let y = low + 4; y < low + 150; y += 3)
    if (S.clear(x, y, z, 1.8) && S.open(x, y, z)) return { x, y, z, turn: view(place, x, y, z, like) };
  return { x, y: low + 150, z, turn: 0 };
}

// of these tracks the one with the longest way behind its first gate, of equal ones the first: who flies through and straight on has to get somewhere
function widest(place, tracks) {
  let t = null,
    most = WAY;
  for (const e of tracks) {
    const g = e.gates[0],
      dx = Math.sin(g.turn * RAD),
      dz = -Math.cos(g.turn * RAD),
      far = Math.min(place.solid.ray(g.x, g.y, g.z, dx, 0, dz, 0.3, SEE), rim(place, g.x, g.z, dx, dz));
    if (far > most) {
      most = far;
      t = e;
    }
  }
  return t;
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

export { brink, floor, free, gateFront, SOFT, view, widest };
