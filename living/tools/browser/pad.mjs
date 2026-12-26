// A made-up radio for the checks in a real browser: a page opened with { init: PAD } finds it on the cable, plug() sets it up through the window of the
// game as a person would, and put() moves its sticks.
import { press, wait, words as W } from './browser.mjs';

// a radio in USB joystick mode, as Chrome shows it: what the sticks say stands in window.__pad
export const PAD = () => {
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
const AXIS = { roll: 0, pitch: 1, throttle: 2, yaw: 3, arm: 4 };
export const REST = { 0: 0, 1: 0, 2: -1, 3: 0 };
export const put = (p, o) =>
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
// from the window of the flight to a radio that is set up: chosen, seen, and led through its window
export async function plug(p) {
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
}
