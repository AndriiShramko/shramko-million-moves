// Checks of a remote in the hands of a player: which mode the drone flies and who says so, where its camera looks, a gamepad without a set-up, and
// one remote for everything, also one that has only a wheel and a trigger. The real sticks, the real drone and the real simulator, with the DJI
// remote as the simulator knows it.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  Brake = require('../../client/brake.js'),
  { MMPilot } = require('../../client/pilot.js'),
  { inside, CLIENT } = require('./module.js'),
  F = require('../../tools/gsfpv/flights.cjs'),
  FLOWN = require('./flights.json');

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

// A drone in the air and a radio on the cable. dji: the remote with its switch; else a gamepad, whose throttle springs back too, or what prof(G)
// makes of it. pad: what the browser shows of it now
function flight(set = {}, dji = true, prof0, pad) {
  const navigator = { getGamepads: () => (pad ? [pad] : []) },
    w = vm.createContext({ console, performance, navigator }),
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
      navigator,
    });
  Object.assign(box, { performance: { now: () => x.now }, document: { visibilityState: 'visible' } });
  const P = MMPilot({ G, S: { fkSpace: 'Space' }, set, keep: () => x.kept++ }),
    cfg = { brake: true, lag: { video: 0, control: 0 }, drain: false, mouse: 1, flip: false, tilt: {} },
    seat = { ride: null, like: null },
    Nature = inside('nature.js', box),
    Mode = inside('mode.js', box, { G, P, set }),
    Wheel = inside('radio-wheel.js', box, { el: nothing, S: {} }),
    Pad = inside('radio-pad.js', box, { G });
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
    asSticks: Wheel.asSticks,
    inputs: Wheel.inputs,
    seen: Wheel.seen,
    switches: Pad.switches,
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
    SOFT: 4,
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
    prof = prof0
      ? prof0(G, box)
      : dji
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
  Sticks.rc.dev = { kind: dji ? 'hid' : 'gamepad', key, name: 'DJI', prof, src: { pollNow: nothing, index: 0 } };
  set.profiles[key] = prof;
  Sticks.reset();
  x.drone = (like) => (seat.ride = Drone.make({ like }, field()));
  x.drone('five');
  seat.ride.put(0, 300, 0, 0);
  // so many seconds with these sticks and this switch, a frame of the radio and a picture sixty times a second
  x.fly = (seconds, sticks, buttons = N, see) => {
    for (let i = 0; i < seconds * 60; i++) {
      x.now += 1000 / 60;
      const axes = sticks.axes || [sticks.roll || 0, sticks.pitch || 0, sticks.up || 0, 0, 0, 0, 0, 0];
      Sticks.heard({ t: x.now, axes, buttons });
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
  return Object.assign(x, { ride: seat.ride, Sticks, Mode, Wheel, P, cfg, seat });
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

  await test('radio: the keys of a pilot: to the start, no instruments, another work for the throttle stick, and none of them in the air by accident', () => {
    const nothing = () => {},
      x = flight({}, false, () => ({
        deviceKey: 'pad',
        mode: 2,
        deadband: 0,
        axes: Object.fromEntries(
          ['roll', 'pitch', 'throttle', 'yaw'].map((n, index) => [
            n,
            { index, center: 0, min: -1, max: 1, invert: false },
          ]),
        ),
        arm: { kind: 'button', bit: 1 },
      })),
      press = {},
      said = [],
      acts = [],
      box = vm.createContext({
        console,
        performance: { now: () => x.now },
        document: { addEventListener: nothing },
        addEventListener: (t, f) => (press[t] = f),
      }),
      { wire } = inside('hands.js', box, {
        back: nothing,
        on: true,
        pause: nothing,
        paused: false,
        restart: () => acts.push('restart'),
        resume: nothing,
        st: 'fly',
        P: x.P,
        R: {
          on: x.Sticks.on,
          act: x.Sticks.act,
          centred: x.Sticks.centred,
          tuned: () => (x.Sticks.rc.now0 = null),
          get armed() {
            return x.ride.on;
          },
        },
        keep: nothing,
        big: (t) => said.push(t),
        cfg: {},
        dress: () => acts.push('dress'),
        drive: nothing,
        stickL: {},
        stickR: {},
        nod: nothing,
        turn: nothing,
        offered: nothing,
        steer: nothing,
        accept: nothing,
        callNear: nothing,
        wheel: nothing,
        down: new Set(),
        el: nothing,
        seat: x.seat,
        set: x.set,
        ui: { addEventListener: nothing },
        $: nothing,
        S: { flThrAir: 'air', flThrZero: 'zero', flThrMid: 'middle' },
      }),
      key = (code) =>
        press.keydown({
          code,
          target: { tagName: 'BODY' },
          preventDefault: nothing,
          stopImmediatePropagation: nothing,
        });
    wire();
    key('KeyT');
    assert.deepEqual(acts, ['restart']);
    key('KeyH');
    assert.equal(x.seat.bare, true);
    // a stick that rests in the middle, and whoever set it up said nothing about it
    x.fly(0.1, { up: -1 }, 0);
    x.fly(3, { up: -0.4 }, 0);
    key('KeyJ');
    x.fly(0.1, { up: 0 }, 0);
    assert.deepEqual([said.pop(), x.Sticks.centred()], ['middle', true]);
    key('KeyJ');
    x.fly(0.1, { up: 0 }, 0);
    assert.deepEqual([said.pop(), x.Sticks.centred()], ['zero', false], 'and back');
    x.fly(0.2, { up: -1 }, 0);
    x.fly(0.2, { up: -1 }, 2);
    assert.equal(x.ride.on, true, 'it flies');
    key('KeyJ');
    x.fly(0.1, { up: 0 }, 2);
    assert.deepEqual([said.pop(), x.Sticks.centred()], ['air', false], 'in the air the stick keeps its work');
  });

  await test('radio: a gamepad of the usual kind flies and drives without a set-up, and its buttons do what a pilot needs', () => {
    const LT = 6,
      RT = 7,
      pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0 })) },
      x = flight(
        {},
        false,
        (G, box) => {
          const Pad = inside('radio-pad.js', box, { G });
          assert(Pad.standard({ index: 0 }), 'the browser says so');
          pad.mapping = '';
          assert.equal(Pad.standard({ index: 0 }), null, 'any other one is asked for its sticks');
          pad.mapping = 'standard';
          return Pad.padSetup('pad', 'Xbox');
        },
        pad,
      ),
      at = (a, buttons, s) => x.fly(s, { axes: [...a, 0, 0, 0, 0] }, buttons),
      heard = [];
    for (const n of ['mode.next', 'back', 'start', 'pause', 'tilt.up', 'tilt.down', 'act.a', 'act.b'])
      x.Sticks.on(n, () => heard.push(n));
    // the browser says up is -1, and worn sticks do not rest quite in the middle
    at([0.02, 0.03, -0.02, 0.01], 0, 0.5);
    assert.equal(x.Sticks.centred(), true);
    assert.equal(x.ride.on, false, 'the motors wait');
    at([0, -0.6, 0, 0], 0, 0.6);
    assert.equal(x.ride.on, true, 'the left stick up starts them');
    const z = x.ride.at.z,
      xx = x.ride.at.x;
    at([0, 0, 0, -1], 0, 1);
    assert(z - x.ride.at.z > 1 || Math.abs(x.ride.at.x - xx) > 1, 'the right stick away from the body flies forward');
    at([0, 0, 0, 0], 1, 0.1);
    at([0, 0, 0, 0], 0, 0.1);
    assert.equal(x.ride.on, false, 'A stops them');
    for (const [bit, n] of [
      [2, 'mode.next'],
      [3, 'back'],
      [8, 'start'],
      [9, 'pause'],
      [12, 'tilt.up'],
      [13, 'tilt.down'],
      [4, 'act.a'],
      [5, 'act.b'],
    ]) {
      heard.length = 0;
      at([0, 0, 0, 0], 1 << bit, 0.2);
      assert.deepEqual(heard, [n], 'button ' + bit);
      at([0, 0, 0, 0], 0, 0.2);
    }
    // the same pad in a car: the left stick steers, the triggers are gas and brake, by how far they are pressed
    const car = () => {
      const { roll, pitch } = x.Sticks.sticks4('ground');
      return [roll, pitch].map((v) => Math.round(v * 100) / 100);
    };
    assert.deepEqual(car(), [0, 0]);
    pad.buttons[RT].value = 0.7;
    at([-0.5, 0, 0, 0], 1 << RT, 0.1);
    assert.deepEqual(car(), [-0.5, 0.7]);
    pad.buttons[RT].value = 0;
    pad.buttons[LT].value = 1;
    at([1, 0, 0, 0], 1 << LT, 0.1);
    assert.deepEqual(car(), [1, -1]);
    at([0, 0, 0, 0], 2, 0.1);
    assert.equal(x.Sticks.pressed('slide'), true, 'B is the hand brake');
    for (const way of ['air', 'space', 'ground', 'water']) assert(x.Sticks.fits(way), way);
  });

  await test('radio: the remote of a model car, a wheel and a trigger, never gets through the set-up of a drone', () => {
    const x = flight(),
      wiz = new x.G.CalibrationWizard('two', 'two channels', {});
    wiz.auto = true;
    wiz.start(0);
    let moved = 0;
    for (let t = 0; t < 40000; t += 10) {
      const a = [Math.sin(t / 300), Math.sin(t / 410), 0, 0, 0, 0, 0, 0];
      wiz.feed({ t, axes: Float32Array.from(a), buttons: 0 });
      if (t % 100 === 0) wiz.tick(t);
      if (t === 9000) moved = wiz.state.channels.filter((c) => c.hi - c.lo > 0.6).length;
    }
    assert.equal(wiz.state.id, 'stir', 'it asks for four sticks for ever');
    assert.equal(moved, 2, 'and how many there are can be seen soon');
  });

  // a remote as a player holds it: go(axes, buttons, ms) moves it there and holds it. Gives what was learned
  const learn = (Wheel, first = [0, 0, 0, 0]) => {
    let now = 0;
    const l = new Wheel.Learn(),
      is = { axes: [...first, 0, 0, 0, 0], b: 0 },
      feed = () => l.feed({ axes: is.axes, press: (i) => (is.b >> i) & 1 }, (now += 10));
    const go = (axes, b = 0, ms = 300) => {
      const from = [...is.axes];
      is.b = b;
      for (let i = 1; i <= 10; i++) {
        axes.forEach((v, k) => (is.axes[k] = from[k] + ((v - from[k]) * i) / 10));
        feed();
      }
      for (let t = 0; t < ms; t += 10) feed();
      return l.step;
    };
    return { l, go };
  };

  await test('radio: a wheel and a trigger are learned by one movement each, whatever input makes it', () => {
    const { Wheel } = flight(),
      round = (w) => JSON.parse(JSON.stringify(w, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
    // the pistol remote of a model car: the wheel on channel 1 the wrong way round, the trigger on channel 2, neither rests at zero
    let { l, go } = learn(Wheel, [0.1, -0.04]);
    assert.equal(l.step, 'rest');
    assert.equal(go([0.1, -0.04], 0, 600), 'right');
    go([-0.9, -0.04]);
    assert.equal(go([0.1, -0.04]), 'left', 'the wheel was let go');
    go([-0.9, -0.04]);
    assert.equal(l.hint, 'same', 'the same way once more: that is right already');
    assert.equal(go([0.1, -0.04]), 'left');
    go([1, -0.04]);
    assert.equal(go([0.1, -0.04]), 'gas');
    go([0.1, 0.8], 0, 2500);
    assert.equal(l.hint, 'back', 'who holds it is asked to let go');
    assert.equal(go([0.1, -0.04]), 'brake');
    go([0.1, -0.7]);
    assert.equal(go([0.1, -0.04]), 'check');
    assert.deepEqual(round(l.wheel), {
      right: { axis: 0, rest: 0.1, end: -0.9 },
      left: { axis: 0, rest: 0.1, end: 1 },
      gas: { axis: 1, rest: -0.04, end: 0.8 },
      brake: { axis: 1, rest: -0.04, end: -0.7 },
    });
    go([0.1, 1]);
    assert.equal(l.wheel.gas.end, 1, 'whoever pulls further shows where the end is');

    // a steering wheel with pedals in a browser that says 0 for a pedal until it moves, and with a switch that is always on
    ({ l, go } = learn(Wheel));
    const ON = 1 << 5;
    assert.equal(go([0, 0, 0], ON, 600), 'right');
    go([1, 0, 0], ON);
    go([-1, 0, 0], ON);
    assert.equal(go([0, 0, 0], ON), 'gas', 'right and left without a stop between them');
    go([0, 0.9, 0], ON, 0);
    go([0, -1, 0], ON);
    assert.equal(go([0, 1, 0], ON, 700), 'brake', 'a pedal rests where it stands still again');
    go([0, 1, 0.8], ON, 0);
    go([0, 1, -1], ON);
    assert.equal(go([0, 1, 1], ON, 700), 'check');
    assert.deepEqual(round(l.wheel.gas), { axis: 1, rest: 1, end: -1 });
    assert.deepEqual(round(l.wheel.brake), { axis: 2, rest: 1, end: -1 });

    // four buttons, and one without a brake
    ({ l, go } = learn(Wheel));
    go([0], 0, 600);
    for (const b of [1, 2]) {
      go([0], b);
      go([0], 0);
    }
    go([0], 4);
    assert.equal(go([0], 0), 'brake');
    l.skip();
    assert.equal(l.step, 'check');
    assert.deepEqual(round(l.wheel), { right: { button: 0 }, left: { button: 1 }, gas: { button: 2 } });
    const said = Wheel.asSticks(l.wheel, { axes: [], press: (i) => (i === 1 || i === 2 ? 1 : 0) });
    assert.deepEqual({ ...said }, { roll: -1, pitch: 1, yaw: 0, throttle: 0 });
  });

  await test('radio: one set-up of a remote for everything: four sticks drive all, a wheel and a trigger a car and a boat, and no drone hears them', () => {
    const two = () => ({
        version: 1,
        deviceKey: 'pad',
        wheel: {
          right: { axis: 0, rest: 0, end: 1 },
          left: { axis: 0, rest: 0, end: -1 },
          gas: { axis: 1, rest: 0, end: 1 },
          brake: { axis: 1, rest: 0, end: -1 },
        },
      }),
      x = flight({}, false, two),
      at = (a, b) => x.fly(0.2, { axes: [...a, 0, 0, 0, 0, 0, 0] }, b),
      ways = ['ground', 'water', 'air', 'space'];
    assert.deepEqual(ways.map(x.Sticks.fits), [true, true, false, false]);
    at([0.5, 1], 0);
    for (const way of ['ground', 'water']) {
      const s = x.Sticks.sticks4(way);
      assert.deepEqual([s.roll, s.pitch, s.yaw, s.throttle, s.live, s.centred], [0.5, 1, 0, 0, true, true], way);
    }
    assert.deepEqual([...x.Sticks.forDrone(x.ride)].slice(0, 5), [0, 0, -1, 0, -1], 'a drone hears nothing of it');
    assert.equal(x.ride.on, false);
    // its switches work like those of every other remote
    const q = x.Sticks.setup(),
      input = { kind: 'button', bit: 3 };
    x.Sticks.setProfile({
      ...q,
      switches: x.G.assignRange({ v: 1, ranges: [] }, 'slide', input, ...x.G.bandOf(input, 2000)),
    });
    at([0, 0], 0);
    assert.equal(x.Sticks.pressed('slide'), false);
    at([0, 0], 8);
    assert.equal(x.Sticks.pressed('slide'), true);
    // the four sticks of a drone pilot drive as well, without another question
    const four = flight({}, true);
    assert.deepEqual(ways.map(four.Sticks.fits), [true, true, true, true]);
    four.fly(0.2, { roll: 0.5, pitch: 1 }, N);
    const s = four.Sticks.sticks4('ground');
    assert(s.roll > 0.4 && s.pitch > 0.9, JSON.stringify(s));
  });

  await test('radio: a remote that was pulled out is not there any more, and the next one that comes is taken without a question', async () => {
    const pads = [],
      events = {},
      hears = (name, f) => (events[name] = f),
      hangar = { hidden: true },
      box = vm.createContext({
        console,
        performance,
        setTimeout,
        clearTimeout,
        addEventListener: hears,
        navigator: { getGamepads: () => pads, hid: { addEventListener: (name, f) => (events.hid = f) } },
      }),
      set = { by: 'radio', profiles: {} },
      rc = { dev: null },
      nothing = () => {};
    // the search: what is known of the remotes stands in the list of the pilot
    const found = { hid: null, pad: null },
      G = { findSavedHid: async () => found.hid, namesRc2: () => false, findSavedGamepad: async () => found.pad },
      env = { changed: nothing },
      dji = { leave: nothing, resume: nothing };
    const Find = inside('radio-find.js', box, {
      G,
      keep: nothing,
      Garage: {},
      MMRadioDji: () => dji,
      padSetup: nothing,
      standard: () => null,
      finish: nothing,
      setup: nothing,
      w: String,
      el: nothing,
      set,
      back0: nothing,
      covers: nothing,
      env,
      flip: nothing,
      heard: nothing,
      rc,
      reset: nothing,
      rest: { reset: nothing },
      rolls: nothing,
      watch: { reset: nothing },
      S: {},
    });
    const src = (more) => ({ key: 'k', stop: nothing, close: nothing, ...more }),
      wheel = { deviceName: 'Car Link', wheel: {} };
    assert.equal(Find.gone(), false, 'nothing is there, so nothing is gone');
    pads.push({ id: 'Car Link', index: 0 }, null);
    Find.use('gamepad', src({ id: 'Car Link', index: 0 }), 'Car Link', wheel);
    assert.equal(Find.gone(), false);
    assert.equal(await Find.again(), true);
    pads[0] = null;
    assert.equal(Find.gone(), true, 'the browser does not list it any more');
    assert.equal(await Find.again(), false, 'and it does not count as connected');
    found.pad = { kind: 'gamepad', gamepad: src({ id: 'Xbox', index: 1 }), profile: { deviceName: 'Xbox', axes: {} } };
    pads[1] = { id: 'Xbox', index: 1 };
    assert.equal(await Find.again(), true);
    assert.equal(rc.dev.name, 'Xbox', 'the other one is in its place');
    const cable = src({ device: { opened: true } });
    Find.use('hid', cable, 'TX16S', { axes: {} });
    assert.equal(Find.gone(), false);
    cable.device.opened = false;
    assert.equal(Find.gone(), true, 'the browser closes what was pulled out');

    // the hands: what happens in a flight and in the window when a device comes
    const did = [],
      R = {
        dev: {},
        gone: false,
        busy: false,
        again: async () => did.push('again') && R.known,
        fits: () => R.fit,
        gamepad: () => did.push('learn'),
        known: true,
        fit: true,
      },
      seat = { me: 'trip', ride: { kind: 'air' } },
      Offer = inside('padoffer.js', box, {
        on: true,
        st: 'fly',
        pause: () => did.push('pause'),
        resume: () => did.push('resume'),
        R,
        keep: nothing,
        load: async () => {},
        how: () => did.push('window'),
        status: nothing,
        seat,
        set,
        $: () => hangar,
      }),
      come = async (id) => {
        did.length = 0;
        events.gamepadconnected({ gamepad: { id } });
        await new Promise((ok) => setTimeout(ok, 5));
        return did.join();
      };
    assert.equal(await come('Xbox'), '', 'one flies with a remote that is there: another one changes nothing');
    assert.equal(Offer.offered(1), '');
    R.gone = true;
    assert.equal(await come('Xbox'), 'pause,again,resume', 'the old one is gone: the flight goes on with the new one');
    R.fit = false;
    assert.equal(await come('Car Link'), 'pause,again,window', 'it can not fly: the window says so');
    R.fit = R.known = false;
    assert.equal(await come('New'), 'pause,again,window,learn', 'nobody knows it: it is asked for its sticks');
    hangar.hidden = false;
    R.known = R.fit = true;
    assert.equal(await come('Xbox'), 'again,window', 'in the window it is only shown as connected');
    R.busy = true;
    assert.equal(await come('Xbox'), '', 'a set-up that is going on is left alone');
    R.busy = R.gone = false;
    assert.equal(await come('Xbox'), 'window', 'the same one is back: the window shows it');
    R.gone = true;
    hangar.hidden = true;
    // two were on the cable, and the one in the hands is pulled out: the other is offered
    pads.splice(0, 9, null, { id: 'Xbox (STANDARD GAMEPAD)', index: 1 });
    events.gamepaddisconnected();
    seat.me = 'next';
    assert.equal(Offer.offered(1), 'Xbox');
    set.by = 'keys';
    did.length = 0;
    assert.equal(await come('Xbox'), '', 'who flies with keys is asked');
    assert.equal(Offer.offered(1), 'Xbox');
  });

  await test('radio: the page names the buttons as they are printed on this gamepad', () => {
    const { signs } = inside('radio-pad.js', vm.createContext({ console }), { G: {} }),
      four = (id) => Object.values(signs(id)).join(' ');
    assert.equal(four('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'A B X Y');
    assert.equal(four('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), '✕ ○ □ △');
    assert.equal(four('057e-2009-Pro Controller'), 'B A Y X');
    // and no sentence has a letter of its own
    for (const lang of ['en', 'ru']) {
      const words = JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', lang + '.json'), 'utf8'));
      for (const k of ['flPadButtons', 'flDrivePad']) assert(!/(^|[^A-Za-z{])[ABXY]:/.test(words[k]), lang + ' ' + k);
    }
  });

  await test('radio: a remote with two channels is told soon that it can not fly, a pilot who turns the second stick a little later is not', () => {
    const page = vm.createContext({ console, document: { documentElement: {} }, requestAnimationFrame: () => {} });
    const { short } = inside('radio-wizard.js', page, {
      G: { words: { en: {} } },
      keep: null,
      Garage: null,
      pick: null,
      dji: null,
      drop: null,
      known: null,
      title: null,
      use: null,
      Wheel: null,
      el: null,
      set: null,
      covers: null,
      env: null,
      rc: null,
      reset: null,
      rolls: null,
      S: {},
    });
    const all = (moved, n = 8) => Array.from({ length: n }, (_, i) => ({ lo: 0, hi: i < moved ? 0.9 : 0 }));
    assert.equal(short(all(0), 1000), 0);
    assert.equal(short(all(0), 60000), 0, 'nobody has touched it yet');
    assert.equal(short(all(2), 61000), 0);
    assert.equal(short(all(2), 63000), 0, 'the other stick may still come');
    assert.equal(short(all(2), 64000), 2, 'after three seconds it is clear');
    assert.equal(short(all(4), 65000), 0, 'the other stick came after all');
    assert.equal(short(all(4), 99000), 0);
    assert.equal(short(all(1, 2), 100000), 1, 'one that has only two channels is known at once');
  });

  await test('radio: what was learned of a remote stays when another vehicle is chosen before Save, and a finished set-up asks nothing again', () => {
    const page = vm.createContext({
        console,
        performance,
        document: { documentElement: {} },
        requestAnimationFrame: () => {},
        clearInterval: () => {},
        setInterval: () => 0,
      }),
      nothing = () => {};
    let way = 'air';
    const set = { sticks: 2, profiles: {} },
      rc = { dev: null, wiz: null, learn: null },
      known = (src) => set.profiles[src.key] || null,
      rolls = (w) => w === 'ground' || w === 'water',
      ended = [],
      W = inside('radio-wizard.js', page, {
        G: {
          words: { en: {} },
          profileToSave: (p) => ({ ...p }),
          recogniseSource: () => null,
          CalibrationWizard: class {
            start() {}
          },
        },
        keep: nothing,
        Garage: { way: () => way },
        pick: null,
        dji: { leave: nothing },
        drop: () => (rc.dev = null),
        known,
        title: null,
        use: (kind, src, name) => (rc.dev = { kind, src, name, key: src.key, prof: null }),
        Wheel: { Learn: class {} },
        el: null,
        set,
        covers: (p, w) => !!p && (!!p.axes || (!!p.wheel && rolls(w))),
        env: { changed: nothing },
        rc,
        reset: nothing,
        rolls,
        S: {},
      }),
      start = () => {
        rc.dev = { kind: 'hid', src: { key: 'tx' }, name: 'TX', key: 'tx', prof: null };
        rc.done = (saved) => ended.push(saved);
      };
    start();
    // in the middle of the four sticks a car needs only a wheel and a trigger
    rc.wiz = { state: { profile: null } };
    way = 'ground';
    W.change();
    assert(rc.learn && !rc.wiz, 'the car asks for a wheel');
    assert.deepEqual(Object.keys(set.profiles), [], 'half a set-up is none');
    // all four are known and shown for a check, nobody has pressed Save: they drive the car as they are
    rc.learn = null;
    rc.wiz = { state: { profile: { axes: { roll: {} } } } };
    W.change();
    assert(set.profiles.tx && set.profiles.tx.axes, 'the four sticks are kept');
    assert.equal(rc.dev && rc.dev.prof, set.profiles.tx, 'and in use');
    assert(!rc.wiz && !rc.learn, 'nothing is asked again');
    assert.deepEqual(ended, [false], 'nobody is sent off by that: the window stays');
    // the other way round: the wheel stays while the drone asks for its four sticks
    set.profiles = {};
    start();
    rc.learn = { step: 'check', wheel: { right: {} } };
    way = 'air';
    W.change();
    assert(set.profiles.tx.wheel, 'the wheel is kept');
    assert(rc.wiz && !rc.learn, 'the drone still needs four sticks');
  });

  await test('radio: a radio that is back after a silence starts nothing by the push that woke it, and a worn stick that rests beside its middle still starts', () => {
    const x = flight({});
    x.start();
    const away = () => {
        for (let i = 0; i < 60; i++) {
          x.now += 1000 / 60;
          x.Sticks.step(x.now);
          x.ride.step({ raw: x.Sticks.forDrone(x.ride) }, 1 / 60, x.now);
        }
        x.ride.put(0, 300, 0, 0);
        x.ride.sim.s[x.G.S.armed] = 0;
      },
      push = (from) => {
        for (let v = from; v < 0.7; v += 0.05) x.fly(1 / 60, { up: v });
        x.fly(0.3, { up: 0.7 });
      };
    away();
    push(0.05);
    assert.equal(x.ride.on, false, 'the push was on its way when it was first seen');
    x.fly(0.8, { roll: 0.05 });
    push(0.05);
    assert.equal(x.ride.on, true, 'it has rested, a little beside the middle, and is pushed again');
  });

  // how far two drones are apart: metres, and the largest difference in how they are turned
  const apart = (a, b) => [
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    Math.max(...[6, 7, 8, 9].map((i) => Math.abs(a[i] - b[i]))),
  ];

  await test('radio: the same sticks fly the same way in the simulator and in the game, every drone, acro, horizon and level, zero apart', () => {
    const x = flight({}, false),
      G = x.G,
      names = Object.keys(G.drones);
    Object.assign(x.cfg, { drain: true });
    assert.equal(names.length, 11);
    assert.deepEqual(
      Object.keys(FLOWN.flights).sort(),
      names.flatMap((n) => F.MODES.map((m) => n + ' ' + m)).sort(),
      'the flights of the simulator: node living/tools/gsfpv/build.mjs',
    );
    assert.equal(G.commit, FLOWN.simulator, 'the page and the flights come from one simulator');
    for (const like of names)
      for (const mode of F.MODES) {
        x.set.drone = like;
        const ride = x.drone(like),
          who = like + ' ' + mode,
          marks = [];
        ride.put(0, F.HIGH, 0, 0);
        let last = F.sticks(0, mode),
          far = 0,
          turned = 0,
          n = 0,
          top = 0;
        const { end } = F.fly(G, G.drones[like], mode, F.air, (sim) => marks.push(Float64Array.from(sim.s)));
        for (const p of F.moments(mode)) {
          for (const w of p.said) {
            ride.hear(w.ch, w.t);
            last = w.ch;
          }
          ride.step({ raw: last }, p.dt, p.now);
          const [m, q] = apart(ride.sim.s, marks[n++]);
          far = Math.max(far, m);
          turned = Math.max(turned, q);
          top = Math.max(top, Math.hypot(...ride.at.v));
        }
        assert.equal(far, 0, who + ' is so many metres away from the simulator');
        assert.equal(turned, 0, who + ' is turned another way');
        // the model of the page is the one of the source, and somebody really flew
        const own = FLOWN.flights[who];
        assert.deepEqual([...ride.sim.s.slice(0, 13), ride.sim.s[G.S.soc]], own.end, who + ' ends elsewhere');
        assert.deepEqual(end, own.end, who);
        assert(top === own.top && top > 12, who + ' was too slow for a proof: ' + top);
        assert(own.end[13] < 0.97 && own.end[13] > 0.5, who + ' has used its battery');
      }
  });

  await test('radio: from the word of the radio to the drone every step is the one of the simulator: the moment of the stick, a slow picture, the delay of the link', () => {
    const stick = (index) => ({ index, center: 0, min: -1, max: 1, invert: false }),
      prof = () => ({
        version: 1,
        deviceKey: 'pad',
        deviceName: 'TX',
        mode: 2,
        deadband: 0,
        axes: { roll: stick(0), pitch: stick(1), throttle: stick(2), yaw: stick(3) },
        arm: { kind: 'axis', index: 4, threshold: 0, onAbove: true },
        throttleStyle: 'zero',
      });
    for (const [mode, control] of [
      ['acro', 0],
      ['angle', 0],
      ['acro', 40],
    ]) {
      const x = flight({ mode, by: 'radio' }, false, prof),
        G = x.G,
        marks = [];
      Object.assign(x.cfg, { drain: true, lag: { video: 0, control } });
      x.now = F.START;
      x.ride.put(0, F.HIGH, 0, 0);
      // the simulator: the same frames through its own gate and its own clock
      const sim = new G.Sim(G.compileParams(G.drones.five, { vCrashGround: 7 }), F.air),
        run = new G.Runner(sim, null),
        clock = new G.SimClock(),
        gate = new G.ArmGate({ keepArmedAfterCrash: true });
      sim.respawn(0, F.HIGH, 0, 0, { soc: 1, platform: true, keepArmed: true });
      clock.restart(F.START - sim.tick);
      clock.delayMs = control;
      let n = 0,
        far = 0,
        top = 0;
      const c = new Float32Array(8);
      for (const p of F.moments(mode)) {
        for (const w of p.said) {
          x.now = w.t;
          const f = { t: w.t, axes: w.ch, buttons: 0 };
          G.mapFrame(prof(), f, c);
          c[4] = gate.update(prof(), Object.assign(c, { 4: w.ch[4] > 0 ? 1 : -1 }), 0, true, sim.crashed);
          c[5] = G.MODE_CHANNEL[mode];
          clock.push(c, w.t);
          x.Sticks.heard(f);
        }
        x.now = p.now;
        clock.advance(run, p.now);
        marks.push(Float64Array.from(sim.s));
        x.Sticks.step(p.now);
        x.ride.step({ raw: x.Sticks.forDrone(x.ride) }, p.dt, p.now);
        far = Math.max(far, ...apart(x.ride.sim.s, marks[n++]));
        top = Math.max(top, Math.hypot(...x.ride.at.v));
      }
      assert(top > 30, 'nobody flew: ' + top);
      assert.equal(far, 0, `${mode}, ${control} ms of delay`);
    }
  });

  await test('radio: a slow picture is caught up to a quarter of a second, and a pause takes no time from the drone', () => {
    const lives = (gap) => {
      const x = flight({}, false),
        r = x.ride,
        a = r.sim.tick;
      let now = 5000;
      for (let t = 0; t < 3000; t += gap) r.step({ raw: x.Sticks.forDrone(r) }, gap / 1000, (now += gap));
      return { of: (r.sim.tick - a) / (now - 5000), x, r, now };
    };
    for (const gap of [16, 100, 200, 250]) assert(Math.abs(lives(gap).of - 1) < 0.002, gap + ' ms: ' + lives(gap).of);
    const slow = lives(500).of;
    assert(slow > 0.45 && slow < 0.55, 'what is longer is left out: ' + slow);
    const { r, x, now } = lives(20),
      a = r.sim.tick;
    for (let t = 10; t < 60000; t += 1000) r.still(now + t);
    r.step({ raw: x.Sticks.forDrone(r) }, 0.02, now + 60020);
    assert(r.sim.tick - a <= 40, 'a minute of pause became ' + (r.sim.tick - a) + ' ms of flight');
  });

  await test('radio: with a radio the battery runs down as in the simulator, with keys it stays full, and what a pilot has chosen himself holds', () => {
    const x = flight({}, false),
      { P, set, G } = x;
    assert.deepEqual([P.get('battery.drain'), P.get('battery.refill')], [true, 'start']);
    assert.equal(P.changed('battery.drain'), false, 'nobody has changed anything');
    set.by = 'keys';
    assert.deepEqual([P.get('battery.drain'), P.get('battery.refill')], [false, 'respawn']);
    // chosen in the days of the old page: on, with the keys
    P.put('battery.drain', true);
    set.by = 'radio';
    assert.equal(P.get('battery.drain'), true);
    P.put('battery.drain', false);
    assert.deepEqual([P.get('battery.drain'), P.shown('battery.refill')], [false, false], 'off with a radio');
    P.reset('battery.drain');
    // and the drone takes what it is given
    const r = x.ride;
    r.put(0, 300, 0, 0, 0.25);
    assert(Math.abs(r.sim.s[G.S.soc] - 0.25) < 1e-6);
    r.put(0, 300, 0, 0);
    assert.equal(r.sim.s[G.S.soc], 1);
  });

  await test('radio: the page says which drone flies, how its camera stands, that there is no wind and what the battery does', () => {
    const { P, G, set } = flight({ mode: 'acro' }, false),
      seat = { place: { nature: null } },
      no = Object.fromEntries(
        'MMBrake crashAt height hitAt paused st startAt R locked refused cfg missed offered fresh hinted nearest pos'
          .split(' ')
          .map((k) => [k, null]),
      );
    for (const lang of ['en', 'ru']) {
      const words = JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', lang + '.json'), 'utf8')),
        S = { ...words, say: (k, o) => words[k].replace(/\{(\w+)\}/g, (m, n) => o[n]) },
        { flies } = inside('tips.js', vm.createContext({ console }), { ...no, G, P, seat, set, S }),
        has = (...l) => l.every((w) => flies().includes(w));
      assert(has('iFlight Nazgul Evoque F5 V3, 6S', '30°', words.flWindOff, words.flBatOn), flies());
      P.put('flight.mode', 'angle');
      P.put('battery.drain', false);
      seat.place.nature = { wind: 5 };
      assert(has('12°', '5', words.flBatOff) && !has(words.flWindOff), flies());
      P.put('flight.mode', 'acro');
      P.reset('battery.drain');
      seat.place.nature = null;
    }
  });

  await test('radio: a remote of DJI fires and goes off without a set-up, by what is free on it, and what a pilot has chosen himself holds', () => {
    // the FPV remote: button 4 is the shutter, button 1 is C1; the mode switch, the start button and the way home stay what they are
    const x = flight(),
      does = () => [x.Sticks.pressed('act.a'), x.Sticks.pressed('act.b')],
      say = (buttons, axes) => {
        x.fly(0.1, axes ? { axes } : {}, buttons);
        return does();
      };
    assert.deepEqual(say(N), [false, false]);
    assert.deepEqual(say(N | 8), [true, false], 'it shoots');
    assert.deepEqual(say(N), [false, false]);
    assert.deepEqual(say(N | 1), [false, true], 'it goes off');
    assert.deepEqual(say(N | 6), [false, false], 'pause and start are no weapons');
    // his own choice instead of that
    const { G } = x,
      p = x.Sticks.setup(),
      input = { kind: 'button', bit: 1 };
    x.Sticks.setProfile({
      ...p,
      switches: G.assignRange({ v: 1, ranges: [] }, 'act.a', input, ...G.bandOf(input, 2000)),
    });
    say(N);
    assert.deepEqual(say(N | 9), [false, false]);
    say(N);
    assert.deepEqual(say(N | 2), [true, false]);
    // the RC 2 has no button at all: the right dial
    const rc2 = flight({}, false, (G) => {
      const m = G.recognise({
        path: 'hid',
        vendorId: 0x2ca3,
        productId: 0x1021,
        axisUsages: [0x30, 0x31, 0x32, 0x33, 0x34, 0x35],
        logical: Array(6).fill([364, 1684]),
        axisCount: 6,
        buttonCount: 0,
        edgeTxLayout: false,
        productName: 'DJI RC 2',
      });
      return { ...G.knownProfile(m, 'pad', 'DJI RC 2') };
    });
    const dial = (v) => {
      rc2.fly(0.1, { axes: [0, 0, 0, 0, 0, v, 0, 0] }, 0);
      return [rc2.Sticks.pressed('act.a'), rc2.Sticks.pressed('act.b')];
    };
    assert.deepEqual(
      [dial(0), dial(0.9), dial(0), dial(-0.9), dial(0)],
      [
        [false, false],
        [true, false],
        [false, false],
        [false, true],
        [false, false],
      ],
    );
  });

  await test('radio: who changes to acro with a stick that springs back hears that its middle is half the power', () => {
    const run = (mode, centred) => {
      const seat = { ride: { mode } };
      return inside('tips.js', vm.createContext({ console }), {
        MMBrake: null,
        G: null,
        crashAt: 0,
        height: null,
        hitAt: 0,
        paused: false,
        st: 'fly',
        startAt: 0,
        P: null,
        R: { centred: () => centred },
        locked: false,
        refused: false,
        cfg: {},
        missed: null,
        offered: null,
        fresh: null,
        hinted: null,
        nearest: null,
        pos: [],
        seat,
        set: {},
        S: {},
      }).half();
    };
    assert.equal(run('acro', true), true);
    assert.equal(run('acro', false), false, 'a stick that stays where it is left starts from the bottom');
    assert.equal(run('angle', true), false, 'in level its middle holds the height');
    // and it is so in the model: a drone in the air, hands off, another mode
    const x = flight({}, true);
    x.start();
    x.fly(1.5, {});
    const y = x.ride.at.y;
    x.fly(1, {});
    assert(Math.abs(x.ride.at.y - y) < 0.6, 'level holds the height');
    x.Mode.choose('acro');
    x.fly(1, {});
    assert(x.ride.at.y - y > 3, 'acro climbs with the stick in the middle');
  });

  await test('radio: the table "simulator and game" answers for every line, and every task it names is open', () => {
    const at = (f) => fs.readFileSync(path.join(__dirname, '../../..', f), 'utf8'),
      rows = at('docs/simulator-and-game.md')
        .split('\n')
        .filter((l) => l.startsWith('| ') && !l.startsWith('| What |')),
      jobs = JSON.parse(at('living/server/jobs.json')).entries,
      open = (id) => jobs.some((e) => e.id === id && e.kind === 'wish' && e.state === 'open');
    assert(rows.length > 35, `only ${rows.length} lines`);
    for (const l of rows) {
      const cells = l.split('|').slice(1, -1);
      assert(cells.length === 3 && cells.every((c) => c.trim()), l);
      if (/missing/.test(cells[2])) assert(/`job\//.test(cells[2]), `missing and no task: ${l}`);
    }
    const named = [...at('docs/simulator-and-game.md').matchAll(/`job\/([a-z0-9-]+)`/g)].map((m) => m[1]);
    assert(named.length >= 9, named.join());
    for (const id of named) assert(open(id), `job/${id} is not an open task`);
  });
}
module.exports = { pure, flight, over, N, S, SPORT };
