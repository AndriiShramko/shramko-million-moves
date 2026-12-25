// Who may disconnect whom, by the law of strength (access.js).
'use strict';
const { SETTLE, isWay, isChat, at } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, people, drop, shut, tidy, proof } = A;
  const settled = (a) => a.made + SETTLE <= now(),
    over = (rank, stand, a) =>
      rank !== a.rank ? rank < a.rank : isChat(a) || stand < a.stand || (stand === a.stand && a.kind !== 'page');
  // '' no, 'now', or 'later': it goes after SETTLE when nobody uses it until then
  function may(d, me, a) {
    if (!me || !a || me.kind !== 'page') return '';
    if (me === a) return 'now';
    const k = proof(d, me);
    if (k && (a === k || a.from === k.id || (k.from === a.id && settled(k)))) return 'now';
    const up = k && (k.rank < me.rank || (k.rank === me.rank && k.stand < me.stand)) ? k : me;
    if (!over(up.rank, up.stand, a)) return '';
    return isWay(a) &&
      settled(a) &&
      (a.from === me.id || me.from === a.id || !a.from) &&
      a.rank === up.rank &&
      !(k && over(k.rank, k.stand, a))
      ? 'later'
      : 'now';
  }
  // out: the numbers of what is gone (for "also undo what it did"), later: what goes at the time "when" unless it is used
  function cut(id, meId, aId) {
    const d = people.get(id);
    if (d) tidy(d);
    const me = at(d, meId),
      a = at(d, aId);
    if (!me || me.kind !== 'page') return { error: 'page' };
    if (!a) return { error: 'gone' };
    if (me === a) {
      drop(d, a, 'left', me.id);
      return { out: [a.id], later: [], left: true };
    }
    const k = proof(d, me);
    if (!may(d, me, a)) return { error: 'earlier', when: k && k.from === a.id ? k.made + SETTLE : undefined };
    const gone = [],
      late = [],
      stay = [];
    // first all is looked at, then it happens: with the passkey gone its pages would look like strangers
    const go = (x) => {
      const v = x === me || (x === k && x !== a) ? '' : may(d, me, x);
      (v === 'now' ? gone : v ? late : stay).push(x);
      if (v) for (const c of d.l) if (c.from === x.id) go(c);
    };
    go(a);
    for (const x of gone) {
      for (const o of d.d.filter((q) => q.from === x.id)) shut(d, o);
      drop(d, x, 'out', me.id);
    }
    for (const x of stay) x.from = '';
    for (const x of late) {
      if (x !== a) x.from = '';
      if (!x.ends) {
        x.ends = now() + SETTLE;
        x.endsBy = me.id;
      }
    }
    changed(id);
    return { out: gone.map((x) => x.id), later: late.map((x) => ({ id: x.id, when: x.ends })) };
  }
  // may the page meId take back what the access x did, also when x is gone already (law 6)
  function above(id, meId, x) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return false;
    if (x === me.id) return true;
    const k = proof(d, me),
      rank = k ? Math.min(k.rank, me.rank) : me.rank,
      a = at(d, x) || d.t.find((t) => t.id === x);
    // from the time before there were accesses, or so long ago that nobody knows it any more
    if (!a || a.rank === undefined) return rank <= d.born;
    if (!may(d, me, a)) return false;
    return !(isChat(a) && a.up !== undefined && a.from !== me.id && a.up < rank);
  }
  return { settled, may, cut, above };
};
