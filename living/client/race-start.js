// A start as the others in the world see it: the button over the cars that wait there, and a tap on one of them.
import * as KART from './karting.js';
import { chips, choose, into, kinds, pick } from './race-guest.js';
import { clock } from './race-net.js';
import { V } from './race-others.js';
import { crater, places } from './race-places.js';
import { take } from './race-seat.js';
import { $, app, hyp, race, target, txt } from './race-state.js';
import * as stage from './stage.js';
import * as STARTS from './starts.js';
import { WORDS as S } from './words.js';

let over, sitB, withB;
let door = null;
// what the buttons over the start show now
let row = '';
// the next start for everybody together, when the maker has set one: in how many ms
const soon = (z, t) => {
  const n = STARTS.next(z.d, t);
  return n > t ? n - t : 0;
};
// the words and buttons at the foot of the page stay free: the button over a start never comes lower than they are
let foot = 1e9,
  footAt = 0;

function sit(now) {
  door = null;
  if (!app.fly.on && !race.going && !app.covered()) {
    let bd = 1e9;
    const cm = app.cam;
    for (const z of places()) {
      if (!z.near || !(z === crater ? app.level() === 0 : app.vis(z.level))) continue;
      const d = hyp(z.mid[0] - target.x, z.mid[2] - target.z);
      if (d >= bd) continue;
      V.set(...z.door).applyMatrix4(cm.matrixWorldInverse);
      const far = -V.z;
      V.applyMatrix4(cm.projectionMatrix);
      if (far < 1 || far > (z === crater ? 190 : 110) || Math.abs(V.x) > 0.8 || V.y > 0.72 || V.y < -0.62) continue;
      bd = d;
      door = z;
      door.sx = ((V.x + 1) / 2) * innerWidth;
      door.sy = ((1 - V.y) / 2) * innerHeight;
    }
  }
  over.hidden = !door;
  if (!door) return;
  if (now - footAt > 300) {
    footAt = now;
    const r = $('bar').getBoundingClientRect();
    foot = r.height ? r.top - 8 : 1e9;
  }
  door.sy = Math.min(door.sy, foot);
  const n = door === crater ? 0 : soon(door, race.off === null ? Date.now() : clock()),
    k = Math.ceil(n / 1000),
    kind = pick(door.d);
  txt(
    sitB,
    (door === crater ? '' : door.name + ': ') +
      into(kind) +
      (n && n < 36e5
        ? ' · ' + S.say('raIn', { time: Math.floor(k / 60) + ':' + String(k % 60).padStart(2, '0') })
        : ''),
  );
  if (row !== door.id + door.ver + kind) {
    row = door.id + door.ver + kind;
    chips(withB, kinds(door.d), kind, choose);
  }
  over.style.transform = `translate(-50%,-100%) translate(${door.sx.toFixed(1)}px,${door.sy.toFixed(1)}px)`;
}

// a tap on one of the waiting cars: true, somebody sits down
function tap(x, y) {
  if (race.on) return false;
  for (const z of places()) {
    if (!z.near || !(z === crater ? app.level() === 0 : app.vis(z.level))) continue;
    for (const k of z.yard) {
      if (!k.visible) continue;
      k.getWorldPosition(V);
      V.y += 0.6 * z.frame.s;
      V.project(app.cam);
      if (V.z < 1 && hyp(((V.x + 1) / 2) * innerWidth - x, ((1 - V.y) / 2) * innerHeight - y) < 34) {
        take(z.id);
        return true;
      }
    }
  }
  return false;
}

// the course over which somebody is, or the nearest one beside it: its number, '' when there is none
function near(x, z) {
  if (app.inner) return '';
  let id = Math.abs(x - KART.CX) < 90 && Math.abs(z - KART.CZ) < 90 ? 'karting' : '',
    bd = 1e9;
  for (const p of stage.list.values()) {
    const d = hyp(p.mid[0] - x, p.mid[2] - z);
    if (d < p.r + 10 && d < bd) {
      bd = d;
      id = p.id;
    }
  }
  return id;
}

function readyStart() {
  over = $('rc-door');
  withB = $('rc-with');
  sitB = $('rc-sit');
  sitB.textContent = S.raSit;
  sitB.onclick = () => {
    if (door) take(door.id);
  };
}

export { near, readyStart, sit, tap };
