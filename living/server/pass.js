// The pass into a world on another server: a line that this game has signed, for one person, one address and five minutes (docs/beyond.md). The server
// with which a world connects its players asks for it, so it knows who comes and nobody uses it without the game.
// The key is made once and lies in the folder of the world, readable for this program only. It is never in an answer and never in the log.
'use strict';
const crypto = require('crypto'),
  fs = require('fs'),
  path = require('path');
const LASTS = 300; // seconds
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

// the key from its file; when there is none, a new one. A file that can not be read is never written over: every pass that is out there and every
// name that worlds know people by would change
function key(file) {
  let pem = '';
  try {
    pem = fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    pem = crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' });
    // it gets its name only when all of it is on the disk: a power cut in between leaves no half a key
    fs.rmSync(file + '.new', { force: true });
    const f = fs.openSync(file + '.new', 'wx', 0o600);
    fs.writeSync(f, pem);
    fs.fsyncSync(f);
    fs.closeSync(f);
    fs.renameSync(file + '.new', file);
  }
  fs.chmodSync(file, 0o600);
  const k = crypto.createPrivateKey(pem);
  if (k.asymmetricKeyType !== 'ed25519') throw new Error('the key is of another kind');
  return k;
}

class Pass {
  // dir: the folder of the world, url: the address of the game, which stands in the pass as the one who signed it
  constructor({ dir, url, now = Date.now }) {
    const k = key(path.join(dir, 'pass-key.pem')),
      { x } = crypto.createPublicKey(k).export({ format: 'jwk' });
    this.sign = (s) => crypto.sign(null, Buffer.from(s), k).toString('base64url');
    // the secret for the ids comes out of the same key, so there is one file to keep
    this.salt = Buffer.from(
      crypto.hkdfSync('sha256', k.export({ type: 'pkcs8', format: 'der' }), '', 'million-moves who', 32),
    );
    this.url = url;
    this.now = now;
    this.kid = crypto.createHash('sha256').update(x).digest('base64url').slice(0, 16);
    this.open = { kty: 'OKP', crv: 'Ed25519', x, kid: this.kid, alg: 'EdDSA', use: 'sig' };
  }
  // who a player is to the world of this owner: always the same there, and another one in every other world
  who(id, owner) {
    return crypto
      .createHmac('sha256', this.salt)
      .update(JSON.stringify([id, owner]))
      .digest('base64url')
      .slice(0, 22);
  }
  // origin: for which server, sub: who (above), world: like world12, name: the public name of the player
  make({ origin, sub, world, name }) {
    const iat = Math.floor(this.now() / 1000),
      s = `${b64({ alg: 'EdDSA', typ: 'JWT', kid: this.kid })}.${b64({ iss: this.url, aud: origin, sub, world, name, iat, exp: iat + LASTS })}`;
    return `${s}.${this.sign(s)}`;
  }
}
module.exports = { Pass, LASTS };
