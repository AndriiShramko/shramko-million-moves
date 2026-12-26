// The settings of the pilot in the real page: each one is changed by its own control, is still there tomorrow, and does on the picture, in the ears and
// under the hands what its words say. What the numbers of the drone do in the air is checked without a browser: living/server/test/settings.js.
//   node living/tools/browser/settings.mjs <address of a world of this computer> [folder for pictures] [words of the name of a check]
import { PC, done, key, must, open, player, press, see, shot, shut, until, wait, words as W } from './browser.mjs';
import { PAD, REST, plug, put } from './pad.mjs';

const hangar = async (p) => {
  if (await p.evaluate(() => document.getElementById('hangar').hidden))
    await p.evaluate(() => document.getElementById('fly').click());
  await until(p, () => !document.getElementById('hangar').hidden, 'the window of the flight does not open');
  await wait(300);
};
// the parts of the page as the page itself has them: a module is there only once
const parts = (p) =>
  p.evaluate(async () => {
    const names = 'engine instruments cockpit seat drone garage motor tips solid'.split(' ');
    const l = await Promise.all(names.map((n) => import(`/world/${n}.js`)));
    window.__is = Object.fromEntries(names.map((n, i) => [n, l[i]]));
    await window.__is.engine.load();
    // changes settings as their controls do, and the picture hears of it
    window.__set = (o) => {
      const { P } = window.__is.engine;
      for (const [id, v] of Object.entries(o)) if (!P.put(id, v)) throw new Error(`${id} does not take ${v}`);
      window.__is.instruments.dress();
    };
  });
const set = (p, o) => p.evaluate((o) => window.__set(o), o);
const fly = async (p) => {
  await hangar(p);
  await press(p, [W.flTake, W.flGoOn]);
  await until(p, () => window.__mm.F.on && window.__mm.F.state.st === 'fly', 'the drone does not start', 20);
  await key(p, 'Space', 1200);
};

see(
  'every setting has a control that changes it, stays as it was set, and goes back to the first day with one press',
  async () => {
    const ola = await player('Ola'),
      p = await open(ola, PC);
    await hangar(p);
    await parts(p);
    await press(p, W.fsAll, '#hangar');
    await until(p, () => document.querySelector('.fs-group'), 'the window of the settings does not open');
    const r = await p.evaluate(() => {
      const { P } = window.__is.engine,
        bad = [],
        want = {},
        tables = ['tune.rates', 'tune.throttle', 'tune.pid'];
      let n = 0;
      for (const [g, ids] of P.GROUPS)
        for (const id of ids) {
          const row = document.querySelector(`.fs-group[data-g="${g}"] [data-id="${id}"]`);
          if (!row) {
            bad.push(id + ' has no control');
            continue;
          }
          n++;
          if (!P.shown(id)) continue;
          const c = row.querySelector('select, input[type=checkbox], input[type=number]'),
            was = JSON.stringify(P.get(id));
          if (!c) bad.push(id + ' has nothing to press');
          else if (c.type === 'checkbox') c.checked = !c.checked;
          else if (c.tagName === 'SELECT')
            c.value = [...c.options]
              .map((o) => o.value)
              .filter((v) => v !== c.value)
              .pop();
          else if (tables.includes(id)) {
            const step = +c.step || 1;
            c.value = +c.value + (c.max && +c.value + step > +c.max ? -step : step);
          } else c.value = +c.value === +c.max ? c.min : c.max;
          if (c) c.dispatchEvent(new Event('change', { bubbles: true }));
          if (JSON.stringify(P.get(id)) === was) bad.push(`${id} stays ${was}`);
        }
      for (const [, ids] of P.GROUPS) for (const id of ids) want[id] = JSON.stringify(P.get(id));
      return { bad, n, want, count: P.count() };
    });
    must(!r.bad.length, r.bad.join('; '));
    must(r.n > 50 && r.count > 40, `only ${r.n} settings, ${r.count} changed`);
    await shot(p, 'settings');
    await wait(1200);
    await p.reload({ waitUntil: 'load' });
    await until(p, () => window.__mm && window.__mm.F, 'the world did not come up', 30);
    await parts(p);
    const lost = await p.evaluate((want) => {
      const { P } = window.__is.engine;
      return Object.keys(want).filter((id) => JSON.stringify(P.get(id)) !== want[id]);
    }, r.want);
    must(!lost.length, 'forgotten after a new start of the page: ' + lost.join(', '));
    await hangar(p);
    await press(p, W.fsAll, '#hangar');
    await until(p, () => document.querySelector('.fs-group'), 'the window of the settings does not open again');
    await press(p, W.fsAnew, '#hangar');
    const left = await p.evaluate(() => {
      const { P } = window.__is.engine;
      return Object.keys(P.D).filter((id) => P.shown(id) && P.changed(id));
    });
    must(!left.length, 'not as on the first day: ' + left.join(', '));
    await shut(p);
  },
);

see('what stands over the picture is there or not, bigger or smaller, as the pilot wants it', async () => {
  const p = await open(await player('Pia'), PC);
  await parts(p);
  await fly(p);
  // is it to be seen, once it has something to say
  const seen = (q) =>
    p.evaluate((q) => {
      const e = document.querySelector(q),
        h = e.hidden;
      e.hidden = false;
      const s = getComputedStyle(e).display !== 'none';
      e.hidden = h;
      return s;
    }, q);
  for (const [id, q] of [
    ['screen.mode', '#fl-mark'],
    ['screen.speed', '#fl-air'],
    ['screen.coins', '#fl-coins'],
    ['screen.lap', '#fl-lap'],
    ['screen.goal', '#fl-goal'],
    ['screen.names', '#fly-names'],
  ]) {
    must(await seen(q), `${q} is not there at first`);
    await set(p, { [id]: false });
    must(!(await seen(q)), `${id} is off and ${q} is still there`);
    await set(p, { [id]: true });
    must(await seen(q), `${id} is on again and ${q} does not come back`);
  }
  const size = () => p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('fl-tip')).fontSize)),
    small = await size();
  await set(p, { 'screen.big': true });
  must((await size()) > small * 1.2, `screen.big: ${small} and ${await size()}`);
  const tip = () => p.evaluate(() => window.__is.tips.tip(performance.now()));
  must(await tip(), 'nobody says how one flies');
  await set(p, { 'screen.tips': false });
  must(!(await tip()), 'screen.tips is off and it still says: ' + (await tip()));

  const mark = () =>
    p.evaluate(() => {
      const e = document.getElementById('fl-dot'),
        s = getComputedStyle(e);
      return { in: e.innerHTML, w: parseFloat(s.width), color: s.color, opacity: +s.opacity };
    });
  const looks = new Set();
  for (const v of ['dot', 'cross', 'circle', 'ringDot']) {
    await set(p, { 'crosshair.shape': v });
    looks.add((await mark()).in);
  }
  must(looks.size === 4 && !looks.has(''), 'crosshair.shape: two of the four look alike');
  const a = await mark();
  await set(p, { 'crosshair.size': 10, 'crosshair.color': 'red', 'crosshair.opacity': 0.3 });
  const b = await mark();
  must(b.w > a.w * 3, `crosshair.size: ${a.w} and ${b.w}`);
  must(b.color !== a.color && /^rgb\(2\d\d, \d\d?, /.test(b.color), 'crosshair.color: ' + b.color);
  must(Math.abs(b.opacity - 0.3) < 0.01, 'crosshair.opacity: ' + b.opacity);
  await shot(p, 'settings-mark');
  await set(p, { 'crosshair.shape': 'off' });
  must(!(await mark()).in, 'crosshair.shape is off and it is still there');

  // the motors: two voices that somebody hears, or none
  const voices = () =>
    p.evaluate(async () => {
      const { seat, motor } = window.__is,
        real = Object.getOwnPropertyDescriptor(seat.app, 'AC'),
        A = new OfflineAudioContext(1, 4410, 44100),
        make = A.createOscillator.bind(A);
      let n = 0;
      A.createOscillator = () => (n++, make());
      motor.hum(false);
      Object.defineProperty(seat.app, 'AC', { value: A, configurable: true });
      motor.hum(true);
      motor.hum(false);
      if (real) Object.defineProperty(seat.app, 'AC', real);
      else delete seat.app.AC;
      return n;
    });
  must((await voices()) === 2, 'the motors are not heard');
  await set(p, { 'sound.motors': false });
  must((await voices()) === 0, 'sound.motors is off and they are heard');
  await shut(p);
});

see('after a crash the drone comes back when and where the pilot wants it', async () => {
  const p = await open(await player('Kim'), PC);
  await parts(p);
  await fly(p);
  const now = () =>
      p.evaluate(() => ({
        state: window.__is.seat.seat.ride.state,
        pos: [...window.__is.seat.pos],
        home: { ...window.__is.cockpit.home },
      })),
    crash = () => p.evaluate(() => window.__is.seat.seat.ride.sim.events.push({ type: 'crash' })),
    back = async (most) => {
      const t = Date.now();
      await until(p, () => window.__is.seat.seat.ride.state === 'broken', 'it does not break', 2);
      while ((await now()).state === 'broken') {
        if (Date.now() - t > most * 1000) return 0;
        await wait(50);
      }
      return (Date.now() - t) / 1000;
    };
  await set(p, { 'respawn.auto': false });
  await crash();
  must((await back(4)) === 0, 'respawn.auto is off and it comes back by itself');
  await key(p, 'KeyR');
  await until(p, () => window.__is.seat.seat.ride.state !== 'broken', 'the key does not bring it back', 3);
  await set(p, { 'respawn.auto': true, 'respawn.delayS': 0.5 });
  await crash();
  const soon = await back(6);
  await set(p, { 'respawn.delayS': 4 });
  await crash();
  const late = await back(8);
  must(soon > 0 && soon < 2.5 && late > 3.5, `respawn.delayS: half a second took ${soon}, four took ${late}`);
  // it lies on its back and does not move: it goes back by itself, or waits for the key
  const lies = async (on) => {
    await set(p, { 'respawn.unstuck': on, 'respawn.target': 'start' });
    return p.evaluate(async () => {
      const { seat, pos } = window.__is.seat,
        own = Object.getOwnPropertyDescriptor(seat.ride, 'state');
      let asked = 0;
      Object.defineProperty(seat.ride, 'state', { configurable: true, get: () => (asked++, 'stuck'), set() {} });
      const at = [...pos],
        home = window.__is.cockpit.home;
      for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
      Object.defineProperty(seat.ride, 'state', own);
      return {
        asked,
        far: Math.hypot(at[0] - pos[0], at[2] - pos[2]),
        home: Math.hypot(home.x - pos[0], home.z - pos[2]),
      };
    });
  };
  await p.keyboard.down('KeyW');
  await wait(2500);
  await p.keyboard.up('KeyW');
  const stays = await lies(false),
    goes = await lies(true);
  must(
    stays.asked > 5 && stays.home > 3,
    `respawn.unstuck is off and it goes back by itself: ${JSON.stringify(stays)}`,
  );
  must(goes.home < 1.5, `respawn.unstuck: it stays where it is stuck: ${JSON.stringify(goes)}`);
  // a way of some seconds, and then back a little, back much, back to the start
  const far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]),
    trip = async (o) => {
      await set(p, { 'respawn.delayS': 0.5, 'respawn.target': 'start', ...o });
      await p.evaluate(() => window.__is.cockpit.restart());
      await key(p, 'Space', 1500);
      await p.keyboard.down('KeyW');
      await wait(5000);
      await p.keyboard.up('KeyW');
      const at = (await now()).pos;
      await crash();
      must(await back(6), 'it does not come back');
      const r = await now();
      return { back: far(at, r.pos), home: far([r.home.x, 0, r.home.z], r.pos), way: far(at, [r.home.x, 0, r.home.z]) };
    };
  const one = await trip({ 'respawn.target': 'rewind', 'respawn.rewindS': 1 }),
    four = await trip({ 'respawn.target': 'rewind', 'respawn.rewindS': 4 }),
    start = await trip({ 'respawn.target': 'start' });
  must(four.way > 8, `it flew only ${four.way.toFixed(1)} metres`);
  must(
    four.back > one.back + 3,
    `respawn.rewindS: one second is ${one.back.toFixed(1)} metres, four are ${four.back.toFixed(1)}`,
  );
  must(
    start.home < 1.5 && one.home > 4,
    `respawn.target: ${start.home.toFixed(1)} and ${one.home.toFixed(1)} metres from the start`,
  );
  await shut(p);
});

see(
  'the brake, the speed of the keys, the mouse, the delay of the picture and of the sticks are felt in the hands',
  async () => {
    const p = await open(await player('Leo'), PC);
    await parts(p);
    const r = await p.evaluate(async () => {
      const { solid: M, drone: Drone, seat, instruments: I, engine: E } = window.__is,
        RAD = Math.PI / 180,
        real = performance.now;
      let t = real.call(performance);
      // a wide flat field; wall: one stands thirty metres to the north. The clock of the page is ours while something flies here
      const field = (wall) => {
        const solid = new M.Space();
        solid.ground = () => 0;
        if (wall) solid.put('wall', [M.box(0, 25, -30, 60, 50, 1)]);
        return {
          id: 'x',
          size: { x0: -3000, z0: -3000, x1: 3000, z1: 3000, low: 0, high: 500 },
          solid,
          ground: solid.ground,
          water: null,
          nature: null,
        };
      };
      const air = (o, wall) => {
        window.__set(o);
        const ride = Drone.make({ like: 'five' }, field(wall));
        ride.put(0, 3, 0, 0);
        const x = { ride, most: 0, near: 1e9, broken: false };
        x.fly = (s, h) => {
          performance.now = () => t;
          for (let i = 0; i < s * 60; i++) {
            t += 1000 / 60;
            ride.step(h.raw ? h : { forward: 0, strafe: 0, turn: 0, lift: 0, ...h }, 1 / 60, t);
            x.most = Math.max(x.most, Math.hypot(ride.at.v[0], ride.at.v[2]));
            x.near = Math.min(x.near, 29.5 + ride.at.z);
            x.broken = x.broken || ride.state === 'broken';
          }
          delete performance.now;
          return x;
        };
        return x;
      };
      const out = {},
        P = E.P;
      seat.set.by = 'keys';
      for (const on of [true, false]) {
        const x = air({ 'crash.brake': on }, true).fly(1, { lift: 1 }).fly(6, { forward: 1 });
        out['brake ' + on] = { near: x.near, broken: x.broken };
      }
      for (const v of ['slow', 'normal', 'fast'])
        out[v] = air({ 'crash.brake': true, 'input.gameSpeed': v }).fly(1, { lift: 1 }).fly(5, { forward: 1 }).most;
      window.__set({ 'input.gameSpeed': 'normal' });
      for (const v of [false, true]) {
        const x = air({ 'input.mouseInvertY': v }).fly(1, { lift: 1 }),
          a = x.ride.easy.gimbalDeg;
        x.ride.aim(0, 60);
        out['mouse ' + v] = x.ride.easy.gimbalDeg - a;
      }
      // the picture of a drone with a radio is as late as the link of its goggles
      seat.set.by = 'radio';
      out.links = {};
      for (const v of P.D['camera.fpvLink'].options.filter((o) => o !== 'custom')) {
        window.__set({ 'camera.fpvLink': v });
        out.links[v] = [I.cfg.lag.video, I.cfg.lag.control];
      }
      const { G } = E;
      for (const ms of [0, 200]) {
        const x = air({ 'camera.linkVideoMs': ms, 'camera.linkControlMs': 0 }),
          raw = (roll, pitch, up, arm) => ({
            raw: new Float32Array([roll, pitch, up, 0, arm, G.MODE_CHANNEL.angle, 0, 0]),
          });
        x.fly(0.1, raw(0, 0, -1, -1))
          .fly(0.3, raw(0, 0, -1, 1))
          .fly(1, raw(0, 0, 0.1, 1))
          .fly(2, raw(0, 0.7, -0.2, 1));
        const e = x.ride.eye,
          v = Math.hypot(...x.ride.at.v);
        out['video ' + ms] = {
          late: Math.hypot(e.p[0] - x.ride.at.x, e.p[1] - x.ride.at.y, e.p[2] - x.ride.at.z) / v,
          v,
        };
      }
      return out;
    });
    must(r['brake true'].near > 0.2 && !r['brake true'].broken, 'crash.brake: it runs into the wall');
    must(
      r['brake false'].broken || r['brake false'].near < 0.3,
      'crash.brake is off and it still stops before the wall',
    );
    must(r.slow * 1.2 < r.normal && r.normal * 1.2 < r.fast, `input.gameSpeed: ${r.slow}, ${r.normal}, ${r.fast}`);
    must(r['mouse false'] * r['mouse true'] < 0, 'input.mouseInvertY: the mouse looks the same way');
    must(
      new Set(Object.values(r.links).map(String)).size > 3 && String(r.links.off) === '0,0',
      'camera.fpvLink: ' + JSON.stringify(r.links),
    );
    must(
      r['video 0'].late < 0.02 && Math.abs(r['video 200'].late - 0.2) < 0.04,
      'camera.linkVideoMs: ' + JSON.stringify([r['video 0'], r['video 200']]),
    );
    await shut(p);
  },
);
see(
  'a radio: the drone hears the sticks as late as its link is, and a throttle that rests in the middle holds the height',
  async () => {
    const p = await open(await player('Tom'), PC, { init: PAD });
    await parts(p);
    await hangar(p);
    await plug(p);
    await p.evaluate(async () => (window.__is.sticks = await import('/world/sticks.js')));
    await press(p, [W.flFly || 'Fly', 'Fly', W.flGoOn, W.flTake]);
    await until(p, () => window.__mm.F.on && window.__mm.F.state.st === 'fly', 'the drone does not start', 20);
    // from the hand to the drone, in milliseconds
    const late = () =>
      p.evaluate(async () => {
        const { seat } = window.__is,
          pad = window.__pad.axes,
          said = () => seat.seat.ride.sim.ch[0]; // what the model hears: the delay of the link lies between the sticks and it (drone.js, time)
        pad[0] = 0;
        await new Promise((r) => setTimeout(r, 700));
        const t = performance.now();
        pad[0] = 0.8;
        while (Math.abs(said()) < 0.4 && performance.now() - t < 2000)
          await new Promise((r) => requestAnimationFrame(r));
        pad[0] = 0;
        return performance.now() - t;
      });
    const now = await late();
    await set(p, { 'camera.linkControlMs': 200 });
    const then = await late();
    must(
      now < 150 && then - now > 130 && then < 420,
      `camera.linkControlMs: ${now.toFixed(0)} and with 200 more ${then.toFixed(0)}`,
    );
    await set(p, { 'camera.linkControlMs': 0 });
    const climb = async (style, rest) => {
      await set(p, { 'input.throttleStyle': style });
      await p.evaluate(() => window.__is.cockpit.restart());
      await put(p, { ...REST, 2: rest, 4: -1 });
      await wait(500);
      await put(p, { 4: 1 });
      await wait(500);
      await put(p, { 2: 0.7 });
      await wait(900);
      await put(p, { 2: 0 });
      await wait(700);
      const y = () => p.evaluate(() => window.__is.seat.pos[1]),
        a = await y();
      await wait(1500);
      const r = (await y()) - a;
      await put(p, { ...REST, 4: -1 });
      return r;
    };
    const middle = await climb('centred', 0),
      bottom = await climb('zero', -1);
    must(
      Math.abs(middle) < 1.5 && Math.abs(bottom) > 4,
      `input.throttleStyle: in 1.5 seconds ${middle.toFixed(1)} and ${bottom.toFixed(1)} metres`,
    );
    await shut(p);
  },
);
await done();
