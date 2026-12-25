// Everything one can sit in, with everything one can hold: the drone and the vehicles of the garage with keys, with a finger and with a radio that is
// set up in the same minute, the ready vehicles that an AI takes with one line, and a stranger who wants the seat of somebody else.
//   node living/tools/browser/drive.mjs <address of a world of this computer> [folder for pictures] [words of the name of a check]
import {
  PC,
  PHONE,
  ai,
  done,
  finger,
  key,
  must,
  open,
  ours,
  player,
  press,
  see,
  shot,
  shut,
  text,
  until,
  wait,
  words as W,
} from './browser.mjs';

const GARAGE = { car: W.fl_car, offroad: W.fl_offroad, boat: W.fl_boat, ship: W.fl_ship, submarine: W.fl_submarine };
const DEEP = ['ship', 'submarine']; // what goes up and down as well
const at = (p) =>
  p.evaluate(() => {
    const s = window.__mm.F.state,
      a = s.ride && s.ride.at;
    return {
      on: window.__mm.F.on,
      st: s.st,
      kind: s.ride && s.ride.kind,
      pos: [...s.pos],
      v: a ? Math.hypot(...a.v) : 0,
      yaw: a ? a.yaw : 0,
    };
  });
const up = (p, what) =>
  until(p, () => window.__mm.F.on && window.__mm.F.state.st === 'fly', `${what} does not start`, 20);
const far = (a, b) => Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]);
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)));
const hangar = async (p) => {
  if (await p.evaluate(() => document.getElementById('hangar').hidden))
    await p.evaluate(() => document.getElementById('fly').click());
  await until(p, () => !document.getElementById('hangar').hidden, 'the window of the flight does not open');
  await wait(400);
};
const out = async (p) => {
  await p.evaluate(() => window.__mm.F.land());
  await until(p, () => !window.__mm.F.on, 'nobody gets out');
  await wait(500);
};
// goes, turns: the same for every hand. hold: what makes it go, bend: what turns it, let: lets everything go
async function trip(p, what, { hold, bend, let: free }) {
  await up(p, what);
  await wait(700);
  const a = await at(p),
    soon = async (f, or) => {
      let now;
      for (let i = 0; i < 40; i++) {
        await wait(200);
        now = await at(p);
        if (f(now)) return now;
      }
      throw new Error(or(now));
    };
  await hold();
  const b = await soon(
    (n) => far(a, n) > 3,
    (n) => `${what} went only ${far(a, n).toFixed(1)} metres in eight seconds`,
  );
  await bend();
  await soon(
    (n) => turned(b, n) > 0.15,
    (n) => `${what} turned only by ${turned(b, n).toFixed(2)} in eight seconds`,
  );
  await shot(p, `drive-${what.replace(/\W+/g, '-')}`);
  await free();
  must((await p.evaluate(() => window.__mm.F.state.pos.every(Number.isFinite))) === true, `${what} is nowhere`);
  await out(p);
}

for (const like of Object.keys(GARAGE)) {
  see(`${like}: get in, go, turn and get out with the keys`, async () => {
    const p = await open(await player('Ola'), PC);
    await hangar(p);
    await press(p, GARAGE[like], '#hangar');
    await wait(300);
    await press(p, W.flGetIn);
    const turn = DEEP.includes(like) ? 'KeyE' : 'KeyD'; // what flies goes sideways with D and turns with E
    await trip(p, `${like} with keys`, {
      hold: () => p.keyboard.down('KeyW'),
      bend: () => p.keyboard.down(turn),
      async let() {
        await p.keyboard.up(turn);
        await p.keyboard.up('KeyW');
      },
    });
    await shut(p);
  });
  see(`${like}: get in, go, turn and get out with a finger on a phone`, async () => {
    const p = await open(await player('Ewa'), PHONE);
    await hangar(p);
    await press(p, GARAGE[like], '#hangar');
    await wait(300);
    await press(p, W.flTouch);
    await press(p, W.flGetIn);
    const f = await finger(p);
    await trip(p, `${like} with a finger`, {
      // the right thumb goes, the left one turns, as in the drone; what rolls and swims turns with either of them
      async hold() {
        await f.put([100, 640], [290, 640]);
        await f.move([100, 640], [290, 582]);
      },
      bend: () => f.move([150, 640], [DEEP.includes(like) ? 290 : 330, 600]),
      let: () => f.lift(),
    });
    await shut(p);
  });
}

const drone = async (p) => {
  await hangar(p);
  await press(p, GARAGE.car, '#hangar');
  await press(p, W.flDrone, '#hangar');
  await wait(300);
};
see('drone: take off, fly, turn and land with the keys', async () => {
  const p = await open(await player('Kim'), PC);
  await drone(p);
  await press(p, [W.flTake, W.flGoOn]);
  await up(p, 'the drone');
  await key(p, 'Space', 1200);
  const a = await at(p);
  await p.keyboard.down('KeyW');
  await wait(2000);
  const b = await at(p);
  await shot(p, 'drive-drone');
  await p.keyboard.up('KeyW');
  must(far(a, b) > 4, `the drone flew only ${far(a, b).toFixed(1)} metres in two seconds`);
  must((await text(p, '#fl-ui, #fly-ui')).length > 5, 'nothing stands over the picture of the flight');
  await out(p);
  await shut(p);
});
see('drone: take off and fly with two thumbs on a phone', async () => {
  const p = await open(await player('Pia'), PHONE);
  await drone(p);
  await press(p, W.flTouch);
  await press(p, [W.flTake, W.flGoOn]);
  await up(p, 'the drone');
  const f = await finger(p),
    a = await at(p);
  await f.put([100, 640], [290, 640]);
  await f.move([100, 580], [290, 582]);
  await wait(2200);
  const b = await at(p);
  await shot(p, 'drive-drone-phone');
  await f.lift();
  must(
    far(a, b) > 3 && b.pos[1] > a.pos[1],
    `the drone went ${far(a, b).toFixed(1)} metres and ${(b.pos[1] - a.pos[1]).toFixed(1)} up`,
  );
  await out(p);
  await shut(p);
});

// a radio in USB joystick mode, as Chrome shows it: what the sticks say stands in window.__pad
const PAD = () => {
  const pad = (window.__pad = { axes: [0, 0, -1, 0, -1, -1, 0, 0], buttons: Array(24).fill(0) });
  navigator.getGamepads = () => [
    {
      id: 'RadioMaster TX16S Joystick (Vendor: 1209 Product: 4f54)',
      index: 0,
      connected: true,
      mapping: '',
      timestamp: performance.now(),
      axes: [...pad.axes],
      buttons: pad.buttons.map((v) => ({ pressed: !!v, touched: !!v, value: v })),
    },
    null,
    null,
    null,
  ];
};
const AXIS = { roll: 0, pitch: 1, throttle: 2, yaw: 3, arm: 4 },
  REST = { 0: 0, 1: 0, 2: -1, 3: 0 };
const put = (p, o) =>
  p.evaluate((o) => {
    for (const [i, v] of Object.entries(o)) window.__pad.axes[i] = v;
  }, o);
// does what the window of the radio asks for, stick by stick
async function wizard(p) {
  await p.evaluate(async () => {
    window.__radio = await window.__mm.F.radio();
  });
  let last = '',
    since = Date.now();
  for (let i = 0; i < 400; i++) {
    const s = await p.evaluate(() => {
      const w = window.__radio.wiz && window.__radio.wiz.state;
      return (
        w && {
          id: w.id,
          stage: w.stage,
          what: w.target && w.target.what,
          dir: w.target && w.target.dir,
          next: w.can.next,
        }
      );
    });
    if (s && s.id === 'check') return;
    const now = JSON.stringify(s);
    if (now !== last) {
      last = now;
      since = Date.now();
    }
    if (Date.now() - since > 12000) break;
    const side = s && { up: 1, right: 1, down: -1, left: -1 }[s.dir];
    if (!s) await wait(50);
    else if (s.stage === 'ready' && Date.now() - since < 800) await put(p, REST);
    else if (s.dir === 'stir' && !s.next)
      await put(p, { 0: Math.cos(i), 1: Math.sin(i), 2: Math.cos(i), 3: Math.sin(i) });
    else if (s.id === 'arm' && s.stage !== 'done') await put(p, { ...REST, 4: i % 16 < 8 ? 1 : -1 });
    else if (AXIS[s.what] !== undefined && s.stage !== 'done') await put(p, { [AXIS[s.what]]: side || 0 });
    else await put(p, REST);
    await wait(120);
  }
  throw new Error('setting up the radio stands still at ' + last);
}
see('a radio on the cable is set up by its window, and then steers the car, the boat and the ship', async () => {
  const p = await open(await player('Leo'), PC, { init: PAD });
  await hangar(p);
  await press(p, GARAGE.car, '#hangar');
  await press(p, W.flRadio);
  await wait(1200);
  await press(p, W.flPad);
  await wait(500);
  await put(p, { 0: 0.9 });
  await wait(600);
  await put(p, { 0: 0 });
  await wizard(p);
  await put(p, { ...REST, 4: -1 });
  await wait(900);
  await shot(p, 'radio-check');
  await press(p, [W.flFly || 'Fly', 'Fly', W.flGoOn]);
  for (const like of ['car', 'boat', 'ship']) {
    if (like !== 'car') {
      await hangar(p);
      await press(p, GARAGE[like], '#hangar');
      await press(p, [W.flGetIn, W.flGoOn]);
    }
    const mid = DEEP.includes(like) ? 0 : -1;
    await trip(p, `${like} with a radio`, {
      hold: () => put(p, DEEP.includes(like) ? { 1: 1, 2: 0.6 } : { 1: 1 }),
      bend: () => put(p, DEEP.includes(like) ? { 3: 0.8, 2: 0 } : { 0: 0.8 }),
      let: () => put(p, { 0: 0, 1: 0, 2: mid, 3: 0 }),
    });
  }
  await shut(p);
});

const board = (p, name) =>
  p.evaluate((n) => {
    const a = [...window.__mm.A.values(), ...(window.__mm.ST || [])].find((a) => a.d.name === n);
    if (a) window.__mm.F.board(a);
    return !!a;
  }, name);
see('the ready vehicles that an AI takes with one line stand there, and a person drives each of them', async () => {
  const ina = await player('Ina'),
    names = [];
  for (const id of ['yacht', 'dragon', 'moon-drone']) {
    const r = await ai(ina, 'make?use=' + id);
    must(/^DONE/.test(r), `${id}: ${r.slice(0, 160)}`);
  }
  const p = await open(ina, PC);
  await until(
    p,
    () => [...window.__mm.A.values(), ...window.__mm.ST].filter((a) => a.d.ride).length >= 3,
    'the three vehicles are not on the page',
    15,
  );
  names.push(
    ...(await p.evaluate(() =>
      [...window.__mm.A.values(), ...window.__mm.ST].filter((a) => a.d.ride).map((a) => a.d.name),
    )),
  );
  for (const n of names.slice(0, 3)) {
    must(await board(p, n), 'there is no ' + n);
    await up(p, n);
    const a = await at(p);
    await p.keyboard.down('Space');
    await p.keyboard.down('KeyW');
    await wait(2200);
    const b = await at(p);
    await shot(p, 'drive-' + n.replace(/\W+/g, '-'));
    await p.keyboard.up('KeyW');
    await p.keyboard.up('Space');
    must(far(a, b) > 2, `${n} went only ${far(a, b).toFixed(1)} metres`);
    await out(p);
  }
  await shut(p);
});
see('the seat of somebody else stays theirs, and everybody sees who drives', async () => {
  const ann = await player('Ann'),
    ben = await player('Ben');
  must(/^DONE/.test(await ai(ann, 'make?use=yacht')), 'no yacht');
  const a = await open(ann, PC, { apart: true }),
    name = await (async () => {
      await until(
        a,
        () => [...window.__mm.A.values(), ...window.__mm.ST].some((x) => x.d.ride),
        'the yacht is not there',
        15,
      );
      return a.evaluate(() => [...window.__mm.A.values(), ...window.__mm.ST].find((x) => x.d.ride).d.name);
    })(),
    [x, z] = await a.evaluate((n) => {
      const t = [...window.__mm.A.values(), ...window.__mm.ST].find((t) => t.d.name === n);
      return [t.x, t.z];
    }, name);
  must(await board(a, name), 'no yacht on the page of its player');
  await up(a, name);
  const b = await open(ben, PC, { apart: true });
  await b.evaluate((x, z) => window.__mm.look(x, z, 50), x, z);
  await until(
    b,
    (n) => [...window.__mm.A.values(), ...window.__mm.ST].some((t) => t.d.name === n),
    'the other one does not see the yacht',
    15,
    name,
  );
  await board(b, name);
  await wait(1500);
  must((await at(a)).on, 'the one who drove was thrown out');
  must(!(await at(b)).on, 'two people sit on one seat');
  must(
    (await text(b, '#toast')).includes(W.flSeatTaken),
    'the other one is not told why: ' + (await text(b, '#toast')),
  );
  await shut(a);
  await shut(b);
});
if (!ours) {
  console.log('drive.mjs makes players: only for a world of this computer');
  process.exit(2);
}
await done();
