// The profile of a pilot as one line of text: written, read word by word, used, undone, kept under a name.
import { GROUPS, HIS } from './pilot-list.js';
import { has, same } from './pilot-values.js';

const HEAD = 'moves-pilot/1',
  AX = ['roll', 'pitch', 'yaw'],
  LONG = 4000;

const tidy = (s) =>
  (typeof s === 'string' ? s : '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

export function lines({ G, set, keep }, { D, clean, link, get, put, drop, changed, shown }) {
  const SHARED = GROUPS.flatMap((g) => g[1]).filter((id) => !HIS(id)),
    three = (o) => AX.flatMap((a) => o(a)),
    ints = (t, n) => {
      const l = t.split(',').map((e) => (/^-?\d{1,4}$/.test(e) ? +e : NaN));
      return l.length === n && l.every(Number.isFinite) ? l : null;
    };
  const say = (id) => {
    const v = get(id);
    if (id === 'tune.rates')
      return [v.type, ...three((a) => [v[a].rcRate, v[a].rate, v[a].expo]), v.rateLimit, v.quickRcExpo ? 1 : 0].join();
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

  return { line, read, apply, undo, save, forget };
}
export { tidy };
