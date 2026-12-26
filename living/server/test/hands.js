// Checks of what a pilot brings along and what his hands do: the settings file of the simulator, what the words about a setting promise, a switch that
// presses a button of a thing, and where a thing is aimed that one drives from behind.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  { MMPilot } = require('../../client/pilot.js'),
  { inside, CLIENT, simulator, pilotOf, hover } = require('./module.js');

async function pure(test) {
  await test('flying: what the page says about heavier propellers is what the model does: the turn starts harder, throttle and roll stay', () => {
    const G = simulator(),
      sp = new M.Space();
    sp.ground = () => 0;
    const fly = (propInertia) => {
        const s = new G.Sim(G.compileParams(G.drones.five, { propInertia, wake: 0 }), sp),
          c = new Float32Array([0, 0, -1, 0, -1, -1, 0, 0]),
          go = (ms, i, v) => {
            c[i] = v;
            s.setChannels(c);
            for (let k = 0; k < ms; k++) s.step();
          };
        s.respawn(0, 300, 0, 0, { soc: 1, platform: true, keepArmed: true });
        go(50, 4, -1);
        go(50, 4, 1);
        go(800, 2, 0);
        return { s: s.s, go };
      },
      of = (heavy) => {
        const up = fly(heavy),
          roll = fly(heavy),
          yaw = fly(heavy);
        up.go(300, 2, 1);
        roll.go(20, 0, 1);
        yaw.go(4, 3, 1);
        return [up.s[4], roll.s[12], Math.abs(yaw.s[11])];
      },
      [as, much] = [of(1), of(3)];
    assert(as[0] > 5 && Math.abs(as[1]) > 1, 'it flies: ' + as);
    assert(Math.abs(as[0] - much[0]) < 0.01, 'throttle: ' + as[0] + ' ' + much[0]);
    assert(Math.abs(as[1] - much[1]) < 0.01 * Math.abs(as[1]), 'roll: ' + as[1] + ' ' + much[1]);
    assert(much[2] > 1.5 * as[2], 'turn: ' + as[2] + ' ' + much[2]);
    for (const [lang, soft] of [
      ['en', /soft/],
      ['ru', /мягче/],
    ])
      assert(
        !soft.test(
          JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', lang + '.json'), 'utf8')).fs_physics_propInertiaH,
        ),
        lang + ' promises something softer',
      );
  });

  await test('flying: a pilot of the simulator brings his settings file, and every drone of his is the one he flies there', () => {
    // the file as the simulator writes it, and what its own page builds out of it
    const { file, model } = JSON.parse(fs.readFileSync(path.join(__dirname, 'gsfpv-export.json'), 'utf8')),
      G = simulator(),
      set = { by: 'radio', profiles: { mine: { deviceKey: 'mine', axes: {} } }, keys: { up: 'KeyT' } },
      P = pilotOf(G, set),
      flat = (o) => JSON.parse(JSON.stringify(o, (k, v) => (ArrayBuffer.isView(v) ? [...v] : v))),
      // the page keeps the width of the camera beside the model, and so does the game (dress in instruments.js)
      body = (o) => ({ ...flat(o), cameraFovDeg: 0 });
    P.put('physics.twr', 6);
    P.put('screen.big', true);
    const old = JSON.parse(JSON.stringify(set)),
      r = P.bring(JSON.stringify(file));
    assert.deepEqual([r.drone, r.drones, r.bent], ['cine', 2, []], JSON.stringify(r));
    assert.equal(set.drone, 'cine', 'he flies his own drone');
    assert.deepEqual(
      [set.mode, set.sticks, P.get('respawn.delayS'), P.get('battery.refill')],
      ['acro', 1, 4, 'respawn'],
    );
    assert.deepEqual(
      [P.get('respawn.rewindS'), P.get('crosshair.shape')],
      [5, 'dot'],
      'what he never changed there, too',
    );
    assert.deepEqual([P.get('camera.uptiltDeg'), P.get('camera.fovDeg')], [35, 120]);
    assert.equal(P.get('camera.levelDeg'), 35, 'one angle for every mode, as there');
    assert.equal(P.get('wind.mode'), 'off');
    assert.equal(P.get('screen.big'), true, 'what only the game has stays');
    assert.equal(set.keys.up, 'KeyT');
    let n = 0;
    for (const k of Object.keys(G.drones)) {
      const there = model[G.drones[k].id];
      if (!there) continue;
      set.drone = k;
      assert.deepEqual(body(G.compileParams(G.drones[k], P.overrides())), body(there), k);
      n++;
    }
    assert.equal(n, 3);
    set.drone = 'cine';
    // his remote needs no set-up
    assert.deepEqual(r.remotes, ['RadioMaster TX16S']);
    const tx = set.profiles['1209:4f54'],
      out = new Float32Array(8);
    G.mapFrame(tx, { t: 0, axes: Float32Array.from([1, 1, 0, 0, 0, 0, 0, 0]), buttons: 0 }, out);
    assert(out[0] > 0.98 && out[1] < -0.98, 'its sticks answer: ' + out);
    assert.equal(set.last, '1209:4f54');
    // and one press brings back what was
    assert(P.unbring());
    delete set.last;
    assert.deepEqual(JSON.parse(JSON.stringify(set)), old);
    assert.equal(P.unbring(), false);
  });
  await test('flying: a settings file from anywhere is only data: names are looked for, values are limited, nothing of it stays that is not known', () => {
    const G = simulator(),
      set = { by: 'radio' },
      P = pilotOf(G, set),
      was = JSON.stringify(set);
    for (const bad of [
      '',
      'hello',
      '[]',
      'null',
      '7',
      '{}',
      '{"format":"gsfpv-prefs"}',
      '{"format":"other","settings":{}}',
      undefined,
    ])
      assert.equal(P.bring(bad), null, String(bad));
    assert.equal(P.bring(' '.repeat(2e6) + '{}'), null);
    // a file that breaks its reader in the middle: nothing of it is taken, also not its first half
    const five = JSON.stringify(P.get('tune.rates')),
      deep = '{"a":'.repeat(60000) + '1' + '}'.repeat(60000);
    assert.equal(
      P.bring(
        `{"format":"gsfpv-prefs","settings":{"global":{"drone.current":"pavo20pro-3s","physics.gravity":1},"drone":{"pavo20pro-3s":{"tune.rates":${five.slice(0, -1)},"deep":${deep}}}}}}`,
      ),
      null,
    );
    assert.equal(JSON.stringify(set), was, 'and nothing was changed');
    const stick = { index: 0, invert: false, center: 0, min: -1, max: 1 },
      sticks = { roll: stick, pitch: stick, throttle: stick, yaw: stick },
      tx = (o) => ({ version: 1, deviceKey: 'a', deviceName: 'A', axes: sticks, arm: { kind: 'key' }, ...o }),
      r = P.bring(`{"format":"gsfpv-prefs","version":99,"settings":{
        "global":{"drone.current":"rocket","__proto__":{"evil":1},"physics.gravity":1e9,"flight.mode":"<b>","input.stickMode":"9","constructor":1,"evil":"alert(1)","respawn.delayS":"5"},
        "drone":{"__proto__":{"evil":1},"toString":{"physics.twr":3},"pavo20pro-3s":{"physics.twr":900,"tune.rates":{"type":"ACTUAL","roll":"x"},"camera.fovDeg":null,"evil":1}}},
        "collections":{"radioProfiles":{"items":${JSON.stringify({
          a: tx({
            deviceName: '<img src=x>\u202e' + 'n'.repeat(300),
            evil: 1,
            deadband: 9,
            switches: { v: 1, ranges: [{ fn: 'evil' }] },
          }),
          b: tx({ deviceKey: '__proto__' }),
          c: tx({ deviceKey: 'c', axes: { ...sticks, yaw: { ...stick, index: 1e9 } } }),
          e: tx({ deviceKey: 'e', deviceName: { toString: 1 } }),
          d: tx({ deviceKey: 'd', arm: { kind: 'axis', index: 'x' } }),
        })},"last":{"key":"constructor"}}}}`);
    assert(r, 'the parts that are good are taken');
    // a name that is no text is no name; it broke the reader once, and half of the file had been taken by then (26.12.2026)
    assert.equal(set.profiles.e.deviceName, 'e');
    assert.deepEqual([r.drone, set.drone], ['five', 'five'], 'a drone that nobody knows: his own stays');
    set.drone = 'cine';
    assert.equal(P.get('physics.gravity'), P.D['physics.gravity'].max);
    assert.equal(P.get('physics.twr'), P.D['physics.twr'].max);
    assert.deepEqual([set.mode, set.sticks, P.get('respawn.delayS')], ['angle', 2, 2]);
    assert(r.bent.length >= 5, r.bent.join());
    assert.deepEqual(Object.keys(set.profiles).sort(), ['a', 'e']);
    assert.deepEqual(
      [set.profiles.a.deadband, set.profiles.a.evil, set.profiles.a.deviceName.length],
      [0, undefined, 40],
    );
    assert(!set.last, 'a remote that nobody knows');
    assert(!/evil|toString|rocket/.test(JSON.stringify(set)), JSON.stringify(set));
    assert.equal({}.evil, undefined);
    hover(G, G.compileParams(G.drones.cine, P.overrides()), 'whatever came in', 99);
  });

  await test('cockpit: who drives a thing from behind aims from the thing, not from the eye over it, and its program hears the same', async () => {
    const nothing = () => {},
      box = vm.createContext({ console, performance: { now: () => 8000 } }),
      // flat ground, and a wall right across 30 metres ahead
      ray = (x, y, z, vx, vy, vz, r, far) =>
        Math.min(far, vy < 0 ? -y / vy : Infinity, vz < 0 ? (z + 30) / -vz : Infinity),
      place = { solid: { ray } },
      pos = [0, 0, 0],
      dir = [0, -0.16, -Math.sqrt(1 - 0.16 ** 2)],
      eye = { position: { x: 0, y: 5, z: 11 }, getWorldDirection: () => ({ x: dir[0], y: dir[1], z: dir[2] }) },
      seat = {
        me: { k: 'k' },
        place,
        press: [0, 0],
        like: { thing: 7 },
        behind: false,
        ride: { at: { q: [1, 0, 0, 0], v: [0, 0, 0] }, eye: { back: 11, up: 5, look: 2 } },
      },
      heard = [],
      { net } = inside('air.js', box, {
        off() {},
        ...{ on: true, paused: false, st: 'fly', thrown: nothing, renewed: nothing, coins: new Map(), pick: nothing },
        ...{ lead: nothing, big: nothing, cfg: {}, counts: nothing, crowd: nothing, app: {}, nameOf: nothing },
        ...{ eye, pos, seat, time: nothing, toast: nothing, S: {}, T: { Vector3: Object } },
        LAPS: { paint: nothing, hear: nothing },
        post: async (_, b) => {
          heard.push(JSON.parse(JSON.stringify(b)));
          return { c: [], sum: [0, 0, 0] };
        },
      }),
      aim = async (now) => {
        net(now);
        await new Promise(setImmediate);
        return heard.pop().e;
      };
    // the cross lies on the road 20 metres ahead: from the thing that is far less steep than from the eye
    const [x, y, z, far] = await aim(8000),
      road = (5 / 0.16) * -dir[2] - 11;
    assert(Math.abs(y / z - 2 / road) < 0.002 && x === 0, [x, y, z] + '');
    assert(Math.abs(far - Math.hypot(road, 2)) < 0.05, 'as far as the road: ' + far);
    // level ahead: up to the wall, reckoned from the thing
    dir.splice(0, 3, 0, 0, -1);
    assert(Math.abs((await aim(9000))[3] - Math.hypot(30, 3)) < 0.05);
    // who looks out of it is where it is
    seat.ride.eye = { turn: [0, 0, 0], high: 0.05 };
    assert.deepEqual(await aim(10000), [0, 0, -1, 41]);
  });

  await test('cockpit: a switch of the radio presses a button of a thing, and one that is on when one gets in waits until it was off', () => {
    const nothing = () => {},
      w = vm.createContext({ console, performance, navigator: {} });
    w.window = w.self = w;
    vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
    const G = w.GSFPV,
      box = vm.createContext({ console, setInterval: nothing, clearInterval: nothing, addEventListener: nothing }),
      set = { drone: 'five', speed: 'normal', mode: 'angle', sticks: 2, by: 'radio' };
    Object.assign(box, { performance: { now: () => 5000 }, document: { visibilityState: 'visible' } });
    const Sticks = inside('sticks.js', box, {
        switches: (p) => p.switches,
        flying: true,
        paused: false,
        st: 'fly',
        G,
        P: MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} }),
        keep: nothing,
        X: null,
        how: nothing,
        big: nothing,
        mode: () => 'angle',
        switched: nothing,
        cfg: { lag: { video: 0, control: 0 } },
        seat: { ride: null },
        set,
        $: () => ({ hidden: true }),
        S: {},
        ...inside('radio-wheel.js', box, { el: nothing, S: {} }),
      }),
      frame = (v) => ({ t: 5000, axes: [0, 0, 0, 0, v, 0, 0, 0], buttons: 0 }),
      own = G.assignRange({ v: 1, ranges: [] }, 'act.a', { kind: 'axis', index: 4 }, 1700, 2100),
      hear = (v) => {
        Sticks.heard(frame(v));
        return [Sticks.pressed('act.a'), Sticks.pressed('act.b')];
      };
    const stick = (index) => ({ index, center: 0, min: -1, max: 1, invert: false });
    Sticks.rc.dev = {
      kind: 'gamepad',
      key: 'k',
      prof: {
        deviceKey: 'k',
        mode: 2,
        deadband: 0,
        axes: { roll: stick(0), pitch: stick(1), throttle: stick(2), yaw: stick(3) },
        arm: { kind: 'key' },
        switches: own,
      },
    };
    Sticks.reset();
    assert.deepEqual(hear(1), [false, false], 'it was on already');
    assert.deepEqual(hear(-1), [false, false]);
    assert.deepEqual(hear(1), [true, false]);
    assert.deepEqual(hear(1), [true, false], 'held as long as it is on');
    assert.deepEqual(hear(-1), [false, false]);
  });
}
module.exports = { pure };
