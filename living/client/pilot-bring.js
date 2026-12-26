// A pilot of the simulator ShramkoGSFPV brings his own settings along in one step. What the simulator hands out is its settings file ("Export
// settings"): the drone he flies, for every drone its rates, throttle curve, PID, camera and limits, and his remotes with their switches. What he
// never changed there is not in the file, and then the value of the simulator holds here too, so that the drone flies as he knows it.
// The text comes from outside: it is read as data, only known names are looked for, every value goes through the limits of its setting.
import { tidy } from './pilot-line.js';
import { FIELD } from './pilot-list.js';
import { has, same } from './pilot-values.js';

const MOST = 1e6, // characters: a file with a long history of scenes has some ten thousand
  REMOTES = 20,
  LOOK = /^(crosshair|sound)\./, // the game begins with its own: only what he has chosen himself
  STAYS = /^wind\./, // the wind there is the one of a scene
  FN = ['roll', 'pitch', 'throttle', 'yaw'];

const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
  own = (o, k) => (has(plain(o), k) ? o[k] : undefined),
  num = (v, a, b) => typeof v === 'number' && v >= a && v <= b,
  whole = (v, b) => Number.isInteger(v) && v >= 0 && v <= b,
  // the simulator writes the parts of a value in the order of the alphabet
  sorted = (v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, sorted(v[k])]),
        )
      : v;

// one stick of a remote, or nothing
function axis(a) {
  a = plain(a);
  if (!whole(a.index, 31) || typeof a.invert !== 'boolean') return null;
  if (![a.center, a.min, a.max].every((v) => num(v, -2, 2)) || a.max - a.min < 0.2) return null;
  return { index: a.index, invert: a.invert, center: a.center, min: a.min, max: a.max };
}

// what starts the motors: an axis, a button or the key; undefined when it is none of them
function arm(a) {
  if (a === null || a === undefined) return null;
  a = plain(a);
  if (a.kind === 'key') return { kind: 'key' };
  if (a.kind === 'button' && whole(a.bit, 23))
    return { kind: 'button', bit: a.bit, toggle: a.toggle === true, inverted: a.inverted === true };
  if (a.kind !== 'axis' || !whole(a.index, 31) || !num(a.threshold, -2, 2) || typeof a.onAbove !== 'boolean')
    return undefined;
  const o = { kind: 'axis', index: a.index, threshold: a.threshold, onAbove: a.onAbove };
  for (const k of ['off', 'on']) if (num(a[k], -2, 2)) o[k] = a[k];
  return o;
}

// A remote as the simulator has set it up. Its parts that need more than a look are read by the simulator's own readers
function remote(G, p) {
  p = plain(p);
  if (p.version !== 1 || typeof p.deviceKey !== 'string' || !/^[\x20-\x7e]{1,120}$/.test(p.deviceKey)) return null;
  if (p.deviceKey in {}) return null; // __proto__ and its like
  const axes = Object.fromEntries(FN.map((f) => [f, axis(own(p.axes, f))])),
    a = arm(p.arm),
    level = arm(p.angleMode);
  if (FN.some((f) => !axes[f]) || a === undefined || level === undefined) return null;
  const o = {
      version: 1,
      deviceKey: p.deviceKey,
      deviceName: tidy(p.deviceName) || p.deviceKey,
      axes,
      arm: a,
      angleMode: level,
      deadband: num(p.deadband, 0, 0.25) ? p.deadband : 0,
      created: tidy(p.created),
    },
    more = {
      mode: [1, 2, 3, 4].includes(p.mode) && p.mode,
      wizard: whole(p.wizard, 9) && p.wizard,
      modeSwitch: G.validModeSwitch(p.modeSwitch),
      switches: G.readSwitches(p.switches).switches,
      channels: G.readChannelTable(p.channels),
      known: typeof p.known === 'string' && tidy(p.known),
      throttleStyle: ['centred', 'zero'].includes(p.throttleStyle) && p.throttleStyle,
      throttleRest: ['centre', 'bottom', 'parked'].includes(p.throttleRest) && p.throttleRest,
    };
  for (const k of Object.keys(more)) if (more[k]) o[k] = more[k];
  return o;
}

export function bringer({ G, set, keep }, { D, clean, first }) {
  const ids = Object.keys(D).filter((id) => G.defs[id] && !STAYS.test(id)),
    all = ids.filter((id) => D[id].scope !== 'drone'),
    each = ids.filter((id) => D[id].scope === 'drone');

  // the file is taken whole or not at all: one that nobody can read to its end leaves everything as it was
  function taken(file, o, before, said) {
    // the value in the file, inside its limits; nothing when there is none
    const read = (from, id) => {
      const v = own(from, id);
      if (v === undefined || v === null) return undefined;
      const c = clean(id, v);
      if (c === undefined || !same(sorted(c), typeof c === 'string' ? String(v) : sorted(v))) said.bent.push(id);
      if (c !== undefined) said.n++;
      return c;
    };
    const flown = own(file.global, 'drone.current') || G.defs['drone.current'].default;
    said.drone = set.drone = Object.keys(G.drones).find((k) => G.drones[k].id === flown) || set.drone;

    for (const id of all) {
      const v = read(file.global, id),
        c = v === undefined && !LOOK.test(id) ? clean(id, G.defs[id].default) : v;
      if (c === undefined) continue;
      if (FIELD[id]) set[FIELD[id]] = id === 'input.stickMode' ? +c : c;
      else if (same(c, first(id))) delete set.own[id];
      else set.own[id] = c;
    }
    for (const k of Object.keys(G.drones)) {
      const from = plain(own(file.drone, G.drones[k].id)),
        there = Object.keys(from).length > 0,
        to = { ...plain(set.per[k]) };
      if (there) said.drones++;
      for (const id of each) {
        const c = read(from, id);
        if (c === undefined || same(c, first(id, k))) delete to[id];
        else to[id] = c;
      }
      // there the camera has one angle for every way to fly
      if (there || k === set.drone) {
        const up = to['camera.uptiltDeg'] ?? first('camera.uptiltDeg', k);
        if (same(up, first('camera.levelDeg', k))) delete to['camera.levelDeg'];
        else to['camera.levelDeg'] = up;
      }
      if (Object.keys(to).length) set.per[k] = to;
      else delete set.per[k];
    }
    // a remote that was set up here stays as it is
    const radios = plain(own(plain(o.collections), 'radioProfiles'));
    for (const p of Object.values(plain(radios.items)).slice(0, REMOTES)) {
      const q = remote(G, p);
      if (!q || has(set.profiles, q.deviceKey)) continue;
      set.profiles = { ...set.profiles, [q.deviceKey]: q };
      said.remotes.push(q.deviceName);
      before.remotes = [...(before.remotes || []), q.deviceKey];
    }
    const last = own(plain(radios.last), 'key');
    if (!set.last && typeof last === 'string' && has(set.profiles, last)) set.last = last;
    set.brought = before;
    keep();
    return said;
  }

  // text: the file as it is. Gives what was taken, or null when it is no such file
  function bring(text) {
    let o;
    try {
      o = JSON.parse(String(text || '').slice(0, MOST + 1));
    } catch (e) {
      return null;
    }
    if (own(o, 'format') !== 'gsfpv-prefs' || !own(o, 'settings')) return null;
    const file = plain(o.settings),
      said = { drone: '', drones: 0, remotes: [], n: 0, bent: [] };
    // everything as it is now, for the way back
    const before = JSON.parse(
      JSON.stringify({
        own: set.own,
        per: set.per,
        drone: set.drone,
        mode: set.mode,
        speed: set.speed,
        sticks: set.sticks,
      }),
    );

    const { profiles, last } = set;
    try {
      return taken(file, o, before, said);
    } catch (e) {
      restore(before);
      Object.assign(set, { profiles, last });
      return null;
    }
  }
  const restore = (b) => {
    for (const k of ['own', 'per', 'drone', 'mode', 'speed', 'sticks']) if (b[k] !== undefined) set[k] = b[k];
  };

  // the settings from before the last step are back
  function unbring() {
    const b = set.brought;
    if (!b || typeof b !== 'object') return false;
    restore(b);
    set.profiles = Object.fromEntries(Object.entries(set.profiles).filter(([k]) => !(b.remotes || []).includes(k)));
    delete set.brought;
    keep();
    return true;
  }
  return { bring, unbring };
}
