// Whose key is this, and a key for a guest.
'use strict';
const { MIN, HOUR, TALK, T, SIDES, sha, typed } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, people, ix, invites, claims, tidy, number, secret, open, add } = A;
  const saw = new WeakMap(),
    talks = new WeakSet();
  // Whose key is this? {id, a}, or {id, dead} when it was disconnected, or null. side: page, chat, query, guest
  function who(key, side) {
    const e = typeof key === 'string' && key.length >= 8 && key.length <= 64 ? ix.get('k' + sha(key)) : null;
    if (!e) return null;
    const kind = (e.a || e.t).kind;
    if (!(SIDES[side] || []).includes(kind)) return null;
    if (e.a && e.a.kind === 'chat' && !e.a.seen && e.a.made + T.UNUSED <= now()) {
      tidy(e.d);
      return who(key, side);
    }
    if (e.t) return { id: e.d.id, dead: { at: e.t.at, why: e.t.why, label: e.t.label } };
    const t = now(),
      a = e.a;
    /* a page that shows an old key is no sign of the chat */ if (!(side === 'query' && a.kind === 'old')) {
      const first = !a.seen;
      if (first) {
        a.came = t;
        if (a.kind === 'chat' && t - (a.gave || a.made) > HOUR) a.late = 1;
      }
      /* the list shows it to the minute; written down once in a while is enough */ if (
        !a.seen ||
        t - (saw.get(a) || 0) > 2 * MIN
      ) {
        saw.set(a, t);
        changed(e.d.id);
      }
      if (t - a.seen > TALK) talks.add(a);
      if (!(a.seen > t)) a.seen = t;
      if (first) number(e.d, a);
    }
    return { id: e.d.id, a };
  }
  // true once at the beginning of every talk of this AI: it was silent for two hours, or it has just come (news.js)
  function begins(a) {
    return talks.delete(a) || !(a.nw && a.nw.t);
  }
  // does this word open anything: a key, a link for a door, a return code, an invitation. It only looks, nobody is marked as seen
  function known(word) {
    const s = String(word || ''),
      h = sha(s),
      c = typed(s);
    return (
      ['k', 'd'].some((k) => ix.has(k + h)) ||
      invites.has(h) ||
      claims.has(h) ||
      (c.length === 16 && ix.has('c' + sha(c)))
    );
  }
  function guest(id) {
    const d = people.get(id) || open(id),
      key = secret();
    add(d, { kind: 'guest', h: sha(key), seen: now() });
    return key;
  }
  return { who, begins, known, guest };
};
