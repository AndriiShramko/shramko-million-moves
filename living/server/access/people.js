// The accesses of every player: read from the save, written into it, one more of them.
'use strict';
const { LETTERS, MAX, isChat, space } = require('./terms.js');

module.exports = (A) => {
  const { now, bytes, changed, people, ix, crowd } = A;
  // 22 letters and digits: 131 random bits, whole in every address and every shell
  function secret(n = 22, abc = LETTERS) {
    let s = '';
    const top = 256 - (256 % abc.length);
    while (s.length < n) for (const b of bytes(n * 2)) if (b < top && s.length < n) s += abc[b % abc.length];
    return s;
  }
  const copy = (l) => (l || []).map((e) => Object.assign({}, e));
  function index(d, a) {
    ix.set(space(a.kind) + a.h, { d, a });
  }
  // chats and browsers are counted, so that a person can tell them apart: chat 1, chat 2, browser 1. A line for a chat counts from its first use:
  // one that nobody used is not seen anywhere, and its number would be missing in the row
  function number(d, a) {
    const k = isChat(a) ? 'chat' : a.kind === 'page' ? 'page' : '';
    if (k && !a.no && (a.seen || a.kind !== 'chat')) a.no = d.c[k] = (d.c[k] || 0) + 1;
  }

  // ---------- the data of a player ----------
  function open(id, q = {}) {
    const s = q.acc || {},
      d = {
        id,
        born: s.born || q.since || now(),
        n: s.n || 0,
        c: Object.assign({}, s.c),
        first: s.first || '',
        l: copy(s.l),
        d: copy(s.d),
        t: copy(s.t),
      };
    people.set(id, d);
    for (const a of d.l) {
      number(d, a);
      index(d, a);
    }
    for (const o of d.d) ix.set('d' + o.h, { d, o });
    for (const t of d.t) ix.set(space(t.kind) + t.h, { d, t });
    // keys from before, and those that an older server made after a way back to it: both sides, as strong as the world is old
    for (const h of q.ks || [])
      if (!ix.has('k' + h))
        add(d, { kind: 'old', h, rank: d.born, stand: d.born, made: d.born, seen: q.seen || d.born });
    return d;
  }
  // ks is for an older server only: after a way back to it the chats still work
  function save(id) {
    const d = people.get(id);
    return d
      ? {
          acc: {
            born: d.born,
            n: d.n,
            c: d.c,
            first: d.first || undefined,
            l: d.l,
            d: d.d.length ? d.d : undefined,
            t: d.t.length ? d.t : undefined,
          },
          ks: d.l.filter(isChat).map((a) => a.h),
        }
      : {};
  }
  function forget(id) {
    const d = people.get(id);
    if (!d) return;
    for (const a of [...d.l, ...d.t]) ix.delete(space(a.kind) + a.h);
    for (const o of d.d) ix.delete('d' + o.h);
    people.delete(id);
  }

  function add(d, o) {
    const t = now(),
      a = Object.assign({ id: 'a' + ++d.n, kind: '', label: '', made: t, rank: t, stand: t, from: '', seen: 0 }, o);
    if (d.l.length >= MAX.ACCESSES) crowd(d, a.from);
    number(d, a);
    d.l.push(a);
    index(d, a);
    changed(d.id);
    return a;
  }
  return { secret, number, open, save, forget, add };
};
