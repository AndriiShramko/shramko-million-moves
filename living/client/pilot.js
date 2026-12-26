// What a pilot can set for himself: how the drone flies, what he sees and hears, his sticks and keys, and his own named profiles.
// The settings, their ranges, their first values and their words come from the simulator ShramkoGSFPV (gsfpv.js, G.defs and G.texts), so a
// pilot finds the same setting under the same name in both places. A few are the world's own (OURS below).
// Not taken, because it has no place here: the scan's own wind and the real wind of today (this world stands nowhere on Earth), the head
// tracking of goggles, scans, rooms and recordings, the quality of the picture (the page finds it by itself), and a 3D mode with motors that
// turn backwards (the simulator has none yet).
// Everything stays in the browser of the pilot. A profile is one line of text that another pilot can paste: known names with values, read
// here word by word and brought into their ranges. It is never run as code and never holds keys, sticks or sound.
import { bringer } from './pilot-bring.js';
import { lines, tidy } from './pilot-line.js';
import { BUILD, FIXED, GROUPS, HIS, KEYS, OFTEN, WITH } from './pilot-list.js';
import { values } from './pilot-values.js';

const SIGN = { Equal: '+', Minus: '−', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/' };

// which key does what
function keysOf({ S, set, keep }) {
  const key = (a) => (typeof set.keys[a] === 'string' && !FIXED.includes(set.keys[a]) ? set.keys[a] : KEYS[a]),
    keysChanged = () => Object.keys(KEYS).some((a) => key(a) !== KEYS[a]),
    action = (code) => Object.keys(KEYS).find((a) => key(a) === code) || '';
  // a key that already has other work changes places with the one it replaces
  function setKey(a, code) {
    if (
      !KEYS[a] ||
      FIXED.includes(code) ||
      !/^[A-Za-z0-9]{2,20}$/.test(code) ||
      /^(Control|Alt|Meta|OS|CapsLock|NumLock|F\d)/.test(code)
    )
      return false;
    const other = action(code),
      was = key(a);
    if (other && other !== a) set.keys[other] = was;
    set.keys[a] = code;
    for (const k of Object.keys(set.keys)) if (set.keys[k] === KEYS[k] || !KEYS[k]) delete set.keys[k];
    keep();
    return true;
  }
  const keyName = (code) =>
    (code === 'Space' && S ? S.fkSpace : SIGN[code] || String(code))
      .replace(/^(Key|Digit)/, '')
      .replace(/^Numpad/, 'Num ')
      .replace(/Left$/, '')
      .replace(/^Arrow/, '');

  return { key, keysChanged, action, setKey, keyName };
}

export function MMPilot({ G, S, set, keep }) {
  const { D, whole, base, first, clean, link, get, put, drop, reset, changed, shown } = values({ G, set, keep }),
    { key, keysChanged, action, setKey, keyName } = keysOf({ S, set, keep }),
    { line, read, apply, undo, save, forget } = lines(
      { G, set, keep },
      { D, clean, link, get, put, drop, changed, shown },
    );
  const { bring, unbring } = bringer({ G, set, keep }, { D, clean, first });
  const group = (n) => GROUPS.find((g) => g[0] === n)[1];
  const only = (id) => {
      const w = WITH.find((e) => e[1].test(id));
      return w ? w[0] : '';
    },
    works = (id) => !only(id) || only(id) === set.by || (only(id) === 'hands' && set.by !== 'radio'),
    often = () => OFTEN[set.by] || OFTEN.keys;
  const count = () => Object.keys(D).filter((id) => shown(id) && changed(id)).length + (keysChanged() ? 1 : 0);
  // everything as on the first day: the drone stays, the profiles stay, and "as it was before" still works
  function fresh() {
    apply({ v: {} });
    set.keys = {};
    reset(...Object.keys(D).filter(HIS));
  }
  const own = () => BUILD.some((id) => shown(id) && changed(id));

  // what the model of the drone is told: only what differs from its sheet, except the soft touch of the ground, which holds for everybody
  function overrides() {
    const o = { vCrashGround: get('physics.vCrashGround') },
      put1 = (id, k, f) => {
        if (changed(id)) o[k] = f ? f(get(id)) : get(id);
      };
    for (const [id, k] of [
      ['physics.twr', 'twr'],
      ['physics.tauMs', 'tauMs'],
      ['physics.dragScale', 'cdaScale'],
      ['physics.ductDrag', 'ductDrag'],
      ['physics.propInertia', 'propInertia'],
      ['physics.propWash', 'wake'],
      ['physics.gravity', 'gravity'],
      ['physics.gravityMode', 'gravityMode'],
      ['physics.vCrash', 'vCrash'],
      ['crash.enabled', 'crashOn'],
      ['camera.fovDeg', 'fovDeg'],
      ['tune.rates', 'rates'],
      ['tune.throttle', 'throttle'],
      ['tune.pid', 'pid'],
    ])
      put1(id, k);
    put1('physics.idlePct', 'idle', (v) => v / 100);
    if (set.drone === 'taurusx8') put1('drone.payload', 'payloadG', (v) => (G.PAYLOADS[v] || { loadG: 0 }).loadG);
    const l = {};
    for (const [id, k] of [
      ['level.angleLimitDeg', 'limitDeg'],
      ['level.strength', 'gain'],
      ['level.horizonStrength', 'horizonStrength'],
    ])
      if (changed(id)) l[k] = get(id);
    if (Object.keys(l).length) o.level = l;
    if (get('wind.mode') === 'custom')
      o.wind = {
        fromDeg: get('wind.fromDeg'),
        speed: get('wind.speed'),
        gust: get('wind.gust'),
        compassDeg: 0,
        seed: 7,
        groundM: 0,
      };
    return o;
  }
  const delay = () => ({ video: get('camera.linkVideoMs'), control: get('camera.linkControlMs') });

  // how strong the drone is, for the first window: three steps around the drone as it was built
  const STEP = { soft: 0.6, plain: 1, strong: 1.4 },
    power = () => {
      const v = get('physics.twr');
      return Object.keys(STEP).find((k) => clean('physics.twr', first('physics.twr') * STEP[k]) === v) || 'own';
    },
    setPower = (k) => (STEP[k] ? put('physics.twr', first('physics.twr') * STEP[k]) : false);

  // a text from the command line of Betaflight: its rates, throttle, PID and idle; its switches are for the radio
  function betaflight(text) {
    let r;
    try {
      r = G.parseBetaflightDiff(String(text || '').slice(0, 200000));
    } catch (e) {
      return null;
    }
    const got = [];
    if (r.rates && put('tune.rates', r.rates)) got.push('rates');
    if (r.throttle && put('tune.throttle', { mid: r.throttle.mid, expo: r.throttle.expo })) got.push('throttle');
    if (r.pid && put('tune.pid', r.pid)) got.push('pid');
    if (r.idle && put('physics.idlePct', r.idle.fraction * 100)) got.push('idle');
    return { got, aux: r.aux || [] };
  }
  return {
    D,
    GROUPS,
    KEYS,
    whole,
    with: only,
    works,
    often,
    count,
    fresh,
    get,
    put,
    reset,
    first,
    changed,
    shown,
    group,
    own,
    overrides,
    delay,
    power,
    setPower,
    key,
    setKey,
    keyName,
    keysChanged,
    action,
    line,
    read,
    apply,
    undo,
    save,
    forget,
    betaflight,
    bring,
    unbring,
    base,
    clean,
    tidy,
    HIS,
  };
}
