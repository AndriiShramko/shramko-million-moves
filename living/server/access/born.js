// An invitation becomes a player, or one more chat of a player who is here already.
'use strict';
const { HOUR, sha, at } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, people, ix, invites, claims, open, add, uninvite } = A;
  // a player is born: the chat that made it, and the page that invited this chat. Without a claim an invitation is one from before
  function born(id, key, label) {
    const h = sha(key),
      v = invites.get(h),
      d = people.get(id) || open(id),
      t = now();
    if (ix.has('k' + h)) return null;
    const chat = add(d, {
      kind: v && !v.c && !v.bare ? 'old' : 'chat',
      h,
      label: (label !== 'chat' && label) || (v && v.label) || label || '',
      made: t,
      rank: d.born,
      stand: d.born,
      seen: t,
    });
    let page = null;
    uninvite(h, true);
    if (v && v.c && !ix.has('k' + v.c)) {
      page = add(d, { kind: 'page', h: v.c, label: v.page || '', made: t, rank: d.born, seen: t });
      /* both at one moment: a page one millisecond younger would be news to its own chat */ d.first = page.id;
      take(d, page, v.c);
    }
    return { chat, page };
  }
  // The unused invitations of a page go to the player whom this page belongs to now: their keys become chats of this player
  function take(d, page, c) {
    const out = [];
    for (const h of [...(claims.get(c) || [])]) {
      const v = invites.get(h);
      uninvite(h, true);
      if (!ix.has('k' + h))
        out.push(
          add(d, {
            kind: 'chat',
            h,
            label: v.label || '',
            from: page.id,
            up: page.rank,
            seen: v.state === 'new' ? 0 : now(),
            came: v.state === 'new' ? undefined : v.on || now(),
            gave: v.at,
            late: v.state !== 'new' && (v.on || now()) - v.at > HOUR ? 1 : undefined,
            back: 1,
          }).id,
        );
    }
    claims.delete(c);
    return out;
  }
  // the same for a page that is known already; the claim is the proof, and an invitation that has made a player is not there any more
  function hand(id, meId, claim) {
    const d = people.get(id),
      me = at(d, meId);
    return me && me.kind === 'page' && typeof claim === 'string' && claims.has(sha(claim))
      ? take(d, me, sha(claim))
      : [];
  }
  // true once: this chat came over from an invitation, and its first start is a return, not a birth
  function returns(id, chatId) {
    const a = at(people.get(id), chatId);
    if (!a || !a.back) return false;
    delete a.back;
    changed(id);
    return true;
  }
  return { born, take, hand, returns };
};
