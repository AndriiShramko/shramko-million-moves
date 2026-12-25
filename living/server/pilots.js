// The settings of a pilot (how the drone flies, which switch does what, own profiles), kept for a player of the world: another browser or a
// cleared one has them too. The server does not know what a setting means. It keeps one small plain object that only its owner gets back;
// the page brings every value into its range when it reads it (client/pilot.js).
'use strict';
const HOLD = 5 * 60000; // far longer than the time until the next save
const MAX = 60000,
  DEEP = 8,
  NAME = /^[^\u0000-\u001f"\\]{1,160}$/,
  NEVER = ['__proto__', 'constructor', 'prototype'];

// plain data and nothing else: numbers, words, yes and no, lists and objects of them
function plain(v, deep = 0) {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.length <= 6000;
  if (typeof v !== 'object' || deep >= DEEP) return false;
  if (Array.isArray(v)) return v.length <= 200 && v.every((e) => plain(e, deep + 1));
  return Object.keys(v).every((k) => NAME.test(k) && !NEVER.includes(k) && plain(v[k], deep + 1));
}

class Pilots {
  constructor({ db, now }) {
    this.db = db;
    this.clock = now || (() => Date.now());
    this.fresh = new Map();
  } // fresh: what may not be on the disk yet
  // n goes up with every change: a page sees by it that another browser was here after it
  get(id) {
    const f = this.fresh.get(id);
    return (f && f.v) || this.db.get('s:' + id) || { n: 0 };
  }
  put(id, set) {
    if (!set || typeof set !== 'object' || Array.isArray(set) || !plain(set))
      return { error: 'settings are a plain object' };
    const text = JSON.stringify(set);
    if (text.length > MAX) return { error: 'too big' };
    const v = { n: this.get(id).n + 1, set: JSON.parse(text) },
      t = this.clock();
    this.fresh.delete(id);
    this.fresh.set(id, { v, t });
    for (const [k, e] of this.fresh) {
      if (t - e.t < HOLD) break;
      this.fresh.delete(k);
    }
    this.db.put('s:' + id, 0, () => JSON.stringify(v));
    return { n: v.n };
  }
  // GET gives the settings of this player, POST { set } keeps new ones; a guest has them only in the browser
  async answer(id, post, { ours, limit, read }) {
    if (!id) return [200, { n: 0 }];
    if (!post) return [200, this.get(id)];
    if (!ours()) return [403, { error: 'origin' }];
    if (!limit('pilot', id, 300, 3600)) return [429, { error: 'slow down' }];
    const r = this.put(id, ((await read(MAX * 2)) || {}).set);
    return [r.error ? 400 : 200, r];
  }
  forget(id) {
    this.fresh.delete(id);
    this.db.del('s:' + id);
  }
}
module.exports = { Pilots, plain, MAX };
