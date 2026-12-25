// What a pilot can set for himself: how the drone flies, what he sees and hears, his sticks and keys, and his own named profiles.
// The settings, their ranges, their first values and their words come from the simulator ShramkoGSFPV (gsfpv.js, G.defs and G.texts), so a
// pilot finds the same setting under the same name in both places. A few are the world's own (OURS below).
// Not taken, because it has no place here: the scan's own wind and the real wind of today (this world stands nowhere on Earth), the head
// tracking of goggles, scans, rooms and recordings, the quality of the picture (the page finds it by itself), and a 3D mode with motors that
// turn backwards (the simulator has none yet).
// Everything stays in the browser of the pilot. A profile is one line of text that another pilot can paste: known names with values, read
// here word by word and brought into their ranges. It is never run as code and never holds keys, sticks or sound.
(function () {
  'use strict';
  const HEAD = 'moves-pilot/1',
    AX = ['roll', 'pitch', 'yaw'],
    LONG = 4000;
  const GROUPS = [
    ['fly', 'flight.mode level.angleLimitDeg level.strength level.horizonStrength input.gameSpeed'],
    ['rates', 'tune.rates tune.throttle tune.pid'],
    ['cam', 'camera.fovDeg camera.uptiltDeg camera.fpvLink camera.linkVideoMs camera.linkControlMs screen.noise'],
    [
      'drone',
      'physics.twr physics.tauMs physics.dragScale physics.ductDrag physics.propInertia physics.propWash physics.idlePct drone.payload battery.drain physics.gravity physics.gravityMode',
    ],
    ['wind', 'wind.mode wind.fromDeg wind.speed wind.gust'],
    [
      'crash',
      'crash.brake crash.enabled physics.vCrash physics.vCrashGround respawn.auto respawn.delayS respawn.target respawn.rewindS respawn.unstuck',
    ],
    [
      'sticks',
      'input.thumbs input.stickMode input.throttleStyle input.deadband input.mouseSensitivity input.mouseInvertY',
    ],
    [
      'screen',
      'screen.big screen.speed screen.coins screen.lap screen.goal screen.names screen.tips screen.units crosshair.shape crosshair.size crosshair.color crosshair.opacity',
    ],
    ['sound', 'sound.motors sound.volume'],
  ].map(([n, l]) => [n, l.split(' ')]);
  const num = (min, max, step, first, unit) => ({
      type: 'number',
      scope: 'global',
      min,
      max,
      step,
      default: first,
      unit,
    }),
    yes = (first) => ({ type: 'bool', scope: 'global', default: first });
  const OURS = {
    'screen.noise': num(0, 100, 5, 0, 'pct'),
    'battery.drain': yes(false),
    'crash.brake': yes(true),
    'input.deadband': num(0, 25, 1, 0, 'pct'),
    'input.thumbs': yes(false),
    'screen.big': yes(false),
    'screen.speed': yes(true),
    'screen.coins': yes(true),
    'screen.lap': yes(true),
    'screen.goal': yes(true),
    'screen.names': yes(true),
    'screen.tips': yes(true),
    'screen.units': { type: 'enum', scope: 'global', options: ['metric', 'imperial'], default: 'metric' },
  };
  // where the world begins with another value than the simulator, or offers less of it
  const OTHER = {
    'wind.mode': { options: ['off', 'custom'], default: 'off', scope: 'global' },
    'wind.fromDeg': { scope: 'global' },
    'wind.speed': { scope: 'global' },
    'wind.gust': { scope: 'global' },
    'respawn.delayS': { default: 1.5 },
    'respawn.rewindS': { default: 2 },
    'crosshair.shape': { default: 'dot' },
    'crosshair.color': { default: 'white' },
    'crosshair.size': { default: 1 },
    'sound.volume': { default: 50 },
  };
  // these were settings of the flight before, and stay where they were kept
  const FIELD = { 'flight.mode': 'mode', 'input.gameSpeed': 'speed', 'input.stickMode': 'sticks' };
  // the hands, the eyes, the ears and the computer of a pilot do not travel with a profile
  const HIS = (id) => /^(input\.(?!gameSpeed)|sound\.|screen\.(units|big)$)/.test(id);
  // what does its work only with one way of steering; all the rest works with every way
  const WITH = [
    ['radio', /^(flight\.mode|level\.|tune\.|camera\.(uptilt|fpvLink|link)|input\.(stickMode|throttleStyle|deadband))/],
    ['keys', /^input\.mouse/],
    ['touch', /^input\.thumbs/],
    ['hands', /^crash\.brake/],
  ];
  // the few that most people look for, by the way they steer: they stand first and open
  const OFTEN = {
    keys: ['input.gameSpeed', 'crash.brake', 'crash.enabled', 'input.mouseSensitivity', 'screen.big', 'sound.motors'],
    touch: ['input.gameSpeed', 'crash.brake', 'crash.enabled', 'input.thumbs', 'screen.big', 'sound.motors'],
    radio: ['flight.mode', 'camera.uptiltDeg', 'camera.fovDeg', 'crash.enabled', 'screen.big'],
  };
  // whoever changes the drone itself or its air flies an own build: such laps stand in a table of their own
  const BUILD = [
    'physics.twr',
    'physics.tauMs',
    'physics.dragScale',
    'physics.ductDrag',
    'physics.propInertia',
    'physics.propWash',
    'physics.idlePct',
    'physics.gravity',
    'physics.gravityMode',
    'physics.vCrash',
    'physics.vCrashGround',
    'crash.enabled',
    'drone.payload',
    'wind.mode',
  ];
  // the first key of every action; the arrows and the right Shift do the same as before beside them. F, G, Esc and Tab have their fixed work
  const KEYS = {
      fwd: 'KeyW',
      back: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      up: 'Space',
      down: 'ShiftLeft',
      tl: 'KeyQ',
      tr: 'KeyE',
      home: 'KeyR',
      view: 'KeyV',
      pause: 'KeyP',
      sound: 'KeyM',
    },
    FIXED = [
      'KeyF',
      'KeyG',
      'Escape',
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ShiftRight',
      'F5',
      'F11',
      'F12',
    ];

  window.MMPilot = function ({ G, S, set, keep }) {
    const D = {},
      bases = new Map(),
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
      same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
      round = (v) => +v.toFixed(4),
      has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
    for (const [, ids] of GROUPS) for (const id of ids) D[id] = Object.assign({}, G.defs[id] || OURS[id], OTHER[id]);
    // whatever was kept is an object of the right shape before anybody reads it
    function whole() {
      if (typeof set.own !== 'object' || !set.own) set.own = {};
      if (typeof set.per !== 'object' || !set.per) set.per = {};
      if (!Array.isArray(set.saved)) set.saved = [];
      if (typeof set.keys !== 'object' || !set.keys) set.keys = {};
      if (!set.profiles || typeof set.profiles !== 'object') set.profiles = {};
      if (!has(G.drones, set.drone)) set.drone = 'five';
    }
    whole();
    const base = (drone) => {
      let p = bases.get(drone);
      if (!p) bases.set(drone, (p = G.compileParams(G.drones[drone])));
      return p;
    };
    // the first value; the rates, the throttle and the PID of a drone come from its own sheet
    const first = (id, drone = set.drone) => {
      const d = D[id],
        v = d.default;
      if (d.type === 'json') {
        const b = base(drone);
        return id === 'tune.rates'
          ? G.copyRates(b.rates)
          : id === 'tune.pid'
            ? { roll: [...b.pid.roll], pitch: [...b.pid.pitch], yaw: [...b.pid.yaw] }
            : { mid: b.throttle.mid, expo: b.throttle.expo };
      }
      if (!v || typeof v !== 'object') return v;
      const f = G.drones[drone].fields[v.preset];
      return f && typeof f.value === 'number' ? round(clamp(f.value * (v.scale || 1), d.min, d.max)) : v.fallback;
    };
    // a value brought into its range, or undefined when it is none
    const clean = (id, v) => {
      const d = D[id];
      if (!d) return undefined;
      if (d.type === 'bool') return typeof v === 'boolean' ? v : undefined;
      if (d.type === 'enum') return d.options.includes(String(v)) ? String(v) : undefined;
      if (d.type === 'number')
        return typeof v === 'number' && Number.isFinite(v)
          ? round(clamp(d.min + Math.round((v - d.min) / d.step) * d.step, d.min, d.max))
          : undefined;
      const c = d.validate(v);
      if (!c) return undefined;
      const whole = (o) =>
        typeof o === 'number'
          ? Math.round(o)
          : Array.isArray(o)
            ? o.map(whole)
            : o && typeof o === 'object'
              ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, whole(x)]))
              : o;
      return whole(c);
    };
    const box = (id, make) => {
      if (D[id].scope !== 'drone') return set.own;
      if (!has(set.per, set.drone) && make) set.per[set.drone] = {};
      return has(set.per, set.drone) ? set.per[set.drone] : null;
    };
    const stored = (id) => {
        if (FIELD[id]) return set[FIELD[id]];
        const b = box(id);
        return has(b, id) ? b[id] : undefined;
      },
      link = () => {
        const l = clean('camera.fpvLink', stored('camera.fpvLink')) || 'off';
        return l;
      };
    function get(id) {
      if (id === 'camera.linkVideoMs' || id === 'camera.linkControlMs') {
        const l = link();
        if (l !== 'custom') return G.latencyOfLink(l)[id === 'camera.linkVideoMs' ? 'videoMs' : 'controlMs'];
      }
      const v = clean(id, FIELD[id] ? (id === 'input.stickMode' ? String(stored(id)) : stored(id)) : stored(id));
      return v === undefined ? first(id) : v;
    }
    function put(id, v) {
      const c = clean(id, v);
      if (c === undefined) return false;
      if (FIELD[id]) set[FIELD[id]] = id === 'input.stickMode' ? +c : c;
      else {
        if (id === 'camera.linkVideoMs' || id === 'camera.linkControlMs') {
          const o = {
            'camera.linkVideoMs': get('camera.linkVideoMs'),
            'camera.linkControlMs': get('camera.linkControlMs'),
          };
          if (link() !== 'custom') {
            Object.assign(set.own, o);
            set.own['camera.fpvLink'] = 'custom';
          }
          set.own[id] = c;
        } else {
          const b = box(id, true);
          if (same(c, first(id))) delete b[id];
          else b[id] = c;
        }
      }
      keep();
      return true;
    }
    function drop(id) {
      if (FIELD[id]) set[FIELD[id]] = id === 'input.stickMode' ? 2 : D[id].default;
      else {
        const b = box(id);
        if (b) delete b[id];
      }
    }
    const reset = (...ids) => {
      for (const id of ids) drop(id);
      keep();
    };
    const changed = (id) =>
        /^camera\.link/.test(id)
          ? link() === 'custom'
          : !same(get(id), first(id)) && !(id === 'physics.gravityMode' && !changed('physics.gravity')),
      group = (n) => GROUPS.find((g) => g[0] === n)[1],
      shown = (id) =>
        id === 'drone.payload'
          ? set.drone === 'taurusx8'
          : /^wind\.(?!mode)/.test(id)
            ? get('wind.mode') === 'custom'
            : true;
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
        ['camera.uptiltDeg', 'uptiltDeg'],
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

    // ---------- keys ----------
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
      (code === 'Space' && S ? S.fkSpace : String(code))
        .replace(/^(Key|Digit)/, '')
        .replace(/^Numpad/, 'Num ')
        .replace(/Left$/, '')
        .replace(/^Arrow/, '');

    // ---------- a profile as one line ----------
    const SHARED = GROUPS.flatMap((g) => g[1]).filter((id) => !HIS(id)),
      three = (o) => AX.flatMap((a) => o(a)),
      ints = (t, n) => {
        const l = t.split(',').map((e) => (/^-?\d{1,4}$/.test(e) ? +e : NaN));
        return l.length === n && l.every(Number.isFinite) ? l : null;
      };
    const say = (id) => {
      const v = get(id);
      if (id === 'tune.rates')
        return [
          v.type,
          ...three((a) => [v[a].rcRate, v[a].rate, v[a].expo]),
          v.rateLimit,
          v.quickRcExpo ? 1 : 0,
        ].join();
      if (id === 'tune.pid') return three((a) => v[a]).join();
      if (id === 'tune.throttle') return [v.mid, v.expo].join();
      return v === true ? 'on' : v === false ? 'off' : String(v);
    };
    function hear(id, t) {
      const d = D[id];
      if (d.type === 'bool') return t === 'on' ? true : t === 'off' ? false : undefined;
      if (d.type === 'enum') return t;
      if (d.type === 'number') return /^-?\d{1,6}(\.\d{1,6})?$/.test(t) ? +t : undefined;
      if (id === 'tune.throttle') {
        const l = ints(t, 2);
        return l ? { mid: l[0], expo: l[1] } : undefined;
      }
      if (id === 'tune.pid') {
        const l = ints(t, 12);
        return l ? { roll: l.slice(0, 4), pitch: l.slice(4, 8), yaw: l.slice(8) } : undefined;
      }
      const i = t.indexOf(','),
        l = i > 0 ? ints(t.slice(i + 1), 11) : null;
      if (!l) return undefined;
      const a = (n) => ({ rcRate: l[n], rate: l[n + 1], expo: l[n + 2] }),
        o = { type: t.slice(0, i), roll: a(0), pitch: a(3), yaw: a(6), rateLimit: l[9] };
      if (o.type === 'QUICK') o.quickRcExpo = l[10] === 1;
      return o;
    }
    const tidy = (s) =>
      String(s || '')
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
    const line = (name) =>
      [
        HEAD,
        'drone=' + set.drone,
        ...(tidy(name) ? ['name=' + tidy(name).replace(/[%\s]/g, encodeURIComponent)] : []),
        ...SHARED.filter((id) => shown(id) && changed(id) && !(/^camera\.link/.test(id) && link() !== 'custom')).map(
          (id) => id + '=' + say(id),
        ),
      ].join(' ');
    // what a pasted text holds: known settings, how many words were left out, how many values were brought into their range
    function read(text) {
      const s = String(text || '').slice(0, LONG),
        i = s.indexOf(HEAD);
      if (i < 0) return null;
      const o = { drone: '', name: '', v: {}, left: 0, fit: 0, n: 0, odd: [], bent: [] },
        skip = (k) => {
          o.left++;
          o.odd.push(tidy(k));
        };
      for (const w of s
        .slice(i + HEAD.length)
        .trim()
        .split(/\s+/)
        .slice(0, 120)) {
        const m = /^([A-Za-z.]{2,40})=(\S{1,400})$/.exec(w);
        if (!m) {
          if (w) skip(w);
          continue;
        }
        const [, k, t] = m;
        if (k === 'drone') {
          if (has(G.drones, t)) o.drone = t;
          else skip(w);
          continue;
        }
        if (k === 'name') {
          try {
            o.name = tidy(decodeURIComponent(t));
          } catch (e) {
            o.left++;
          }
          continue;
        }
        if (!SHARED.includes(k)) {
          skip(w);
          continue;
        }
        const v = hear(k, t),
          c = v === undefined ? undefined : clean(k, v);
        if (c === undefined) {
          skip(w);
          continue;
        }
        if (!same(c, v)) {
          o.fit++;
          o.bent.push(k);
        }
        o.v[k] = c;
        o.n++;
      }
      return o;
    }
    function apply(o, quiet) {
      if (!o) return false;
      if (!quiet) set.before = line('');
      if (o.drone) set.drone = o.drone;
      for (const id of SHARED) drop(id);
      const v = o.v;
      for (const id of Object.keys(v)) if (!/^camera\.link/.test(id)) put(id, v[id]);
      if (v['camera.fpvLink'] === 'custom')
        for (const id of ['camera.linkVideoMs', 'camera.linkControlMs']) set.own[id] = v[id] === undefined ? 0 : v[id];
      keep();
      return true;
    }
    function undo() {
      const o = read(set.before);
      if (!o) return false;
      const now = line('');
      apply(o, true);
      set.before = now;
      keep();
      return true;
    }
    const save = (name) => {
        const n = tidy(name);
        if (!n) return false;
        set.saved = set.saved.filter((e) => e.name !== n);
        set.saved.push({ name: n, line: line(n) });
        while (set.saved.length > 30) set.saved.shift();
        keep();
        return true;
      },
      forget = (name) => {
        set.saved = set.saved.filter((e) => e.name !== name);
        keep();
      };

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
      base,
      clean,
      tidy,
      HIS,
    };
  };
})();
