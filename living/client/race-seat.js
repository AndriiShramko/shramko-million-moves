// Sitting down and getting out: the seat from the server, the first line, pause, into another vehicle, over to the drone, and the ways that lead here (the button, a link).
import { as, choose, pick } from './race-guest.js';
import { down, radio, wheel } from './race-hands.js';
import { big, counts, worth } from './race-hud.js';
import { clock, sync } from './race-net.js';
import { cars } from './race-others.js';
import { enter, find, K, pl, record, world } from './race-places.js';
import { hum } from './race-sound.js';
import { $, app, gl, post, race, toast, ui } from './race-state.js';
import { dear, looks, own, quality, shade1 } from './race-view.js';
import { known, menu, panel } from './race-windows.js';
import * as W from './ribbon.js';
import * as stage from './stage.js';
import { WORDS as S } from './words.js';

// a seat in the place z, from the server: nothing when there is none, and then the driver has heard why
async function seat(z) {
  race.going = true;
  const t0 = performance.now();
  let r = null;
  try {
    r = await post('race', { go: 1, c: z.id, r: z.d.ride, b: record(z).ms || undefined });
  } catch (e) {
    r = null;
  }
  race.going = false;
  if (r && r.k) {
    sync(r.t, t0, performance.now());
    return r;
  }
  toast(r && r.error === 'full' ? S.raFull : r && r.error === 'closed' ? S.raClosed : S.lost, 3000);
  return null;
}

async function take(id = 'karting') {
  const b = find(id);
  if (race.on || race.going || !b) return;
  if (!b.K) stage.draw(b);
  const kind = pick(b.d);
  if (kind === 'drone') {
    toDrone(b);
    return;
  }
  const z = as(b, kind),
    r = await seat(z);
  if (!r) return;
  enter(z);
  if (app.fly.on) app.fly.land();
  $('toast').classList.remove('on');
  race.me = r;
  race.sum = r.sum.slice();
  race.on = true;
  race.home = app.place();
  race.undo = app.hold(z.mid[0], z.mid[2], Math.min(0, z.level));
  race.usual = gl.getPixelRatio();
  race.settled = race.calmAt = performance.now() + 2500;
  race.bad = 0;
  quality(looks);
  document.body.classList.add('racing');
  ui.hidden = false;
  panel(null);
  $('rc-door').hidden = true;
  radio();
  race.full = false;
  race.tips = 0;
  known();
  ui.classList.toggle('coins', pl.win === 'coins');
  ui.classList.toggle('sub', pl.d.ride === 'submarine');
  fresh(r.heat, r.slot);
  counts();
  app.near();
}

function fresh(h, s) {
  race.heat = told(h);
  race.laps = race.heat.laps;
  race.slot = s;
  race.sim = W.stand(K, race.slot);
  race.c = race.sim.c;
  race.g = race.sim.g;
  race.prev = W.spot(race.c);
  race.acc = 0;
  race.log = [];
  race.base = 0;
  race.away = false;
  race.ackAt = performance.now();
  race.times = [];
  race.ranked = 0;
  race.res = null;
  race.lapNo = 0;
  race.lapAt = 0;
  race.finAt = 0;
  race.gate = -1;
  race.st = 'grid';
  race.swoop = performance.now();
  race.camYaw = race.c.yaw;
  race.camY = null;
  race.run = null;
  race.grabbed = 0;
  race.had = worth();
  panel(null);
  race.said = 9;
  own(true);
  for (const e of cars.values()) e.far = null;
  big('');
}
const told = (h) => ({
  id: h[0],
  start: h[1],
  seed: h[2],
  level: h[3],
  laps: h[4],
  robots: h[5],
  c: h[6],
  ver: h[7],
  big: !!h[8],
  ride: h[9],
});

// on the same track in another vehicle: a new start
async function change(kind) {
  if (!race.on || race.going) return;
  choose(kind);
  if (kind === 'drone') {
    toDrone();
    return;
  }
  const old = race.me.k,
    z = as(pl, kind),
    r = await seat(z);
  if (!r) return;
  post('race', { k: old, bye: 1 }).catch(() => {});
  if (!race.on) {
    post('race', { k: r.k, bye: 1 }).catch(() => {});
    return;
  }
  enter(z);
  race.me = r;
  race.paused = false;
  ui.classList.toggle('sub', kind === 'submarine');
  fresh(r.heat, r.slot);
}

function land(stay) {
  if (!race.on) return;
  const k = race.me && race.me.k;
  race.on = false;
  race.st = '';
  race.paused = false;
  document.body.classList.remove('racing');
  ui.hidden = true;
  panel(null);
  own(false);
  if (race.ghost) race.ghost.visible = false;
  const at = world(W.spot(race.c));
  shade1.hidden = true;
  dear();
  hum(0);
  down.clear();
  wheel.free();
  if (k) post('race', { k, bye: 1 }).catch(() => {});
  race.me = null;
  race.heats = race.heat && clock() < race.heat.start + 1000 * 300 ? [] : race.heats;
  race.undo(stay ? at[0] : race.home.x, stay ? at[2] : race.home.z);
}

// into the air: a drone starts before the start gate of the same track, so that its lap counts from the first gate on
function toDrone(z = pl) {
  const q = z.air && z.air.gates[0];
  if (!q) return;
  land(true);
  toast(S.flWait, 2500);
  app.fly.take({ x: q.x, y: q.y, z: q.z, m: z.m || z.id, gate: q, like: 'drone' });
  setTimeout(() => {
    if (app.fly.on) toast(race.by === 'touch' ? S.raBackT : S.raBack, 6000);
  }, 9000);
}
const pause = () => {
    if (!race.on || race.paused || race.st === 'end') return;
    race.paused = true;
    hum(0);
    down.clear();
    wheel.free();
    menu();
  },
  resume = () => {
    race.paused = race.away = false;
    panel(null);
  };
// a link that leads straight to the start: /world/?race, or /world/?race=<move> for the race of a player
let link, led;

function invited() {
  if (link === null) return false;
  if (!link || link === 'karting') take();
  else go1(link);
  return true;
}

async function go1(id) {
  const r = await led;
  if (r && r.at) go({ id, at: r.at });
  else toast(r && r.closed ? S.raClosed : S.raGone, 7000);
}

// to the race of a player: its land has to come first, then one sits down there. at: its start, [x, z] or [x, height, z]
function go({ id, at }) {
  const r = { at: at.length === 2 ? [at[0], 0, at[1]] : at };
  app.look(r.at[0], r.at[2], 34, Math.min(0, Math.floor((r.at[1] + 0.02) / 12)));
  const t0 = performance.now(),
    wait = () => {
      if (race.on) return;
      if (stage.list.has(id)) take(id);
      else if (performance.now() - t0 < 20000) setTimeout(wait, 200);
    };
  wait();
}

function readySeat() {
  addEventListener('pagehide', () => {
    if (race.me)
      try {
        navigator.sendBeacon(
          app.API + 'race',
          new Blob([JSON.stringify({ k: race.me.k, bye: 1 })], { type: 'application/json' }),
        );
      } catch (e) {
        /* it leaves by itself after some seconds */
      }
  });
  const B1 = $('race');
  B1.textContent = S.raBtn;
  B1.title = S.raBtnP;
  B1.onclick = async () => {
    let l = [];
    try {
      l = (await app.get('race?l=1')).list;
    } catch (e) {
      /* the Crater is always there */
    }
    if (l.length) app.worlds(S.raBtn);
    else take();
  }; // one tap as long as there is one track, a list as soon as players have races of their own
  link = new URLSearchParams(location.search).get('race');
  led =
    link && link !== 'karting'
      ? app.get('race?c=' + encodeURIComponent(link)).then(
          (r) => r,
          () => null,
        )
      : Promise.resolve(null);
}

export { change, fresh, go, invited, land, led, pause, readySeat, resume, take, toDrone, told };
