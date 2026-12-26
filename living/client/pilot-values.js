// One setting of a pilot: its first value, its range, where it is kept, whether it differs from the first one.
import { FIELD, GROUPS, OTHER, OURS, RADIO } from './pilot-list.js';

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
  has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

export function values({ G, set, keep }) {
  const D = {},
    bases = new Map(),
    clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
    round = (v) => +v.toFixed(4);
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
      v = set.by === 'radio' && has(RADIO, id) ? RADIO[id] : d.default;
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
      : !same(get(id), first(id)) && !(id === 'physics.gravityMode' && !changed('physics.gravity'));
  const shown = (id) =>
    id === 'drone.payload'
      ? set.drone === 'taurusx8'
      : id === 'battery.refill'
        ? get('battery.drain')
        : /^wind\.(?!mode)/.test(id)
          ? get('wind.mode') === 'custom'
          : true;
  return { D, whole, base, first, clean, link, get, put, drop, reset, changed, shown };
}
