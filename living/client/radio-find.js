// Finding a radio or a gamepad: over the cable, as a joystick, or as a DJI controller with a screen (radio-dji.js). One that was set up here
// before is found again without a question, and one of which every part is known (radio-pad.js) needs none either.
import { G, keep } from './engine.js';
import * as Garage from './garage.js';
import { MMRadioDji } from './radio-dji.js';
import { padSetup, standard } from './radio-pad.js';
import { finish, setup, w } from './radio-wizard.js';
import { el, set } from './seat.js';
import { back0, covers, env, flip, heard, rc, reset, rest, rolls, watch } from './sticks.js';
import { WORDS as S } from './words.js';

function drop() {
  dji.leave();
  if (!rc.dev) return;
  rc.dev.src.onFrame = null;
  if (rc.dev.kind === 'hid') rc.dev.src.close();
  else rc.dev.src.stop();
  rc.dev = null;
  rc.raw = null;
  flip(null);
  watch.reset();
  reset();
  rest.reset();
  rc.flown = false;
}

function use(kind, src, name, prof) {
  if (rc.dev && rc.dev.src !== src) drop();
  rc.dev = { kind, src, name, prof, key: src.key };
  src.onFrame = heard;
  rc.at = performance.now();
  rc.raw = null;
  watch.reset();
  reset();
  rest.reset();
  rc.flown = false;
  env.changed();
}

const lookup = (key) => (set.profiles || {})[key] || null,
  // a gamepad of the usual kind as it comes out of its box: nobody has set it up another way
  plain = (src) => !lookup(src.key) && !!standard(src),
  known = (src) => lookup(src.key) || (plain(src) ? padSetup(src.key, src.id) : null);

// a gamepad of the usual kind that is on the cable: the browser shows it after its first button
async function usual() {
  const g = navigator.getGamepads && [...navigator.getGamepads()].find((p) => p && p.mapping === 'standard');
  if (!g) return null;
  const src = new G.GamepadSource();
  src.index = g.index;
  src.id = g.id;
  src.start();
  if ((await first(src, 1200)) && standard(src)) return { kind: 'gamepad', gamepad: src, profile: known(src) };
  src.stop();
  return null;
}

// Was this device pulled out? A gamepad is not on the list of the browser any more, and anything else is closed by the browser
function gone() {
  if (!rc.dev) return false;
  const { kind, src } = rc.dev;
  if (kind === 'gamepad') return ![...navigator.getGamepads()].some((p) => p && p.id === src.id);
  return !!src.device && !src.device.opened;
}

let looking = null;

// a radio that was set up here before flies again without a question, also in the place of one that was pulled out
async function search() {
  try {
    const r =
      (await G.findSavedHid(lookup, set.last || null, 900)) ||
      (G.namesRc2(Object.keys(set.profiles || {})) && (await G.findSavedRc2(lookup))) ||
      (await G.findSavedGamepad(lookup, 1200)) ||
      (await usual());
    if (!r) {
      dji.resume();
      return false;
    }
    use(r.kind, r.hid || r.gamepad, r.profile.deviceName, r.profile);
    return true;
  } catch (e) {
    return false;
  } finally {
    looking = null;
  }
}

async function again() {
  if (rc.dev && rc.dev.prof && !gone()) return true;
  looking = looking || search(); // two who ask at the same time get one search
  return looking;
}

const first = (src, ms) =>
  new Promise((ok) => {
    const t = ms
      ? setTimeout(() => {
          src.onFrame = null;
          ok(false);
        }, ms)
      : 0;
    src.onFrame = () => {
      clearTimeout(t);
      src.onFrame = null;
      ok(true);
    };
  });

async function cable(note) {
  const src = new G.HidSource();
  let d;
  try {
    d = await src.request();
  } catch (e) {
    note(String(e.message || e));
    return;
  }
  if (!d) {
    note(S.flHidNone);
    return;
  }
  note(w('say.connect'));
  try {
    await src.open(d);
  } catch (e) {
    note(String(e.message || e));
    return;
  }
  if (!(await first(src, 6000))) note(w('hint.noData'));
  opened('hid', src, G.hidDisplayName(d));
}

let pad = null;

async function gamepad(note) {
  note(S.flPadWait);
  if (pad) pad.stop();
  const src = (pad = new G.GamepadSource());
  src.start();
  await first(src);
  if (pad !== src) return;
  pad = null;
  opened('gamepad', src, src.id || 'gamepad');
}

// Its sticks come: from here on it is a radio like any other. Nothing is asked when what the chosen vehicle needs is known. Before the first
// flight with a remote that only the simulator knows, its sticks are shown once
function opened(kind, src, shownAs) {
  const m = G.recogniseSource(kind, src),
    name = m && m.device.mapping ? m.device.name : shownAs,
    way = Garage.way(),
    own = known(src),
    sure = m && rolls(way) && !own ? G.knownProfile(m, src.key, name) : null,
    q = covers(own, way) ? own : sure && G.profileToSave(sure, set.sticks, set.sticks);
  if (!q) {
    setup(kind, src, name, m);
    return;
  }
  if (!plain(src)) set.profiles = Object.assign({}, set.profiles, { [src.key]: q });
  set.last = src.key;
  keep();
  use(kind, src, q.deviceName || name, q);
  if (rc.done) {
    const f = rc.done;
    rc.done = null;
    f(false);
  }
}

function djiBack(isBack, device) {
  if (!rc.dev || rc.dev.src.device !== device) return;
  if (isBack) back0();
  if (env.lost) env.lost(isBack);
  env.changed();
}

const dji = MMRadioDji({
  S,
  G,
  el,
  box: () => rc.box,
  changed: () => env.changed(),
  close: () => finish(false),
  opened: (src, shownAs) => opened('hid', src, shownAs),
  back: djiBack,
});

const isDji = () => !!rc.dev && rc.dev.kind === 'hid' && dji.owns(rc.dev.src.device);

// the name without the numbers that some browsers add to it
const title = () => (rc.dev ? String(rc.dev.name || '').replace(/\s*\([^()]*Vendor:[^()]*\)/i, '') : '');

export { again, cable, dji, drop, gamepad, gone, isDji, known, plain, title, use };
