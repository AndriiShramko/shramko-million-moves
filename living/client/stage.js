// How the race of a player looks: the road (stage-road.js), the channel with its buoys (stage-water.js) or the tunnel of rings (stage-space.js), the start with its
// name, the coins, and what one rides there (crafts.js). What the course is, course.js builds from the data of the move; how one drives there, race.js says.
// Everything of one course hangs in one group that is counted in the size of its vehicles.
import { frames, next1 } from './arena-things.js';
import * as Course from './course.js';
import { craft, pose } from './crafts.js';
import { bright, geo, heap, lit } from './mesh.js';
import { app, race, scene } from './race-state.js';
import { ground, LH } from './stage-road.js';
import { clear } from './stage-guest.js';
import { space } from './stage-space.js';
import { water } from './stage-water.js';
import { body } from './shapes.js';
import { THREE as T } from './three.js';

const FAR = 170;
const list = new Map();

// is there room for something of the height h over this place: another floor of the same road may lie above
const over = (R, x, y, z, r) => {
  let m = 99;
  for (let i = 0; i < R.n; i++) {
    const h = R.y[i] - y;
    if (h > 1.5 && h < m && Math.hypot(R.x[i] - x, R.z[i] - z) < R.hw[i] + r) m = h;
  }
  return m;
};

// the arch over the start, with the name of the race. Where another floor lies close above there is no room for it, then only its feet stand there
function arch(z, s, name) {
  const R = z.K.main,
    o = R.at(s, 0, {}),
    w = o.hw + 0.7,
    tone = z.d.color || '#d8412f',
    g = new T.Group(),
    free = over(R, o.x, o.y, o.z, 1.5),
    sky = z.V.way === 'space',
    H = sky ? o.hw + 0.5 : 4.6,
    look = [];
  if (!sky)
    for (const q of [-1, 1])
      look.push([
        q * w,
        z.level > 0 || o.y - (z.level * LH) / z.frame.s > 1.2 ? -0.5 : (z.level * LH) / z.frame.s - o.y,
        0,
        0.5,
        H + 0.5 + (o.y - (z.level * LH) / z.frame.s > 1.2 ? 0 : o.y - (z.level * LH) / z.frame.s),
        0.5,
        '#23262e',
      ]);
  if (free > H + 2) {
    look.push([0, H, 0, 2 * w + 0.9, 1.5, 0.6, name ? tone : '#23262e']);
    if (name) look.push([0, H + 0.12, 0, 2 * w + 0.3, 1.26, 0.68, '#fff3c0', 'words', name]);
    if (!sky)
      for (let i = 0; i < 10; i++)
        look.push([-w + ((i + 0.5) * w) / 5, H - 0.36, 0, w / 5, 0.36, 0.62, i % 2 ? '#17191e' : '#ffffff']);
  }
  if (!look.length) return;
  const b = body(look);
  g.add(b);
  g.position.set(o.x, o.y, o.z);
  g.rotation.y = -o.yaw;
  z.root.add(g);
}

// ---------- one course ----------
function put(m) {
  // what the page knows before it is near: where the road lies
  const d = m.race,
    l = d.road,
    X = l.map((p) => p[0]),
    Y = l.map((p) => p[1]),
    Z = l.map((p) => p[2]),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    z0 = Math.min(...Z),
    z1 = Math.max(...Z),
    y0 = Math.min(...Y),
    z = {
      id: d.id,
      m: m.id,
      ver: d.ver,
      sig: d.sig,
      d,
      V: d.V,
      laps: d.laps,
      name: d.name,
      limit: (d.time || 0) * 1000,
      win: d.win,
      robots: d.robots,
      air: m.track,
      level: Math.floor((y0 + 0.02) / LH),
      mid: [(x0 + x1) / 2, (y0 + Math.max(...Y)) / 2, (z0 + z1) / 2],
      r: Math.max(x1 - x0, z1 - z0) / 2 + 2,
      gone: new Map(),
      yard: [],
      built: false,
      near: false,
      busy: 0,
      root: null,
      // how much higher than the road its water is drawn
      lift: 0,
      hoops: null,
    };
  // with another vehicle than that of its maker it is a place of its own that belongs to this one (race-guest.js)
  z.base = z;
  return z;
}
function draw(z) {
  z.built = true;
  const d = z.d,
    K = (z.K = Course.build(d)),
    R = K.main,
    f = (z.frame = K.frame),
    g = (z.root = new T.Group()),
    h = heap(),
    way = z.V.way;
  z.deep = K.deep;
  g.position.set(f.x, 0, f.z);
  g.scale.setScalar(f.s);
  (way === 'ground' ? ground : way === 'water' ? water : space)(z, h);
  const m = new T.Mesh(geo(h), way === 'space' ? bright : lit);
  m.castShadow = way !== 'space';
  m.receiveShadow = way !== 'space';
  g.add(m);
  arch(z, K.s0, d.name);
  if (K.line) arch(z, K.s0 + K.goal, '');
  const c = new T.CylinderGeometry(0.5, 0.5, 0.12, 16);
  c.rotateX(Math.PI / 2);
  const k = new T.Color('#e39a4f').convertSRGBToLinear();
  z.coins = new T.InstancedMesh(
    c,
    new T.MeshLambertMaterial({ color: k, emissive: k.clone().multiplyScalar(0.45) }),
    Math.max(1, K.coins.length),
  );
  z.coins.count = 0;
  z.coins.frustumCulled = false;
  g.add(z.coins);
  const S = {};
  for (const i of [0, 1, 2]) {
    const q = K.slots[i],
      v = craft(d, ['#d8412f', '#ffd23f', '#2f7dd1'][i], null);
    R.at(K.s0 - q.back, q.lat, S);
    pose(v, S.x, S.y, S.z, S.yaw, S.sl, 0, 0, 0, 0);
    g.add(v);
    z.yard.push(v);
  }
  R.at(K.s0, 0, S);
  z.door = out(z, [S.x, S.y + (way === 'space' ? S.hw + 3 : 7), S.z]);
  const x0 = Math.min(...R.x),
    x1 = Math.max(...R.x),
    z0 = Math.min(...R.z),
    z1 = Math.max(...R.z),
    size = Math.max(x1 - x0, z1 - z0);
  z.box = [x0, z0, size];
  z.eye = [(x0 + x1) / 2 + size * 0.3, Math.max(...R.y) + size * 0.55 + 8, (z0 + z1) / 2 + size * 0.75 + 8];
  z.look = [(x0 + x1) / 2, (Math.min(...R.y) + Math.max(...R.y)) / 2, (z0 + z1) / 2];
  if (z.air) {
    z.hoops = frames(z.air.gates);
    scene.add(z.hoops);
  }
  z.root.visible = false;
  scene.add(g);
  return z;
}
const out = (z, p) => [z.frame.x + p[0] * z.frame.s, p[1] * z.frame.s, z.frame.z + p[2] * z.frame.s];
function drop(z) {
  list.delete(z.id);
  z.near = false;
  if (!z.built) return;
  scene.remove(z.root);
  if (z.hoops) {
    scene.remove(z.hoops);
    z.hoops.geometry.dispose();
  }
  clear(z);
  for (const m of z.root.children) if (m.isMesh) m.geometry.dispose();
}
// the races on the land that the page has loaded. keep: somebody drives there, it stays until that one gets out
let syncAt = 0;
function sync(now, keep) {
  if (now < syncAt) return;
  syncAt = now + 400;
  const here = new Map();
  for (const c of app.CH.values()) for (const m of (c.d && c.d.moves) || []) if (m.race) here.set(m.race.id, m);
  for (const z of [...list.values()]) {
    const m = here.get(z.id);
    if (z === keep ? m && m.race.ver !== z.ver : !m || m.race.ver !== z.ver) drop(z);
  }
  for (const m of here.values()) if (!list.has(m.race.id)) list.set(m.race.id, put(m));
}

const m4 = new T.Matrix4(),
  q4 = new T.Quaternion(),
  v4 = new T.Vector3(),
  one = new T.Vector3(1, 1, 1),
  up = new T.Vector3(0, 1, 0);
let aim = null;
// before every picture. eye: who looks, flying: with the gates of the drones, goal: the gate a drone has to pass next, keep: the course where this page drives
function frame(now, seen, eye, flying, goal, keep) {
  sync(now, keep);
  let fresh = false,
    next = null;
  for (const z of [...list.values(), ...(keep && keep.root && list.get(keep.id) !== keep ? [keep] : [])]) {
    const near = z === keep || (seen(z.level) && Math.hypot(eye.x - z.mid[0], eye.z - z.mid[2]) < FAR + z.r);
    if (near && !z.built && !fresh) {
      fresh = true;
      draw(z);
    }
    z.near = near && z.built;
    if (!z.built) continue;
    z.root.visible = z.near;
    if (z.hoops) z.hoops.visible = z.near && !!flying;
    if (!z.near) continue;
    for (const v of z.yard) v.visible = now > z.busy;
    // the waves go by the clock of who swims there
    if (z.tide) z.tide.value = z === keep && race.c ? race.c.t : (now / 1000) % 3600;
    const a = now / 620,
      e = [(eye.x - z.frame.x) / z.frame.s, eye.y / z.frame.s, (eye.z - z.frame.z) / z.frame.s];
    let n = 0;
    z.K.coins.forEach((c, i) => {
      if (
        (z.gone.get(i) || 0) > now ||
        (Math.abs(c[0] - e[0]) < 3.2 && Math.abs(c[2] - e[2]) < 3.2 && Math.abs(c[1] - e[1]) < 3)
      )
        return;
      q4.setFromAxisAngle(up, a + i * 0.4);
      z.coins.setMatrixAt(n++, m4.compose(v4.set(c[0], c[1] + Math.sin(a * 1.6 + i) * 0.08, c[2]), q4, one));
    });
    z.coins.count = n;
    z.coins.instanceMatrix.needsUpdate = true;
    if (flying && goal && z.air && z.air.gates.some((q) => q.x === goal.x && q.y === goal.y && q.z === goal.z))
      next = goal;
  }
  if (next && !aim) scene.add((aim = next1()));
  if (aim && (aim.visible = !!next)) {
    const k = next.size * (1.03 + 0.03 * Math.sin(now / 160));
    aim.position.set(next.x, next.y, next.z);
    aim.rotation.y = (-next.turn * Math.PI) / 180;
    aim.scale.set(k, k, 1);
  }
}

export { draw, frame, list, out };
