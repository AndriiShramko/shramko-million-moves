// The race and the flight as a guest meets them: by the link of the race or by the button, without an account, with the keys. Counts how many pictures a
// second are drawn. Works on the running game too: nobody is made, no lap is finished.
//   node living/tools/browser/race.mjs <address> [folder for pictures]
import { PC, done, must, open, press, see, shot, shut, until, wait, words as W } from './browser.mjs';

// pictures a second while something is held, and the longest one
const pictures = (p, ms) =>
  p.evaluate(
    (ms) =>
      new Promise((ok) => {
        const l = [],
          t0 = performance.now();
        let a = t0;
        const go = (t) => {
          l.push(t - a);
          a = t;
          if (t - t0 < ms) return requestAnimationFrame(go);
          l.shift();
          l.sort((x, y) => x - y);
          ok({
            second: Math.round((l.length / l.reduce((x, y) => x + y, 0)) * 1000),
            worst: Math.round(l[Math.floor(l.length * 0.99)]),
          });
        };
        requestAnimationFrame(go);
      }),
    ms,
  );
const SLOW = 15; // pictures a second: below that nobody steers any more, on any computer with a graphics card

see('a guest who follows the link of the race sits in a car and drives', async () => {
  const p = await open(null, PC, { at: '/world/?race' }),
    race = () =>
      p.evaluate(async () => {
        const { race: r } = await import('/world/race-state.js');
        return { on: r.on, st: r.st, x: r.c && r.c.x, z: r.c && r.c.z };
      });
  await until(
    p,
    async () => (await import('/world/race-state.js')).race.on,
    'the link of the race does not lead into the race',
    20,
  );
  await wait(6000); // the lights
  const a = await race();
  await p.keyboard.down('ArrowUp');
  const f = await pictures(p, 5000);
  await p.keyboard.down('ArrowRight');
  await wait(200);
  await p.keyboard.up('ArrowRight');
  await wait(1500);
  const b = await race();
  await shot(p, 'race');
  await p.keyboard.up('ArrowUp');
  console.log(`     ${f.second} pictures a second in the race, the slowest ${f.worst} ms`);
  must(
    Math.hypot(b.x - a.x, b.z - a.z) > 15,
    `the car drove only ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} metres in six seconds`,
  );
  must(f.second >= SLOW, `only ${f.second} pictures a second`);
  await shut(p);
});

see('a guest presses "fly", takes off with the drone and flies', async () => {
  const p = await open(null, PC),
    pos = () =>
      p.evaluate(() => ({ on: window.__mm.F.on, st: window.__mm.F.state.st, pos: [...window.__mm.F.state.pos] }));
  await p.evaluate(() => document.getElementById('fly').click());
  await until(p, () => !document.getElementById('hangar').hidden, 'the window of the flight does not open');
  await press(p, W.flDrone, '#hangar');
  await wait(300);
  await press(p, [W.flTake, W.flGoOn]);
  await until(p, () => window.__mm.F.on && window.__mm.F.state.st === 'fly', 'the drone does not start', 25);
  await p.keyboard.down('Space');
  await wait(1000);
  await p.keyboard.up('Space');
  const a = await pos();
  await p.keyboard.down('KeyW');
  const f = await pictures(p, 5000);
  const b = await pos();
  await shot(p, 'flight');
  await p.keyboard.up('KeyW');
  console.log(`     ${f.second} pictures a second in the flight, the slowest ${f.worst} ms`);
  must(Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 6, 'the drone does not fly');
  must(f.second >= SLOW, `only ${f.second} pictures a second`);
  await shut(p);
});
await done();
