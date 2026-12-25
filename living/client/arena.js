// How the Crater Ring looks: this file puts the parts together (arena-*.js: road, land, things, coins; karts.js: the cars). What it is, karting.js says.
// Everything that stands still is a handful of meshes with the colours in their corners, so that the place costs a page that only looks at the world very little.
import { gone, purse, shine1 } from './arena-coins.js';
import { crater, field, mouths, pond, water } from './arena-land.js';
import { lay } from './arena-road.js';
import { add, gl, group, HALF, K, lend, movers } from './arena-state.js';
import { frames, next1, things } from './arena-things.js';
import * as KART from './karting.js';
import { CX, CZ, LAKE } from './karting.js';
import { kart, PAINT, person, pose, robot, safe, shadow, spot1, thin, tyre } from './karts.js';
import { block, bright, col, geo, heap, lit, quad, round, tri } from './mesh.js';
import { THREE as T } from './three.js';

let built = false;
let hoops = null;
let aim = null;
// the cars that wait in the yard for somebody to sit down
const yard = [],
  YARD = ['#d8412f', '#ffd23f', '#2f7dd1', '#2a9d6f', '#b05bd0', '#ff8f3f'],
  place = (i) => [CX - 45.5 + (i % 2) * 4.4, CZ + 15 - Math.floor(i / 2) * 4.2, -Math.PI / 2 - 0.35];

function park() {
  YARD.forEach((c, i) => {
    const g = kart(c, null),
      [x, z, y] = place(i);
    pose(g, x, 0.02, z, y, 0, 0, 0, 0, 0);
    group.add(g);
    yard.push(g);
  });
}

// all that stands still, once, when somebody sees the place for the first time
function build() {
  built = true;
  const to = { road: heap(), earth: heap(), dark: heap(), shine: heap() };
  lay(to);
  crater(to.earth);
  mouths(to.earth);
  add(to.road, lit, true);
  add(to.earth, lit);
  add(to.dark, bright);
  add(to.shine, bright);
  field();
  pond();
  things();
  hoops = frames(KART.track().gates);
  aim = next1();
  group.add(hoops, aim);
  purse();
  movers.push((t) => {
    water.position.y = LAKE + 0.35 + Math.sin(t * 0.8) * 0.06;
  });
}

// ---------- the land around: the big meadow has to stay away from the crater ----------
function open(far) {
  const v = (x, z) => new T.Vector3(x, 0, z),
    e = HALF - 0.02;
  far.material.clippingPlanes = [
    new T.Plane(v(1, 0), -(CX + e)),
    new T.Plane(v(-1, 0), CX - e),
    new T.Plane(v(0, 1), -(CZ + e)),
    new T.Plane(v(0, -1), CZ - e),
  ];
  far.material.clipIntersection = true;
  gl.localClippingEnabled = true;
}

// before every picture. eye: who looks, flying: with the gates of the drones, goal: the gate that a drone has to pass next. True: the place is in sight
function frame(now, seen, eye, flying, goal) {
  const near = seen && Math.abs(eye.x - CX) < 330 && Math.abs(eye.z - CZ) < 330;
  if (near && !built) {
    build();
    park();
  }
  group.visible = near;
  if (!near) return false;
  const t = now / 1000;
  for (const f of movers) f(t);
  shine1(now, eye);
  hoops.visible = !!flying;
  const lit1 = flying && goal && KART.inside(goal.x, goal.z);
  aim.visible = !!lit1;
  if (lit1) {
    const k = goal.size * (1.03 + 0.03 * Math.sin(now / 160));
    aim.position.set(goal.x, goal.y, goal.z);
    aim.rotation.y = (-goal.turn * Math.PI) / 180;
    aim.scale.set(k, k, 1);
  }
  return true;
}

export function MMArena(o) {
  lend(o);

  // tools: what draws the courses of players as well (stage.js)
  return {
    K,
    group,
    yard,
    kart,
    pose,
    shadow,
    thin,
    frame,
    open,
    gone,
    get built() {
      return built;
    },
    tools: {
      heap,
      quad,
      tri,
      block,
      round,
      geo,
      col,
      lit,
      bright,
      kart,
      pose,
      tyre,
      spot: spot1,
      frames,
      next1,
      person,
      robot,
      PAINT,
      safe,
    },
  };
}
