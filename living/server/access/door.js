// More chats, and doors for more pages.
'use strict';
const { T, MAX, sha, isWay, at } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, people, ix, secret, add, drop, shut, who, take, hand } = A;
  function chat(id, meId, label) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    const key = secret();
    return { key, a: add(d, { kind: 'chat', h: sha(key), from: me.id, up: me.rank, label: label || '' }) };
  }
  // o.first: the door of start, for the first page of a world. o.top: the maintainer opens it for a proved owner who has nothing left; then
  // o.h is the sha256 of a code that only the maintainer and the owner know, and o.until its end
  function door(id, meId, o = {}) {
    const d = people.get(id),
      me = at(d, meId),
      t = now();
    if (!d || (!me && !o.top) || (me && (isWay(me) || me.kind === 'guest'))) return null;
    const mine = d.d.filter((x) => x.from === (me ? me.id : '') && !x.used && !x.first && !x.top);
    if (mine.length >= MAX.DOORS) shut(d, mine[0]);
    if (o.h && ix.has('d' + o.h)) return null;
    const code = o.h ? '' : secret(),
      x = {
        h: o.h || sha(code),
        from: me ? me.id : '',
        made: t,
        until: o.until || t + (o.first || o.top ? T.START : T.DOOR),
      };
    if (o.first) x.first = 1;
    if (o.top) x.top = 1;
    d.d.push(x);
    ix.set('d' + x.h, { d, o: x });
    changed(id);
    return { code, until: x.until };
  }
  // the page never came back with its cookie: the answer was lost on the way, so the same door or code may be tried again
  function ghost(d, id) {
    const a = at(d, id);
    if (!a || a.kind !== 'page' || a.seen) return false;
    for (const c of d.l.filter((x) => x.from === a.id && isWay(x))) drop(d, c);
    drop(d, a);
    if (d.first === a.id) d.first = '';
    return true;
  }
  // Only the very first page of a world gets the rank of its birth, and only once: a second one could turn out the owner
  function firstPage(d) {
    const a = at(d, d.first);
    if (d.first && !(a && a.kind === 'page' && !a.seen)) return false;
    if (a) {
      a.rank = a.made;
      d.first = '';
    }
    return true;
  }
  // o: {have: what who() said of the cookie of this browser, claim: its invitation, label, sure: go in although another player is here}
  function arrive(d, spec, o) {
    const key = secret(),
      a = add(d, Object.assign({ kind: 'page', h: sha(key), label: o.label || '' }, spec));
    const handed = typeof o.claim === 'string' ? take(d, a, sha(o.claim)) : [];
    return { id: d.id, a, key, handed };
  }
  function already(d, o) {
    const h = o.have;
    if (!h || !h.a) return null;
    if (h.id === d.id && at(d, h.a.id) === h.a)
      return { id: d.id, a: h.a, same: true, handed: hand(d.id, h.a.id, o.claim) };
    return h.id !== d.id && !o.sure ? { error: 'other', id: d.id } : null;
  }
  // the page trades the code of a door for a key of its own. Errors: unknown, old, used, other
  function enter(code, o = {}) {
    const e = typeof code === 'string' && code.length <= 64 ? ix.get('d' + sha(code)) : null;
    if (!e || !e.o) return { error: 'unknown' };
    const { d, o: x } = e,
      t = now();
    /* this browser is at home already: the link is not needed, used or not */ if (
      o.have &&
      o.have.a &&
      o.have.id === d.id &&
      (x.used || x.until <= t)
    )
      return Object.assign(already(d, o), { home: true });
    if (x.until <= t) return { error: 'old', id: d.id };
    if (x.used && !ghost(d, x.used)) return { error: 'used', id: d.id };
    const was = already(d, o);
    if (was) {
      if (was.same) {
        x.used = was.a.id;
        was.home = true;
        changed(d.id);
      }
      return was;
    }
    const first = x.first && firstPage(d),
      r = arrive(d, x.top ? { rank: d.born - 1, stand: d.born - 1 } : first ? { rank: d.born } : { from: x.from }, o);
    if (first || x.top) d.first = r.a.id;
    x.used = r.a.id;
    return r;
  }
  // a page that comes with a key from before gets one of its own. The first one is the page of the owner, the others came later
  function move(key, o = {}) {
    const w = who(key, 'query');
    if (w && w.a && w.a.kind === 'guest') return { error: 'unknown' };
    /* a guest has nothing to move: a page of its own would make a throwaway player last for ever */ if (!w || !w.a)
      return { error: w ? 'dead' : 'unknown' };
    const d = people.get(w.id),
      was = already(d, o);
    if (was) return was;
    const first = firstPage(d),
      r = arrive(d, first ? { rank: d.born } : { from: w.a.id }, o);
    if (first) d.first = r.a.id;
    return r;
  }
  return { chat, door, ghost, arrive, already, enter, move };
};
