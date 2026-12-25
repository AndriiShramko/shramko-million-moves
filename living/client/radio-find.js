// Finding a radio or a gamepad: over the cable, as a joystick, or as a DJI controller with a screen (radio-dji.js). One that was set up here
// before is found again without a question.
import { G, keep } from './engine.js';
import { MMRadioDji } from './radio-dji.js';
import { finish, setup, w } from './radio-wizard.js';
import { el, set } from './seat.js';
import { back0, env, flip, heard, rc, reset, rest, watch } from './sticks.js';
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

const lookup = (key) => (set.profiles || {})[key] || null;

let looking = null;

// a radio that was set up here before flies again without a question
const again = () =>
  looking ||
  (looking = (async () => {
    try {
      if (rc.dev && rc.dev.prof) return true;
      const r =
        (await G.findSavedHid(lookup, set.last || null, 900)) ||
        (G.namesRc2(Object.keys(set.profiles || {})) && (await G.findSavedRc2(lookup))) ||
        (await G.findSavedGamepad(lookup, 1200));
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
  })());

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
  const m = G.recogniseSource('hid', src);
  setup('hid', src, m && m.device.mapping ? m.device.name : G.hidDisplayName(d), m);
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
  const m = G.recogniseSource('gamepad', src);
  setup('gamepad', src, m && m.device.mapping ? m.device.name : src.id || 'gamepad', m);
}

// its sticks come: from here on it is a radio like any other. One that was set up here before flies without a question
function djiOpened(src, shownAs) {
  const m = G.recogniseSource('hid', src),
    own = lookup(src.key),
    name = m && m.device.mapping ? m.device.name : shownAs;
  if (!own) {
    setup('hid', src, name, m);
    return;
  }
  set.last = src.key;
  keep();
  use('hid', src, own.deviceName || name, own);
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
}

const dji = MMRadioDji({
  S,
  G,
  el,
  box: () => rc.box,
  changed: () => env.changed(),
  close: () => finish(false),
  opened: djiOpened,
  back: djiBack,
});

const isDji = () => !!rc.dev && rc.dev.kind === 'hid' && dji.owns(rc.dev.src.device);

// the name without the numbers that some browsers add to it
const title = () => (rc.dev ? String(rc.dev.name || '').replace(/\s*\([^()]*Vendor:[^()]*\)/i, '') : '');

export { again, cable, dji, drop, gamepad, isDji, lookup, title, use };
