// Checks that a setting of the drone does what its words say: every one of them is changed as a pilot changes it (pilot.js), the numbers go into the
// real flight model, and the same hands fly twice, once with little of it and once with much. What a setting does on the page (the brake, the way back
// after a crash, what is seen and heard) is looked at in a real browser: living/tools/browser/settings.mjs.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  { MMPilot } = require('../../client/pilot.js'),
  CLIENT = path.join(__dirname, '..', '..', 'client');

let G = null;
function simulator() {
  if (G) return G;
  const w = { console, performance, navigator: {} };
  w.window = w.self = w.globalThis = w;
  vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
  return (G = w.GSFPV);
}

// A drone in the air over flat ground with the motors on, going up a little. values: the settings; o.wall: a wall across, nine metres to the north.
// fly(seconds, sticks): the sticks of a radio from -1 to 1, up -1 is no throttle at all
function drone(values, o = {}) {
  simulator();
  const I = G.S,
    set = { drone: o.drone || 'five', speed: 'normal', mode: 'angle', sticks: 2 },
    P = MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} }),
    solid = new M.Space();
  solid.ground = () => 0;
  if (o.wall) solid.put('wall', [M.box(0, 200, -10, 60, 100, 1)]);
  for (const [id, v] of Object.entries(values)) assert(P.put(id, v), `${id} does not take ${JSON.stringify(v)}`);
  const par = G.compileParams(G.drones[set.drone], P.overrides()),
    sim = new G.Sim(par, solid),
    s = sim.s,
    ch = new Float32Array(8),
    x = { s, sim, par, I, hold: G.hoverSolve(par).stick * 2 - 1 };
  sim.respawn(0, 200, 0, 0, { soc: 1, platform: true, platformR: 0.8, keepArmed: true });
  const said = (sticks, arm) => {
    ch.set([
      sticks.roll || 0,
      sticks.pitch || 0,
      sticks.up ?? -1,
      sticks.yaw || 0,
      arm,
      G.MODE_CHANNEL[o.mode || 'angle'],
    ]);
    sim.setChannels(ch);
  };
  x.fly = (seconds, sticks = {}, see) => {
    said(sticks, 1);
    for (let i = 0; i < seconds * 1000; i++) {
      s[I.soc] = 1;
      sim.step();
      if (see) see(s);
    }
    return x;
  };
  x.roll = () => G.attitude(s).roll;
  // the switch goes from off to on, as the model wants it, with the throttle at the bottom
  said({}, -1);
  sim.step();
  x.fly(0.3);
  assert(sim.armed, 'the motors do not run');
  return x;
}
const rising = (values, o) => {
  const x = drone(values, o);
  return x.fly(0.6, { up: Math.min(1, x.hold + 0.3) });
};
// how much stronger the second one is than the first, at least: a setting that is only a little felt is no setting
const more = (a, b, times, or) => assert(b > a * times, `${or}: ${a.toFixed(3)} and ${b.toFixed(3)}`);

async function pure(test) {
  await test('settings: level and horizon: the more strength, the sooner the drone is at the angle of the stick and level again', () => {
    const lean = (v) => rising({ 'level.strength': v }).fly(0.12, { up: 0.2, roll: 1 }).roll();
    more(lean(20), lean(120), 1.5, 'level.strength is not felt');
    const left = (v) => {
      const x = rising({ 'level.horizonStrength': v }, { mode: 'horizon' }).fly(0.12, { up: 0.2, roll: 0.6 }),
        a = x.roll();
      return x.fly(0.25, { up: 0.2 }).roll() / a;
    };
    more(left(150), left(20), 1.5, 'level.horizonStrength is not felt');
  });

  await test('settings: the curve of the throttle, the inertia of the motors and their idle speed are felt in the hands', () => {
    // with much expo the same stick over the middle gives less
    const up = (v) => rising(v).fly(0.6, { up: 0.7 }).s[4];
    more(up({ 'tune.throttle': { mid: 50, expo: 80 } }), up({}), 1.1, 'tune.throttle is not felt');
    const punch = (v) => {
      const x = rising({ 'physics.tauMs': v }),
        was = x.s[4];
      return x.fly(0.1, { up: 1 }).s[4] - was;
    };
    more(punch(80), punch(8), 1.4, 'physics.tauMs: slow motors do not push later');
    const idle = (v) => {
      const s = drone({ 'physics.idlePct': v }).fly(0.5).s;
      return (s[13] + s[14] + s[15] + s[16]) / 4;
    };
    more(idle(1), idle(12), 5, 'physics.idlePct: the motors do not turn faster at the bottom of the throttle');
    const jerk = (v) => Math.abs(rising({ 'physics.propInertia': v }).fly(0.03, { up: 0.1, yaw: 1 }).s[11]);
    more(jerk(0), jerk(3), 2, 'physics.propInertia: heavy propellers do not turn the drone by their own swing');
  });

  await test('settings: the air: ducts slow it down, its own wash shakes it on the way down', () => {
    const fast = (v) => {
      const s = rising({ 'physics.ductDrag': v }).fly(3, { up: 0.1, pitch: 1 }).s;
      return Math.hypot(s[3], s[5]);
    };
    more(fast(1.5), fast(0), 1.1, 'physics.ductDrag is not felt');
    const shake = (v) => {
      const x = rising({ 'physics.propWash': v });
      let most = 0;
      x.s[4] = 0;
      x.fly(1.5, { up: x.hold - 0.12 }).fly(1, { up: x.hold - 0.02 }, (s) => {
        most = Math.max(most, Math.hypot(s[10], s[12]));
      });
      return most;
    };
    assert(shake(0) < 0.01, 'without wash it still shakes');
    assert(shake(2) > 0.05, 'physics.propWash is not felt: ' + shake(2));
  });

  await test('settings: on another world the thrust is honest, or as strong for its weight as at home, or holds the height in the middle', () => {
    const mars = (mode) => ({ 'physics.gravity': 3.72, 'physics.gravityMode': mode }),
      push = (v) => {
        const x = rising(v),
          was = x.s[4];
        return x.fly(0.5, { up: 1 }).s[4] - was;
      };
    more(
      push(mars('same-twr')),
      push(mars('honest')),
      1.5,
      'the same motors do not push harder where everything is light',
    );
    const middle = (mode) => Math.abs(drone(mars(mode)).fly(2, { up: 0 }).s[4]);
    assert(
      middle('auto-throttle') < 0.3,
      'the middle of the stick does not hold the height: ' + middle('auto-throttle'),
    );
    assert(middle('honest') > 5, 'the middle holds the height without being asked');
  });

  await test('settings: from which speed a wall and the ground break the drone', () => {
    const hit = (id, v, wall) => {
      const x = rising({ [id]: v }, { wall });
      x.s[3] = x.s[4] = x.s[5] = 0;
      if (wall) {
        x.s[2] = -9;
        x.s[5] = -4;
      } else {
        x.s[1] = 0.4;
        x.s[4] = -4;
      }
      return x.fly(0.3, { up: -0.6 }).sim.crashed;
    };
    for (const [id, wall] of [
      ['physics.vCrash', true],
      ['physics.vCrashGround', false],
    ]) {
      const { min, max } = MMPilot({ G: simulator(), S: {}, set: { drone: 'five' }, keep() {} }).D[id];
      assert(min < 4 && max > 4, id);
      assert.equal(hit(id, min, wall), true, `${id} ${min}: four metres a second do not break it`);
      assert.equal(hit(id, max, wall), false, `${id} ${max}: four metres a second break it`);
    }
  });

  await test('settings: a heavy camera makes the big drone heavy', () => {
    const [none, much] = ['none', 'bmpcc6kpro'].map((v) => rising({ 'drone.payload': v }, { drone: 'taurusx8' }));
    more(none.par.mass, much.par.mass, 1.5, 'drone.payload weighs nothing');
    more(none.hold + 1, much.hold + 1, 1.2, 'it needs no more throttle');
    more(much.fly(0.5, { up: 1 }).s[4], none.fly(0.5, { up: 1 }).s[4], 1.3, 'it climbs as fast as without');
  });

  await test('settings: the own wind blows from where the pilot says, as strong as he says, and its gusts come and go', () => {
    const blown = (v) => {
      const x = rising(v),
        a = [x.s[0], x.s[2]],
        side = [];
      x.fly(6, { up: x.hold }, (s) => side.push(s[3]));
      const late = side.slice(2000);
      return { x: x.s[0] - a[0], z: x.s[2] - a[1], wild: Math.max(...late) - Math.min(...late) };
    };
    const wind = (from, speed, gust) =>
        blown({ 'wind.mode': 'custom', 'wind.fromDeg': from, 'wind.speed': speed, 'wind.gust': gust }),
      calm = blown({ 'wind.fromDeg': 90, 'wind.speed': 8 }),
      north = wind(0, 8, 0),
      east = wind(90, 8, 0),
      little = wind(90, 3, 0),
      gusts = wind(90, 8, 8);
    assert(Math.hypot(calm.x, calm.z) < 1, 'wind.mode is off and it is blown away');
    assert(
      north.z > 20 && Math.abs(north.x) < 5,
      'wind.fromDeg 0: the north wind does not blow to the south: ' + JSON.stringify(north),
    );
    assert(
      east.x < -20 && Math.abs(east.z) < 5,
      'wind.fromDeg 90: the east wind does not blow to the west: ' + JSON.stringify(east),
    );
    more(-little.x, -east.x, 2, 'wind.speed is not felt');
    more(east.wild, gusts.wild, 2, 'wind.gust is not felt');
  });
}
module.exports = { pure };
