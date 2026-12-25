// The pass of a visitor: a line that the game has signed for one person, one address and five minutes. Only a good one opens the door of this server, so
// nobody uses it without the game, and you know who is who without accounts of your own.
'use strict';
const crypto = require('crypto');
const LATE = 30; // seconds that two clocks may differ
const part = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

// token: the pass. key: the public key of the game, as JWK (GET <game>/api/world/pass/key). want: { iss: the address of the game, aud: the origin of
// your page, world: the number of your world in the game, like 'world12', now: seconds }. Gives { sub, name, world, exp }, or throws with a reason
function check(token, key, want) {
  const [head, body, sign, more] = String(token || '').split('.');
  if (!sign || more !== undefined || token.length > 2000) throw new Error('this is no pass');
  let h, b;
  try {
    h = part(head);
    b = part(body);
  } catch {
    throw new Error('this is no pass');
  }
  // the kind of signature is ours to say, never the one of whoever sends it
  if (h.alg !== 'EdDSA' || key.crv !== 'Ed25519') throw new Error('signed in another way');
  if (h.kid !== key.kid) throw Object.assign(new Error('signed with another key'), { stale: true });
  const pub = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: key.x }, format: 'jwk' });
  if (!crypto.verify(null, Buffer.from(`${head}.${body}`), pub, Buffer.from(sign, 'base64url')))
    throw new Error('the signature is wrong');
  const now = want.now === undefined ? Date.now() / 1000 : want.now;
  if (b.iss !== want.iss) throw new Error('from another game');
  if (b.aud !== want.aud) throw new Error('for another address');
  // any player can say that their own world runs at your address, and lets in there whom they like: only the number tells their visitors from yours
  if (!want.world || b.world !== want.world) throw new Error('for another world');
  if (!(b.exp > now - LATE)) throw new Error('too old');
  if (!(b.iat < now + LATE)) throw new Error('from the future');
  if (typeof b.sub !== 'string' || !b.sub) throw new Error('for nobody');
  return { sub: b.sub, name: String(b.name || ''), world: String(b.world || ''), exp: b.exp };
}
module.exports = { check };
