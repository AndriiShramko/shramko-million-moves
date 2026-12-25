// The password of the page of the owner, so that he gets in from any device by himself. The disk holds only what scrypt made of it, with a salt of its own;
// deploy/owner-password.mjs makes that on the computer of the owner, so the password itself never comes to the server except in the form of the page.
// Guessing: 5 wrong ones from one home in 15 minutes and 60 from everybody in an hour, then even the right one waits. The one-time link (owner.js) knows
// nothing of these counters, and a browser that is in stays in: whoever fills them locks nobody out for good.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const MIN = 6e4,
  HOME = { most: 5, ms: 15 * MIN },
  ALL = { most: 60, ms: 60 * MIN },
  LEAST = 12,
  MOST = 200,
  // about 32 MB and a tenth of a second for one try
  COST = { N: 32768, r: 8, p: 1 };

// the same letters typed on another keyboard are the same password
const bytes = (word) => Buffer.from(String(word).normalize('NFKC'), 'utf8');
const scrypt = (word, salt) =>
  new Promise((ok, no) => {
    crypto.scrypt(bytes(word), salt, 32, Object.assign({ maxmem: 64 * 1048576 }, COST), (e, k) => (e ? no(e) : ok(k)));
  });
async function lock(word) {
  const salt = crypto.randomBytes(16);
  return JSON.stringify({ v: 1, salt: salt.toString('hex'), hash: (await scrypt(word, salt)).toString('hex') });
}
// what lock() made, or null
function read(text) {
  try {
    const o = JSON.parse(text);
    return o.v === 1 && /^[0-9a-f]{32}$/.test(o.salt) && /^[0-9a-f]{64}$/.test(o.hash) ? o : null;
  } catch (e) {
    return null;
  }
}
// what is wrong with a new password, in one plain sentence, or ''. It never says the password or how long it is
function wrong(word) {
  const w = String(word || '');
  if (!w.trim()) return 'В буфере пусто. Скопируй пароль и запусти команду ещё раз.';
  if (/[\r\n\u2028\u2029]/.test(w))
    return 'В буфере больше одной строки. Скопируй только сам пароль, без переноса строки.';
  if (w !== w.trim()) return 'В начале или в конце пароля стоит пробел. Скопируй пароль без него.';
  if ([...w].length < LEAST) return `Пароль слишком короткий. Нужно не меньше ${LEAST} знаков.`;
  if ([...w].length > MOST) return `Пароль слишком длинный. Нужно не больше ${MOST} знаков.`;
  return '';
}

class Password {
  constructor(dir, now = Date.now) {
    this.file = path.join(dir, 'password');
    this.now = now;
    this.homes = new Map();
    this.all = { n: 0, until: 0 };
    this.turn = Promise.resolve();
  }
  get() {
    try {
      return read(fs.readFileSync(this.file, 'utf8'));
    } catch (e) {
      return null;
    }
  }
  // text: what lock() made
  set(text) {
    if (!read(text)) return false;
    fs.mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.file + '.new', text.trim(), { mode: 0o600 });
    fs.renameSync(this.file + '.new', this.file);
    return true;
  }
  off() {
    fs.rmSync(this.file, { force: true });
  }
  // the counter of this home and that of everybody, begun anew when their time is over
  counters(home) {
    const t = this.now();
    if (t > this.all.until) this.all = { n: 0, until: t + ALL.ms };
    for (const [k, c] of this.homes) if (t > c.until) this.homes.delete(k);
    if (!this.homes.has(home)) this.homes.set(home, { n: 0, until: t + HOME.ms });
    return [this.homes.get(home), this.all];
  }
  // in, no or wait. A try is counted before the work begins, so that a hundred at the same moment are a hundred; the right one is taken back
  async check(word, home) {
    if (this.all.n >= ALL.most && this.now() <= this.all.until) return 'wait';
    const [mine, all] = this.counters(home);
    if (mine.n >= HOME.most) return 'wait';
    mine.n++;
    all.n++;
    // one after the other: the server has half a processor, and the world must not feel it
    const mineTurn = this.turn.then(() => this.right(word));
    this.turn = mineTurn.catch(() => {});
    if (!(await mineTurn)) return 'no';
    mine.n--;
    all.n--;
    return 'in';
  }
  async right(word) {
    const o = this.get();
    if (!o || [...String(word)].length > MOST) return false;
    const k = await scrypt(word, Buffer.from(o.salt, 'hex')),
      now = this.get();
    // it may have been changed while this one was worked out
    return crypto.timingSafeEqual(k, Buffer.from(o.hash, 'hex')) && !!now && now.hash === o.hash;
  }
}
module.exports = { Password, lock, wrong };
