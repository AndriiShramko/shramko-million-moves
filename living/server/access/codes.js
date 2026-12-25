// Keeping the world with a code on paper.
'use strict';
const { HOUR, MAX, PAPER, sha, typed, at } = require('./terms.js');

module.exports = (A) => {
  const { now, people, ix, tries, secret, add, drop, tidy, ghost, already, arrive, cut } = A;
  // 80 random bits for paper, shown once. The code that this page made before goes, by the law of strength
  function codeMake(id, meId) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    for (const c of d.l.filter((a) => a.kind === 'code' && a.from === me.id)) cut(id, meId, c.id);
    const s = secret(16, PAPER),
      a = add(d, { kind: 'code', h: sha(s), rank: me.rank, from: me.id });
    return { code: s.match(/.{4}/g).join('-'), a };
  }
  // Only wrong codes count, ten an hour from one address (for IPv6 from one network). The ceiling for all is high on purpose: 80 bits can
  // not be guessed, and with a low one a stranger could keep everybody else from coming back
  function tooMany(ip, wrong) {
    const t = now(),
      net = String(ip || '').includes(':') ? String(ip).split(':').slice(0, 4).join(':') : String(ip || '');
    let no = false;
    for (const [k, max] of [
      ['ip ' + net, MAX.TRIES],
      ['all', MAX.ALLTRIES],
    ]) {
      let v = tries.get(k);
      if (!v || v.until <= t) v = { n: 0, until: t + HOUR };
      if (wrong) {
        v.n++;
        tries.set(k, v);
      } else if (v.n >= max) no = true;
    }
    return no;
  }
  // a code works once; the page gets a new one with the answer (next)
  function codeIn(text, o = {}) {
    if (tooMany(o.ip)) return { error: 'slow' };
    const s = typed(text);
    if (s.length !== 16) return { error: 'short' };
    const e = ix.get('c' + sha(s));
    if (e && e.a && e.a.ends && e.a.ends <= now()) tidy(e.d);
    const c = e && at(e.d, (e.a || {}).id),
      used = e && !c && e.t && e.t.why === 'used' ? e.t : null;
    if (!c && !(used && ghost(e.d, used.used))) {
      tooMany(o.ip, true);
      return used ? { error: 'used', id: e.d.id, at: used.at } : { error: 'unknown' };
    }
    const d = e.d;
    const was = already(d, o);
    if (was) return was;
    const rank = c ? c.rank : used.rank,
      from = c ? c.from : used.from;
    let t = used;
    if (c) {
      drop(d, c, 'used');
      t = d.t[d.t.length - 1];
      t.rank = rank;
      t.from = from;
    }
    const r = arrive(d, { rank, from: at(d, from) ? from : '' }, o);
    t.used = r.a.id;
    return Object.assign(r, { next: codeMake(d.id, r.a.id).code });
  }
  return { codeMake, codeIn };
};
