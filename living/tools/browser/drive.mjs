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
import { PAD, REST, plug, put } from './pad.mjs';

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

see(
  'a radio on the cable is set up by its window, and then steers the drone and everything in the garage',
  async () => {
    const p = await open(await player('Leo'), PC, { init: PAD });
    // with the drone chosen the window asks for four sticks, and those drive everything; with a car it would ask for a wheel and a trigger
    await drone(p);
    await plug(p);
    await shot(p, 'radio-check');
    await press(p, W.flSave);
    // the motors of the drone run only once the throttle is down and the switch has been put over
    await put(p, { ...REST, 4: -1 });
    await trip(p, 'the drone with a radio', {
      async hold() {
        // on a busy computer a late frame of the radio stops the motors before they run: then the switch goes over once more
        for (let i = 0; i < 6 && (await p.evaluate(() => window.__mm.F.state.ride.state)) !== 'ok'; i++) {
          await put(p, { 4: -1 });
          await wait(400);
          await put(p, { 4: 1 });
          await wait(400);
        }
        await put(p, { 2: 0.1 });
        await wait(900);
        await put(p, { 1: 0.5, 2: -0.1 });
      },
      bend: () => put(p, { 1: 0, 3: 0.6 }),
      let: () => put(p, { ...REST, 4: -1 }),
    });
    for (const like of ['car', 'offroad', 'boat', 'ship', 'submarine']) {
      await hangar(p);
      await press(p, GARAGE[like], '#hangar');
      await press(p, [W.flGetIn, W.flGoOn]);
      const mid = DEEP.includes(like) ? 0 : -1;
      await trip(p, `${like} with a radio`, {
        hold: () => put(p, DEEP.includes(like) ? { 1: 1, 2: 0.6 } : { 1: 1 }),
        bend: () => put(p, DEEP.includes(like) ? { 3: 0.8, 2: 0 } : { 0: 0.8 }),
        let: () => put(p, { 0: 0, 1: 0, 2: mid, 3: 0 }),
      });
    }
    await shut(p);
  },
);

// a vehicle by its number: other checks make the same ones beside this one, and they are called the same
const made = async (who, use) => {
  const r = await ai(who, 'make?use=' + use),
    id = /#(\d+) /.exec(r);
  must(/^DONE/.test(r) && id, `${use}: ${r.slice(0, 160)}`);
  return Number(id[1]);
};
const there = (p, id, or) =>
  until(p, (n) => [...window.__mm.A.values(), ...window.__mm.ST].some((a) => a.id === n), or, 15, id);
const board = (p, id) =>
  p.evaluate((n) => {
    window.__mm.F.board([...window.__mm.A.values(), ...window.__mm.ST].find((a) => a.id === n));
  }, id);
see('the ready vehicles that an AI takes with one line stand there, and a person drives each of them', async () => {
  const ina = await player('Ina'),
    ids = {};
  for (const use of ['yacht', 'dragon', 'moon-drone']) ids[use] = await made(ina, use);
  const p = await open(ina, PC);
  for (const [n, id] of Object.entries(ids)) {
    await there(p, id, `the ${n} is not on the page`);
    await board(p, id);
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
    ben = await player('Ben'),
    yacht = await made(ann, 'yacht');
  const a = await open(ann, PC, { apart: true });
  await there(a, yacht, 'the yacht is not there');
  const [x, z] = await a.evaluate((n) => {
    const t = [...window.__mm.A.values(), ...window.__mm.ST].find((t) => t.id === n);
    return [t.x, t.z];
  }, yacht);
  await board(a, yacht);
  await up(a, 'the yacht');
  const b = await open(ben, PC, { apart: true });
  await b.evaluate((x, z) => window.__mm.look(x, z, 50), x, z);
  await there(b, yacht, 'the other one does not see the yacht');
  await board(b, yacht);
  // the server says whose seat it is; how long its answer takes is not what this looks at
  await until(
    b,
    (t) => document.querySelector('#toast').textContent.includes(t),
    'two people sit on one seat, or the other one is not told why',
    15,
    W.flSeatTaken,
  );
  await wait(300);
  must(!(await at(b)).on, 'two people sit on one seat');
  must((await at(a)).on, 'the one who drove was thrown out');
  await shut(a);
  await shut(b);
});
if (!ours) {
  console.log('drive.mjs makes players: only for a world of this computer');
  process.exit(2);
}
await done();
