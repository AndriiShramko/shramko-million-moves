// The drone as a vehicle of the cockpit (docs/cockpit.md, section 2): how it is made from the settings and the nature of the place, how it flies with
// keys, fingers or the raw channels of a radio, how it breaks and gets stuck. How a drone moves comes from the simulator ShramkoGSFPV.
import * as MMBrake from './brake.js';
import { G, P, R } from './engine.js';
import { cfg } from './instruments.js';
import * as Nature from './nature.js';
import { RAD, set } from './seat.js';
import { SOFT } from './spot.js';

const MOST = 66, // m/s: whatever somebody sets, nobody gets faster here than the server believes a drone to be
  BEFORE = 2.5; // metres: whoever stands that near to the wall that held him back sees nothing but the wall

const TONE = {
  whoop: 420,
  cine: 300,
  five: 190,
  race: 220,
  air65: 430,
  air65champ: 440,
  air65iichamp: 440,
  pavopico: 370,
  pavo20pro2: 320,
  pavo20pro24s: 330,
  taurusx8: 95,
};

// changes when the drone of now is no longer the one that the pilot has set, or that this place wants
function mark(place) {
  const o = P.overrides();
  delete o.fovDeg;
  return set.drone + JSON.stringify(Nature.over(o, place.nature)) + ((place.nature && place.nature.air) ?? '');
}

// Keys and fingers: wishes become the sticks of the simulator, with the brake before a wall in between
function keys(sim, space, par, at) {
  const s = sim.s,
    easy = new G.GameAssist(),
    arm = new G.AutoArm(),
    gc = new G.GroundCache(),
    ch8 = new Float32Array(8),
    low = () => gc.ask(performance.now(), () => G.groundClearance(space, s, par));
  let was = false,
    speed = '',
    top = 8,
    wall = null; // what the brake has held it back from last, and where that was

  // how many metres a second a whole wish means: the simulator is asked, its numbers stay there
  function pace() {
    if (speed === set.speed) return top;
    const g = new G.GameAssist();
    g.speed = speed = set.speed;
    g.update({ forward: 1, strafe: 0, turn: 0, lift: 0 }, { p: par, s, groundM: null }, 0);
    return (top = g.goal.forward);
  }

  // does it stand before the wall that the brake has held it back from? Also when the key is up again: who lets go at once sees the same wall
  function stands(now, k, aim) {
    const s1 = Math.sin(aim * RAD),
      c1 = Math.cos(aim * RAD);
    if (wall && (k.forward * s1 + k.strafe * c1) * wall.x + (k.strafe * s1 - k.forward * c1) * wall.z > 0.1)
      wall = null; // away from it
    if (!wall || now - wall.now > 1500 || Math.hypot(s[3], s[4], s[5]) > 1.2 || Math.abs(at.y - wall.at[1]) > 1)
      return false;
    return wall.d + (at.x - wall.at[0]) * wall.x + (at.z - wall.at[2]) * wall.z < BEFORE;
  }

  // who flies with keys or fingers does not run into a wall (brake.js); as soon as it stands before one the picture says how one gets over it
  function careful(k, now) {
    const aim = easy.aimYawDeg === null ? heading(s) : easy.aimYawDeg,
      r = MMBrake.careful(space, [at.x, at.y, at.z], [s[3], s[4], s[5]], k, aim, pace(), par.boundRadius);
    if (r.near) wall = { ...r.near, now, at: [at.x, at.y, at.z] };
    K.wallAt = stands(now, k, aim) ? K.wallAt || now : 0;
    K.roofAt = r.roof ? K.roofAt || now : 0;
    return r;
  }

  const K = {
    easy,
    arm,
    low,
    wallAt: 0,
    roofAt: 0,
    get hill() {
      return !!wall && wall.hill;
    },
    reset() {
      easy.reset();
      arm.reset();
      gc.reset();
      was = false;
      K.wallAt = K.roofAt = 0;
      wall = null;
    },
    step(k, dt, now) {
      if (k.lift > 0 || k.forward || k.strafe) arm.request();
      if (cfg.brake && was) k = careful(k, now);
      const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now }),
        go = !a.holdLow && !sim.crashed,
        sense = { p: par, s, groundM: low() };
      if (go && !was) easy.liftoff(sense);
      was = go;
      const o = easy.update(k, sense, dt, go);
      if (easy.landed) arm.stop();
      ch8[0] = o.roll;
      ch8[1] = o.pitch;
      ch8[2] = (go ? o.throttle : 0) * 2 - 1;
      ch8[3] = o.yaw;
      ch8[4] = a.arm;
      ch8[5] = 1;
      sim.setChannels(ch8);
    },
  };
  return K;
}

const heading = (s) => G.attitude(s).yaw,
  flown = (sim) => G.modeFromChannel(sim.ch[5]); // acro, horizon or angle: what the model is told, whoever chose it

// the sky has a soft lid and the land a soft edge
function edge(s, z, dt) {
  if (s[1] > z.high) s[4] -= (s[1] - z.high) * dt * 3;
  for (const [i, v, a, b] of [
    [0, 3, z.x0, z.x1],
    [2, 5, z.z0, z.z1],
  ]) {
    if (s[i] < a + SOFT) s[v] += (a + SOFT - s[i]) * dt * 12;
    if (s[i] > b - SOFT) s[v] -= (s[i] - b + SOFT) * dt * 12;
  }
}

function slower(s, v, dt) {
  if (v <= MOST) return;
  const k = 1 - (1 - MOST / v) * Math.min(1, dt * 8);
  s[3] *= k;
  s[4] *= k;
  s[5] *= k;
}

// lying on its back without moving, or pressed against something with the motors on
function trap(sim, par) {
  const s = sim.s;
  let onBack = 0,
    wedged = 0;
  return {
    reset() {
      onBack = wedged = 0;
    },
    holds(now, v) {
      const up = 1 - 2 * (s[7] * s[7] + s[9] * s[9]),
        still = v < 0.2 && Math.hypot(s[10], s[11], s[12]) < 1;
      onBack = up < 0.3 && still ? onBack || now : 0;
      wedged =
        sim.armed && v < 0.1 && sim.ch[2] * 0.5 + 0.5 > Math.sqrt(par.gravity / 9.81 / par.twr) + 0.15
          ? wedged || now
          : 0;
      return (onBack && now - onBack > 1500) || (wedged && now - wedged > 3000);
    },
  };
}

// whoever falls into water is broken
function drowned(s, place) {
  const h = place.water ? place.water(s[0], s[2]) : null;
  if (h === null || s[1] >= h) return false;
  s[G.S.crashed] = 1;
  s[G.S.armed] = 0;
  return true;
}

// The time of the model. The clock and the runner of the simulator: every word of the sticks reaches the model at the moment it was said, not with the next
// picture; after a slow picture up to a quarter of a second is flown again, and what is longer is left out
function time(sim) {
  const run = new G.Runner(sim, null),
    clock = new G.SimClock(),
    said = new Float32Array(8); // the last word that is on its way or there
  let was = null, // the picture before, by the clock of the page; nothing: it was just put here
    heard = false;
  return {
    run,
    fresh() {
      was = null;
      heard = false;
    },
    // a word of the sticks with its own time
    hear(ch, t) {
      if (was === null || clock.paused) return;
      said.set(ch);
      heard = true;
      clock.push(ch, t);
    },
    // the next picture begins: the time of a pause is none for the drone
    open(now, dt) {
      if (was === null) {
        was = now - dt * 1000;
        clock.restart(was - sim.tick);
      }
      clock.pause(false, now);
    },
    // how the sticks stand now. What came with a time of its own is not said twice; anything else holds since the picture before
    stand(ch) {
      if (heard && said.every((v, i) => v === ch[i])) return;
      said.set(ch);
      heard = true;
      clock.push(ch, was);
    },
    advance(now, late) {
      clock.delayMs = late;
      clock.advance(run, now);
      was = now;
    },
    still(now) {
      if (was !== null) clock.pause(true, now);
    },
  };
}

// The camera of a drone is screwed on at an angle when one flies with a radio, else it hangs in a gimbal and looks where the pilot looks. Three
// ways to fly, three angles, each a setting of its own for this drone: nothing changes them in silence
const lens = (mode) =>
  set.by !== 'radio' ? 'camera.handsDeg' : mode === 'acro' ? 'camera.uptiltDeg' : 'camera.levelDeg';

function camera(sim, par, easy) {
  const s = sim.s,
    late = new G.PoseDelay(),
    eye = { fov: 104, p: null, o: null, high: 0.05, q: null, tilt: 0, turn: null, back: 2.6, up: 1.08, look: 0.2 };
  let hung = null; // the angle of the gimbal that was chosen: a new one is taken at once, the mouse goes on from there
  return {
    late,
    // how far it looks up, in degrees, as the mark on the screen says it
    get tilt() {
      return set.by === 'radio' ? cfg.tilt[lens(flown(sim))] : easy.gimbalDeg;
    },
    fresh() {
      hung = null;
    },
    // so much further up from now on
    nod(by) {
      const id = lens(flown(sim));
      P.put(id, Math.round(this.tilt) + by);
      cfg.tilt[id] = P.get(id);
      hung = null;
    },
    look() {
      const raw = set.by === 'radio',
        old = cfg.lag.video && raw ? late.poseAt((sim.tick - cfg.lag.video) * 1000) : null,
        hang = cfg.tilt['camera.handsDeg'];
      if (hang !== hung) easy.look(0, (hung = hang) - easy.gimbalDeg);
      eye.fov = raw ? par.cameraFovDeg : 104;
      eye.p = old ? old.pos : [s[0], s[1], s[2]];
      eye.o = old ? old.quat : [s[6], s[7], s[8], s[9]];
      if (raw) {
        eye.q = eye.o;
        eye.tilt = cfg.tilt[lens(flown(sim))];
      } else {
        const roll = G.attitude(s).roll * (sim.crashed ? 1 : 0.3);
        eye.q = null;
        eye.turn = [easy.gimbalDeg, easy.aimYawDeg === null ? heading(s) : easy.aimYawDeg, roll];
      }
      eye.look = 0.2 + easy.gimbalDeg * 0.05;
      return eye;
    },
  };
}

// o.like: which drone; place: where it flies
function make(o, place) {
  const par = Nature.thin(
      G.compileParams(G.drones[o.like] || G.drones.five, Nature.over(P.overrides(), place.nature)),
      place.nature,
    ),
    sim = new G.Sim(par, place.solid),
    s = sim.s,
    at = { x: 0, y: 0, z: 0, q: [1, 0, 0, 0], v: [0, 0, 0], yaw: 0 },
    wish = keys(sim, place.solid, par, at),
    { easy, arm, low } = wish,
    lensOf = camera(sim, par, easy),
    { late, look } = lensOf,
    stuck = trap(sim, par),
    flow = time(sim);
  let broken = false;
  flow.run.onStep = () => {
    if (cfg.lag.video > 0 && set.by === 'radio') late.record(sim);
  };

  function tell() {
    at.x = s[0];
    at.y = s[1];
    at.z = s[2];
    at.q = [s[6], s[7], s[8], s[9]];
    at.v = [s[3], s[4], s[5]];
    at.yaw = heading(s) * RAD;
    return at;
  }

  const X = {
    kind: 'air',
    like: o.like,
    most: MOST,
    fits: null, // every group of the settings was made for it
    look: { ride: 'drone', color: '#ffd23f' },
    scale: 1.3,
    sound: TONE[o.like] || 200,
    acts: [],
    at,
    state: 'ok',
    sim,
    par,
    easy,
    arm,
    low,
    get wallAt() {
      return wish.wallAt;
    },
    get roofAt() {
      return wish.roofAt;
    },
    // what it stands before is no wall but the ground that rises
    get hill() {
      return wish.hill;
    },
    // put into the air, it stands there with its motors on until the throttle lifts it
    get waits() {
      return sim.armed && s[G.S.platOn] > 0 && Math.hypot(s[3], s[4], s[5]) < 0.2;
    },
    get eye() {
      return look();
    },
    get mode() {
      return flown(sim);
    },
    get tilt() {
      return lensOf.tilt;
    },
    nod: (by) => lensOf.nod(by),
    get on() {
      return sim.armed;
    },
    get turns() {
      return (s[13] + s[14] + s[15] + s[16]) / 4;
    },
    // the battery gets empty only for those who want that
    get charge() {
      return cfg.drain ? s[G.S.soc] : undefined;
    },
    // the mouse or a finger looks around
    aim(dx, dy) {
      const a = G.mouseToAim(dx, dy, cfg.mouse, cfg.flip);
      easy.look(a.yaw, a.pitch);
    },
    // left: how full its battery is, 0 to 1; nothing: full
    put(x, y, z, turn, left = 1) {
      // keys and fingers get a wider place to stand on in the air, a radio the one of the simulator
      const platformR = set.by === 'radio' ? undefined : 0.8;
      sim.respawn(x, y, z, turn, { soc: left, platform: true, platformR, keepArmed: true });
      sim.events.length = 0;
      wish.reset();
      lensOf.fresh();
      late.reset();
      stuck.reset();
      broken = false;
      X.state = 'ok';
      if (set.by === 'radio') R.flight();
      else arm.request();
      flow.fresh();
      return tell();
    },
    // stays where it is, on the same rest in the air as after a start, until the throttle lifts it
    wait: () => X.put(s[0], s[1], s[2], heading(s), s[G.S.soc]),
    // a word of the sticks at its own time, between two pictures (sticks.js)
    hear: flow.hear,
    // a picture of the pause: no time goes by
    still: flow.still,
    // hands: the wishes of keys and fingers, or raw, the channels of a radio
    step(hands, dt, now) {
      easy.speed = set.speed;
      if (!cfg.drain) s[G.S.soc] = 1;
      flow.open(now, dt);
      if (hands.raw) flow.stand(hands.raw);
      else wish.step(hands, dt, now);
      edge(s, place.size, dt);
      const v = Math.hypot(s[3], s[4], s[5]);
      slower(s, v, dt);
      flow.advance(now, hands.raw ? cfg.lag.control : 0);
      if (sim.events.some((e) => e.type === 'crash')) broken = true;
      if (!broken && drowned(s, place)) broken = true;
      sim.events.length = flow.run.events.length = 0;
      X.state = broken ? 'broken' : stuck.holds(now, v) ? 'stuck' : sim.armed ? 'ok' : 'off';
      return tell();
    },
  };
  return X;
}

export { make, mark };
