// Who may come into a world, and as whom. Every browser and every chat has a key of its own (an "access"), so that one of them can be
// thrown out without the others. Only the sha256 of a key is kept. This file knows nothing of HTTP or of the world: it is given the
// clock, the random source and the public address, and it works on plain data that is saved with the player (save, open).
//
// THE LAW OF STRENGTH. Only pages manage accesses; a chat can make a door and nothing else.
//  1. rank is a time: who came earlier can disconnect who came later, never the other way round. The first page of a world has the rank
//     of its birth; a passkey, a return code and the pages opened with them have the rank of the page that made them.
//  2. At one rank a page is stronger than a chat, and between the others "stand" decides: the time since when it stands there.
//  3. A page that has just proved a passkey stands where the passkey stands. It can also disconnect every page that this passkey opened
//     and, when the passkey is older than SETTLE, the page that made it (a page left open on a foreign computer).
//  4. A passkey or code older than SETTLE does not go at once when the page that made it, or a page that it opened, takes it away
//     without a proof: it goes after SETTLE, and one use of it in that time keeps it. So a page left open can not lock out the person
//     who holds the passkey. What other, later pages made has no such shelter.
//  5. Disconnecting takes along what the access made, all the way down, but never something stronger than the one who disconnects.
//  6. Taking back what an access DID (story.js) needs the same strength, also when that access is gone: its rank stays with its gravestone.
//     And one thing more: a line that a page gave to a chat speaks for that page. A stranger who came in at ten can not take back what
//     the chat did that the owner connected at eleven, because the page of the owner is older than the one of the stranger.
// The parts stand in access/: each is given what the ones before it can do, and adds its own.
'use strict';
const crypto = require('crypto'),
  { T, MAX, sha, typed } = require('./access/terms.js'),
  { chatLabel, pageLabel, asks, talk } = require('./access/label.js'),
  { site } = require('./access/site.js');
// in this order: a part needs only what stands before it
const PARTS = [
  require('./access/gone.js'),
  require('./access/people.js'),
  require('./access/who.js'),
  require('./access/invites.js'),
  require('./access/born.js'),
  require('./access/door.js'),
  require('./access/seal.js'),
  require('./access/pass.js'),
  require('./access/strength.js'),
  require('./access/codes.js'),
  require('./access/list.js'),
];

// now: the clock in ms; bytes(n): random bytes; url: the public address; changed(id): this player must be saved;
// keep(h, v): an invitation is saved, or forgotten when v is null
// worked(id, access): there are changes in the diary by this access, so its gravestone is needed longer than others
function create({
  now = Date.now,
  bytes = crypto.randomBytes,
  url = 'http://localhost',
  changed = () => {},
  keep = () => {},
  worked = () => false,
} = {}) {
  const people = new Map(),
    invites = new Map(),
    tries = new Map(),
    A = { S: site(url), now, bytes, changed, keep, worked, people, ix: new Map(), invites, claims: new Map(), tries };
  for (const part of PARTS) Object.assign(A, part(A));
  const { tidy, uninvite, secret } = A;

  let walk = null; // a few players at a time, so that a big world never waits
  function sweep(n = 500) {
    if (!walk) walk = people.values();
    while (n-- > 0) {
      const e = walk.next();
      if (e.done) {
        walk = null;
        break;
      }
      tidy(e.value);
    }
    const t = now();
    for (const [h, v] of invites) if (v.at + (v.state === 'new' ? T.INVITE : T.LINKED) <= t) uninvite(h);
    for (const [k, v] of tries) if (v.until <= t) tries.delete(k);
  }

  return {
    site: A.S,
    newKey: () => secret(),
    open: A.open,
    save: A.save,
    forget: A.forget,
    sweep,
    who: A.who,
    begins: A.begins,
    known: A.known,
    guest: A.guest,
    invite: A.invite,
    openInvite: A.openInvite,
    waits: A.waits,
    step: A.step,
    state: A.state,
    born: A.born,
    hand: A.hand,
    returns: A.returns,
    chat: A.chat,
    door: A.door,
    enter: A.enter,
    move: A.move,
    passOptions: A.passOptions,
    passMake: A.passMake,
    askOptions: A.askOptions,
    passIn: A.passIn,
    codeMake: A.codeMake,
    codeIn: A.codeIn,
    cut: A.cut,
    list: A.list,
    fresh: A.fresh,
    tell: A.tell,
    mine: A.mine,
    kept: A.kept,
    ways: A.ways,
    above: A.above,
    hands: A.hands,
    label: A.label,
    people,
    invites,
  };
}
module.exports = { create, site, chatLabel, pageLabel, asks, talk, typed, sha, T, MAX };
