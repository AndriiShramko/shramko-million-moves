// Who is connected: for the panel, for the news of a page and a chat, for the names in the diary.
'use strict';
const { SETTLE, T, isWay, isChat, at } = require('./terms.js');

module.exports = (A) => {
  const { now, changed, people, tidy, proof, settled, may } = A;
  // for the panel, pages only. can: now, later or ''; from what time on it can be, when the passkey of this page is still too young
  function list(id, meId) {
    const d = people.get(id);
    if (d) tidy(d);
    const me = at(d, meId);
    if (!me || me.kind !== 'page') return null;
    const k = proof(d, me),
      news = new Set(fresh(id, meId).map((a) => a.id));
    return d.l.map((a) => ({
      id: a.id,
      kind: a.kind,
      no: a.no,
      label: a.label,
      made: a.made,
      seen: a.seen,
      from: a.from,
      me: a === me || undefined,
      first: a.rank <= d.born || undefined,
      can: may(d, me, a),
      when: k && k.from === a.id && !settled(k) ? k.made + SETTLE : undefined,
      ends: a.ends,
      fresh: news.has(a.id) || undefined,
    }));
  }
  // What came into this world and this page or chat should tell its person. It is read from the accesses themselves: a flood of letters
  // can not wash it away. A page that came through the own door is told too: the link may have been read by somebody else. A line for a chat that this page gave out itself is told to it only when it comes to life more than an hour later: then it may have lain somewhere. It is told until a page that could disconnect it says "that was me", or for a week
  function fresh(id, meId) {
    const d = people.get(id),
      me = at(d, meId),
      t = now();
    if (!me) return [];
    return d.l
      .filter(
        (a) =>
          a !== me &&
          !a.ok &&
          (a.seen || isWay(a)) &&
          a.id !== me.from &&
          (a.from !== me.id || a.late || a.kind === 'page') &&
          a.made + T.NEWS > t &&
          (a.made > me.made || me.rank < a.rank || (!!a.late && a.from === me.id)),
      )
      .map((a) => ({ id: a.id, kind: a.kind, no: a.no, label: a.label, at: a.came || a.made, from: a.from }));
  }
  // the same for a chat, every one told only once
  function tell(id, meId) {
    const me = at(people.get(id), meId),
      told = (me && me.told) || [],
      l = fresh(id, meId).filter((a) => !told.includes(a.id));
    if (l.length) {
      me.told = told.concat(l.map((a) => a.id)).slice(-20);
      changed(id);
    }
    return l;
  }
  function mine(id, meId, aId) {
    const d = people.get(id),
      a = at(d, aId);
    if (!may(d, at(d, meId), a)) return false;
    a.ok = 1;
    changed(id);
    return true;
  }
  // is there a passkey or a code; and which ways are left for this person without the access x
  function kept(id) {
    const d = people.get(id);
    return !!d && d.l.some((a) => isWay(a) && !a.ends);
  }
  function ways(id, x) {
    const d = people.get(id),
      l = d ? d.l.filter((a) => a.id !== x && !a.ends) : [];
    return {
      pages: l.filter((a) => a.kind === 'page' && a.seen).length,
      chats: l.filter((a) => isChat(a) && a.seen).length,
      kept: l.some(isWay),
      last: Math.max(0, ...l.filter(isChat).map((a) => a.seen)),
    };
  }
  // everybody who is or was here, for the names in the diary: who came when, let in by whom, and who went when
  function hands(id, meId) {
    const d = people.get(id);
    return d
      ? [...d.l, ...d.t]
          .filter((a) => a.kind !== 'guest')
          .map((a) => ({
            id: a.id,
            kind: a.kind,
            no: a.no,
            label: a.label,
            me: a.id === meId || undefined,
            from: a.via || a.from || undefined,
            came: isWay(a) ? a.made : a.came || (a.seen ? a.made : undefined),
            out: a.why ? a.at : undefined,
            why: a.why,
            by: a.by,
          }))
      : [];
  }
  function label(id, aId, text) {
    const a = at(people.get(id), aId);
    if (a && text && text !== 'chat' && a.label !== text) {
      a.label = text;
      changed(id);
    }
  }
  return { list, fresh, tell, mine, kept, ways, hands, label };
};
