// How an access goes: thrown out, pushed out by a crowd, or by itself with time. What is gone leaves a gravestone, so that the diary
// still knows whose hand it was (access.js, law 6).
'use strict';
const { DAY, YEAR, T, MAX, isWay, space } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, worked, ix } = A;
  // too many: the one who made the most of them loses the one that was silent the longest, so that nobody can push out the others
  function crowd(d, from) {
    const l = d.l.filter((a) => !isWay(a) && a.kind !== 'old' && a.id !== d.first && a.id !== from),
      n = {};
    for (const a of l) n[a.from] = (n[a.from] || 0) + 1;
    const a = l.sort((x, y) => n[y.from] - n[x.from] || x.seen - y.seen || x.made - y.made)[0];
    if (a) drop(d, a, 'idle');
  }
  function drop(d, a, why, by) {
    const i = d.l.indexOf(a);
    if (i < 0) return;
    d.l.splice(i, 1);
    ix.delete(space(a.kind) + a.h);
    /* via: who really let it in, for the diary */ for (const c of d.l)
      if (c.from === a.id) {
        c.via = c.via || a.id;
        c.from = a.from;
      }
    for (const o of d.d) if (o.from === a.id) o.from = a.from;
    if (why) {
      const t = {
        h: a.h,
        id: a.id,
        kind: a.kind,
        label: a.label,
        no: a.no,
        rank: a.rank,
        stand: a.stand,
        from: a.from,
        via: a.via,
        up: a.up,
        made: a.made,
        came: a.came,
        at: now(),
        why,
        by: by || undefined,
      };
      d.t.push(t);
      ix.set(space(a.kind) + a.h, { d, t });
      while (d.t.length > MAX.DEAD) unbury(d, d.t.find((x) => !worked(d.id, x.id)) || d.t[0]);
    }
    changed(d.id);
  }
  function unbury(d, t) {
    d.t.splice(d.t.indexOf(t), 1);
    ix.delete(space(t.kind) + t.h);
  }
  function shut(d, o) {
    d.d.splice(d.d.indexOf(o), 1);
    ix.delete('d' + o.h);
  }
  // what time takes away by itself
  function tidy(d) {
    const t = now(),
      n = d.l.length + d.d.length + d.t.length;
    for (const a of [...d.l])
      if (a.ends && a.ends <= t) drop(d, a, 'out', a.endsBy);
      else if (a.kind === 'chat' && !a.seen && a.made + T.UNUSED <= t) drop(d, a, 'idle');
      else if (a.kind === 'page' && Math.max(a.seen, a.made) + YEAR <= t) drop(d, a, 'idle');
    for (const o of [...d.d]) if (o.until + DAY <= t) shut(d, o);
    for (const x of [...d.t]) if (x.at + T.DEAD <= t) unbury(d, x);
    if (d.l.length + d.d.length + d.t.length !== n) changed(d.id);
  }
  return { crowd, drop, shut, tidy };
};
