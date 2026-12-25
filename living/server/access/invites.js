// A newcomer: the page invites a chat, and sees how far it has come.
'use strict';
const { MAX, sha } = require('./terms.js');

module.exports = (A) => {
  const { now, keep, invites, claims, secret, who } = A;
  // The claim is the cookie of the page from the first moment: no trade that a closed tab of a phone or a lost answer could break. It
  // becomes the key of the page when the chat makes the player. Pressed twice: both invitations hang on one claim.
  // label: the device of this page, for the list of who is connected
  function invite(claim, label) {
    const key = secret();
    let c = typeof claim === 'string' ? sha(claim) : '';
    if (!claims.has(c)) {
      claim = secret();
      c = sha(claim);
      claims.set(c, new Set());
    }
    const l = claims.get(c);
    while (l.size >= MAX.INVITES) uninvite(l.values().next().value, true);
    setInvite(sha(key), { at: now(), state: 'new', c, page: label || undefined });
    if (invites.size > MAX.ALLINVITES) uninvite(invites.keys().next().value);
    return { key, claim };
  }
  function setInvite(h, v) {
    invites.set(h, v);
    if (v.c) {
      if (!claims.has(v.c)) claims.set(v.c, new Set());
      claims.get(v.c).add(h);
    }
    keep(h, v);
  }
  function uninvite(h, stay) {
    const v = invites.get(h);
    if (!v) return;
    invites.delete(h);
    const l = v.c && claims.get(v.c);
    if (l) {
      l.delete(h);
      if (!l.size && !stay) claims.delete(v.c);
    }
    keep(h, null);
  }
  // an invitation as it was saved; those from before have only {at, read} and no claim
  function openInvite(h, v) {
    v = v.state ? v : { at: v.at, state: v.read ? 'read' : 'new' };
    invites.set(h, v);
    if (v.c) {
      if (!claims.has(v.c)) claims.set(v.c, new Set());
      claims.get(v.c).add(h);
    }
  }
  const waits = (key) => (typeof key === 'string' && key ? invites.get(sha(key)) || null : null);
  const STEPS = ['new', 'linked', 'read'];
  // linked: a connector said hello, no talk yet; read: a talk has read the first page
  function step(key, state, label) {
    const h = sha(String(key)),
      v = invites.get(h),
      up = v && STEPS.indexOf(state) > STEPS.indexOf(v.state),
      named = v && label && label !== 'chat' && v.label !== label;
    if (up || named)
      setInvite(
        h,
        Object.assign({}, v, {
          state: up ? state : v.state,
          on: v.on || (up ? now() : undefined),
          label: named ? label : v.label,
        }),
      );
  }
  // what the page shows: new, linked, read, ready (with the player), or '' when it holds no invitation
  function state(claim) {
    const w = who(claim, 'page');
    if (w && w.a) return { state: 'ready', id: w.id };
    const l = typeof claim === 'string' && claims.get(sha(claim));
    if (!l) return { state: '' };
    return { state: STEPS[Math.max(...[...l].map((h) => STEPS.indexOf(invites.get(h).state)))] };
  }
  return { invite, uninvite, openInvite, waits, step, state };
};
