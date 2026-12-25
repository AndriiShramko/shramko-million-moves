// Keeping the world with a passkey: made by a page, and shown by whoever comes back.
'use strict';
const crypto = require('crypto'),
  { T, MAX, sha, b64, at } = require('./terms.js');

module.exports = (A) => {
  const { S, now, changed, people, ix, add, tidy, already, arrive, challenge, spend, signedHere } = A;
  const proofs = new WeakMap();
  // what navigator.credentials.create needs; name is the nick, shown by the device when it asks
  function passOptions(id, meId, name) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page' || !S.passkeys) return null;
    return {
      rp: { id: S.rp, name: 'Million Moves' },
      user: { id: Buffer.from(id).toString('base64url'), name, displayName: name },
      challenge: challenge('make', id + '/' + meId),
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      timeout: T.CHALLENGE,
      attestation: 'none',
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' },
      excludeCredentials: d.l.filter((a) => a.kind === 'pass').map((a) => ({ type: 'public-key', id: a.cred })),
    };
  }
  // r: {id, clientDataJSON, authenticatorData, publicKey (SPKI), alg}, all bytes as base64url
  function passMake(id, meId, r, label) {
    const d = people.get(id),
      me = at(d, meId);
    if (!me || me.kind !== 'page') return { error: 'page' };
    r = r || {};
    const s = signedHere(r, 'webauthn.create', 'make', id + '/' + meId);
    if (s.error) return s;
    const cred = b64(r.id, 1400),
      n = s.auth.length >= 55 ? s.auth.readUInt16BE(53) : 0;
    if (!cred || !(s.auth[32] & 64) || n !== cred.length || !s.auth.subarray(55, 55 + n).equals(cred))
      return { error: 'broken' };
    const h = sha(cred);
    if (ix.has('w' + h) && ix.get('w' + h).a) return { error: 'known' };
    let k = null;
    try {
      k = crypto.createPublicKey({ key: b64(r.publicKey, 1400), format: 'der', type: 'spki' });
    } catch (e) {
      return { error: 'broken' };
    }
    const D = k.asymmetricKeyDetails || {};
    if (
      !(r.alg === -7 && k.asymmetricKeyType === 'ec' && D.namedCurve === 'prime256v1') &&
      !(r.alg === -257 && k.asymmetricKeyType === 'rsa' && D.modulusLength >= 2048 && D.modulusLength <= 4096)
    )
      return { error: 'alg' };
    if (
      d.l.filter((a) => a.kind === 'pass' && a.from === me.id).length >= MAX.PASSES ||
      d.l.filter((a) => a.kind === 'pass').length >= MAX.ALLPASSES
    )
      return { error: 'many' };
    spend(s.challenge);
    return {
      a: add(d, {
        kind: 'pass',
        h,
        cred: r.id,
        pk: r.publicKey,
        alg: r.alg,
        n: s.auth.readUInt32BE(33),
        label: label || '',
        rank: me.rank,
        from: me.id,
      }),
    };
  }
  // what navigator.credentials.get needs: no list of passkeys, the device shows those it has for this address
  const askOptions = () => ({
    rpId: S.rp,
    challenge: challenge('in'),
    timeout: T.CHALLENGE,
    userVerification: 'preferred',
    allowCredentials: [],
  });
  // The device has signed: a page comes in, or a page that is in already (o.have) proves that it is the owner.
  // r: {id, clientDataJSON, authenticatorData, signature, userHandle}. warn 'counter': this passkey may have been copied
  function passIn(r, o = {}) {
    r = r || {};
    const s = signedHere(r, 'webauthn.get', 'in', '');
    if (s.error) return s;
    const cred = b64(r.id, 1400),
      sig = b64(r.signature, 1400),
      e = cred && ix.get('w' + sha(cred));
    if (e && e.a && e.a.ends && e.a.ends <= now()) tidy(e.d);
    const k = e && at(e.d, (e.a || {}).id);
    if (!k || !sig) return { error: 'unknown' };
    const d = e.d;
    if (r.userHandle && r.userHandle !== Buffer.from(d.id).toString('base64url')) return { error: 'unknown' };
    let ok = false;
    try {
      ok = crypto.verify(
        'sha256',
        Buffer.concat([s.auth, crypto.createHash('sha256').update(s.raw).digest()]),
        crypto.createPublicKey({ key: b64(k.pk, 1400), format: 'der', type: 'spki' }),
        sig,
      );
    } catch (x) {
      ok = false;
    }
    if (!ok) return { error: 'signature' };
    spend(s.challenge);
    const n = s.auth.readUInt32BE(33),
      warn = (n || k.n) && n <= k.n ? 'counter' : undefined,
      saved = !!k.ends;
    k.n = Math.max(n, k.n);
    k.seen = now();
    delete k.ends;
    delete k.endsBy;
    changed(d.id);
    let was = already(d, Object.assign({}, o, { sure: true }));
    if (!was) was = arrive(d, { rank: k.rank, stand: k.stand, from: k.id }, o);
    else {
      const me = was.a;
      let up = k;
      while (up && up !== me) up = at(d, up.from);
      if (!up && (k.rank < me.rank || (k.rank === me.rank && k.stand < me.stand))) {
        me.rank = k.rank;
        me.stand = k.stand;
        me.from = k.id;
      }
    }
    proofs.set(was.a, { k: k.id, at: now() });
    return Object.assign(was, { warn, saved });
  }
  // the passkey that this page has proved a moment ago
  function proof(d, me) {
    const p = proofs.get(me);
    return p && p.at + T.PROOF > now() ? at(d, p.k) : undefined;
  }
  return { passOptions, passMake, askOptions, passIn, proof };
};
