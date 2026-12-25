// Checks of a radio in the hands of a pilot: which mode the drone flies and who says so, and where its camera looks. The real sticks, the real drone
// and the real simulator, with the DJI remote as the simulator knows it.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  Brake = require('../../client/brake.js'),
  { MMPilot } = require('../../client/pilot.js'),
  { inside, CLIENT } = require('./module.js');

const RAD = Math.PI / 180,
  N = 1 << 6, // the mode switch of the DJI remote: N is where it rests, S is the middle, M the other end
  S = 0,
  SPORT = 1 << 7;

const field = () => {
  const solid = new M.Space();
  solid.ground = () => 0;
  return {
    id: 'p1',
    size: { x0: -5000, z0: -5000, x1: 5000, z1: 5000, low: 0, high: 5000 },
    solid,
    ground: solid.ground,
    water: null,
    nature: null,
  };
};

// a drone in the air and a radio on the cable. dji: the remote with its switch; else a gamepad, whose throttle springs back too
function flight(set = {}, dji = true) {
  const w = vm.createContext({ console, performance, navigator: {} }),
    nothing = () => {};
  w.window = w.self = w;
  vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
  const G = w.GSFPV,
    x = { now: 5000, said: [], G, set };
  Object.assign(set, { drone: 'five', speed: 'normal', mode: 'angle', sticks: 2, by: 'radio', ...set });
  const ticks = [],
    box = vm.createContext({
      console,
      setInterval: (f) => ticks.push(f),
      clearInterval: nothing,
      addEventListener: nothing,
    });
  Object.assign(box, { performance: { now: () => x.now }, document: { visibilityState: 'visible' } });
  const P = MMPilot({ G, S: { fkSpace: 'Space' }, set, keep: () => x.kept++ }),
    cfg = { brake: true, lag: { video: 0, control: 0 }, drain: false, mouse: 1, flip: false, tilt: {} },
    seat = { ride: null, like: null },
    Nature = inside('nature.js', box),
    Mode = inside('mode.js', box, { G, P, set });
  for (const id of ['camera.uptiltDeg', 'camera.levelDeg', 'camera.handsDeg']) cfg.tilt[id] = P.get(id);
  const Sticks = inside('sticks.js', box, {
    flying: true,
    paused: false,
    st: 'fly',
    G,
    P,
    keep: nothing,
    X: null,
    how: nothing,
    big: nothing,
    mode: Mode.mode,
    switched: Mode.switched,
    cfg,
    seat,
    set,
    $: () => ({ hidden: true }),
    S: {},
  });
  const Drone = inside('drone.js', box, {
    MMBrake: Brake,
    G,
    P,
    R: { ...Sticks, flight: () => Sticks.centre.resetFlight() },
    cfg,
    Nature,
    RAD,
    set,
  });
  const key = dji ? '2ca3:1021' : 'pad',
    stick = (index) => ({ index, center: 0, min: -1, max: 1, invert: false }),
    m = G.recognise({
      path: 'hid',
      vendorId: 0x2ca3,
      productId: 0x1021,
      axisUsages: [0x30, 0x31, 0x32, 0x33, 0x34],
      logical: Array(5).fill([-660, 660]),
      axisCount: 5,
      buttonCount: 8,
      edgeTxLayout: false,
    }),
    prof = dji
      ? G.knownProfile(m, key, 'DJI')
      : {
          deviceKey: key,
          mode: 2,
          deadband: 0,
          axes: { roll: stick(0), pitch: stick(1), throttle: stick(2), yaw: stick(3) },
          arm: { kind: 'button', bit: 0, toggle: true },
          throttleStyle: 'centred',
        };
  assert(prof, 'the simulator knows this remote');
  // another page of the same pilot: the radio is there again, and nobody remembers more than the settings
  Sticks.rc.dev = { kind: dji ? 'hid' : 'gamepad', key, name: 'DJI', prof, src: { pollNow: nothing } };
  set.profiles[key] = prof;
  Sticks.reset();
  seat.ride = Drone.make({ like: 'five' }, field());
  seat.ride.put(0, 300, 0, 0);
  // so many seconds with these sticks and this switch, a frame of the radio and a picture sixty times a second
  x.fly = (seconds, sticks, buttons = N, see) => {
    for (let i = 0; i < seconds * 60; i++) {
      x.now += 1000 / 60;
      Sticks.heard({ t: x.now, axes: [sticks.roll || 0, sticks.pitch || 0, sticks.up || 0, 0, 0, 0, 0, 0], buttons });
      for (const f of ticks) f();
      Sticks.step(x.now);
      seat.ride.step({ raw: Sticks.forDrone(seat.ride) }, 1 / 60, x.now);
      if (see) see(seat.ride);
    }
  };
  // motors on: in level a push of the throttle does it, in acro the stick goes to the bottom first
  x.start = (buttons = N) => {
    x.fly(0.2, {}, buttons);
    x.fly(0.3, { up: -1 }, buttons);
    x.fly(0.5, { up: 0.6 }, buttons);
    x.fly(0.2, {}, buttons);
    assert(seat.ride.on, 'the motors run');
  };
  return Object.assign(x, { ride: seat.ride, Sticks, Mode, P, cfg, seat });
}

// full roll for a second: how far over it goes at most, 180 is on its back
function over(x, buttons) {
  let most = 0;
  x.fly(1, { roll: 1 }, buttons, (r) => {
    const s = r.sim.s,
      up = 1 - 2 * (s[7] * s[7] + s[9] * s[9]);
    most = Math.max(most, Math.acos(Math.max(-1, Math.min(1, up))) / RAD);
  });
  return Math.round(most);
}

async function pure(test) {
  await test('radio: acro chosen on the screen is acro in the air, also when the switch of the remote rests somewhere else', () => {
    for (const dji of [true, false]) {
      const x = flight({}, dji),
        rest = dji ? N : 0,
        who = dji ? 'the DJI remote' : 'a gamepad';
      x.start(rest);
      const held = over(x, rest);
      assert(held > 15 && held < 80, `${who}: level holds its angle: ${held}`);
      assert.equal(x.ride.mode, 'angle');
      x.Mode.choose('acro');
      x.ride.put(0, 300, 0, 0);
      x.fly(0.1, {}, rest);
      assert.equal(x.ride.mode, 'acro', `${who}: the model is told what was chosen`);
      assert(over(x, rest) > 150, `${who}: acro goes over: ${over(x, rest)}`);
    }
  });

  await test('radio: who holds the throttle down before the start, as one starts a DJI drone, still takes off with it', () => {
    const x = flight({}),
      stick = (up, s) => x.fly(s, { up }, N);
    x.ride.put(0, 1, 0, 0);
    x.fly(0.1, {}, N);
    stick(-1, 1.5);
    stick(0, 0.5);
    assert.equal(x.Sticks.centred(), true, 'its throttle springs back, however long somebody holds it down');
    stick(0.8, 1);
    assert.equal(x.ride.on, true, 'the motors run');
    assert(x.ride.at.y > 1.5, 'and it is in the air: ' + x.ride.at.y);
  });

  await test('radio: the last one who spoke sets the mode, the screen or the switch, and nobody else changes it', () => {
    const set = {},
      x = flight(set),
      is = (m, why) => assert.deepEqual([x.ride.mode, x.Mode.mode()], [m, m], why),
      wait = (buttons, seconds = 0.3) => x.fly(seconds, {}, buttons);
    x.Mode.choose('acro');
    wait(N);
    is('angle', 'a radio that is new here says where its switch stands');
    x.Mode.choose('acro');
    wait(N, 3);
    is('acro', 'chosen on the screen afterwards: it stays, the switch rests');
    wait(SPORT);
    is('acro', 'the switch says the same');
    wait(S);
    is('horizon', 'a flip is heard');
    x.Mode.next();
    wait(S, 1);
    is('acro', 'the key goes one further, and the switch rests');
    wait(N);
    is('angle', 'the next flip is heard again');
    wait(S, 0.03);
    wait(SPORT, 0.05);
    is('angle', 'on its way it passes the middle, nobody hears that');
    wait(SPORT);
    is('acro', 'where it stays it is heard');
    x.Mode.choose('horizon');
    wait(SPORT);
    const later = flight({ ...JSON.parse(JSON.stringify(set)) });
    later.fly(1, {}, SPORT);
    assert.equal(later.ride.mode, 'horizon', 'the page was opened anew: the choice on the screen holds');
    const flipped = flight({ ...JSON.parse(JSON.stringify(set)) });
    flipped.fly(1, {}, N);
    assert.equal(flipped.ride.mode, 'angle', 'flipped while the page was closed: that is a flip too');
    const other = flight({ ...JSON.parse(JSON.stringify(set)) }, false);
    other.fly(1, {}, 0);
    assert.equal(other.ride.mode, 'horizon', 'a gamepad without such a switch says nothing');
  });

  await test('radio: the camera stands at the angle that is shown, one for acro and one for level, and each drone keeps its own', () => {
    const x = flight({}, false),
      see = () => {
        x.fly(0.1, {}, 0);
        const e = x.ride.eye;
        assert.equal(e.tilt, x.ride.tilt, 'what is shown is what the camera does');
        return e.tilt;
      };
    assert.equal(see(), 12, 'level: a little');
    x.Mode.choose('acro');
    assert.equal(see(), 30, 'acro: the angle of its sheet, also with a throttle that springs back');
    x.ride.nod(1);
    x.ride.nod(1);
    assert.equal(see(), 32);
    for (let i = 0; i < 60; i++) x.ride.nod(1);
    assert.equal(see(), 50, 'and there it ends');
    x.Mode.choose('angle');
    assert.equal(see(), 12, 'level has its own');
    x.ride.nod(-1);
    assert.equal(see(), 11);
    assert.deepEqual(x.set.per, { five: { 'camera.uptiltDeg': 50, 'camera.levelDeg': 11 } });
    x.set.drone = 'race';
    assert.equal(x.P.get('camera.uptiltDeg'), 35, 'another drone has its own');
    x.set.drone = 'five';
    x.set.by = 'keys';
    assert.equal(x.ride.eye.turn[0], 0, 'with keys the camera hangs in a gimbal');
    x.ride.nod(-1);
    assert.equal(x.ride.eye.turn[0], -1);
    x.ride.aim(0, 40);
    const mouse = x.ride.eye.turn[0];
    assert(mouse < -2, 'the mouse goes on from there: ' + mouse);
    assert.equal(x.ride.tilt, mouse);
    x.ride.put(0, 300, 0, 0);
    assert.equal(x.ride.eye.turn[0], -1, 'a new start begins with the angle that was chosen');
  });
}
module.exports = { pure, flight, over, N, S, SPORT };
