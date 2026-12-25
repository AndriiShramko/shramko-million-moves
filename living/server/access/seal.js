// The question that a device signs for a passkey, and what both of its answers have in common.
'use strict';
const crypto = require('crypto'),
  { T, b64 } = require('./terms.js');

module.exports = (A) => {
  const { S, now, bytes } = A;
  const spent = new Map(),
    mac = bytes(32),
    rpHash = crypto.createHash('sha256').update(S.rp).digest();
  // The challenge carries its own time and seal, so a flood of them fills no memory; only the used ones are remembered until they are old
  function seal(b, what, id) {
    return crypto.createHmac('sha256', mac).update(`${what}|${id}|`).update(b).digest();
  }
  function challenge(what, id = '') {
    const b = Buffer.alloc(22);
    b.writeUIntBE(now(), 0, 6);
    Buffer.from(bytes(16)).copy(b, 6);
    return Buffer.concat([b, seal(b, what, id)]).toString('base64url');
  }
  function checked(s, what, id) {
    const c = b64(s, 100);
    if (!c || c.length !== 54 || !crypto.timingSafeEqual(c.subarray(22), seal(c.subarray(0, 22), what, id)))
      return 'challenge';
    const t = now(),
      made = c.readUIntBE(0, 6);
    if (made + T.CHALLENGE <= t) return 'old';
    return spent.has(s) ? 'used' : '';
  }
  function spend(s) {
    const t = now();
    if (spent.size > 2000) for (const [k, v] of spent) if (v <= t) spent.delete(k);
    spent.set(s, t + T.CHALLENGE);
  }
  // what both answers of a browser have in common
  function signedHere(r, type, what, id) {
    const raw = b64(r.clientDataJSON, 6000),
      auth = b64(r.authenticatorData, 6000);
    let c = null;
    try {
      c = JSON.parse(raw.toString('utf8'));
    } catch (e) {
      return { error: 'broken' };
    }
    if (!c || !auth || auth.length < 37) return { error: 'broken' };
    if (c.type !== type) return { error: 'type' };
    const bad = checked(c.challenge, what, id);
    if (bad) return { error: bad };
    if (c.origin !== S.origin || c.crossOrigin === true) return { error: 'origin' };
    if (!auth.subarray(0, 32).equals(rpHash)) return { error: 'rp' };
    if (!(auth[32] & 1)) return { error: 'absent' };
    return { raw, auth, challenge: c.challenge };
  }
  return { challenge, spend, signedHere };
};
