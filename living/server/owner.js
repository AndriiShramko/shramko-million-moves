// The page of the one who made the game: /admin/. It only shows numbers (report.js); nothing can be changed there.
// How one gets in: `node server/owner.js link` on the server (deploy/owner.sh) prints a link that works once, for 15 minutes. It gives this browser a
// cookie of its own, which no other page of the site ever sees. The disk keeps only fingerprints (sha256), one small file for each: in-<fingerprint> for a
// link, on-<fingerprint> for a browser. A file that is gone is an access that is gone: `owner.js revoke` takes all of them away at once.
// Or by the password of the owner (owner/password.js): as long as one is set, a browser that is not in sees a form instead of nothing.
// The key of a player opens nothing here, not even that of the owner. Without a password the address does not exist for everybody else: the same answer as any wrong one.
'use strict';
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { Password } = require('./owner/password.js');
const MIN = 6e4,
  DAY = 864e5,
  ONCE = 15 * MIN,
  STAY = 180 * DAY,
  COOKIE = '__Secure-mm-owner',
  KEY = /^[\w-]{43}$/,
  MUCH = 1e6;
const GA = 'https://analytics.google.com/analytics/web/#/p571535075/reports/reportinghub',
  LIVE = 'https://analytics.google.com/analytics/web/#/p571535075/realtime/overview',
  STEPS = 'https://analytics.google.com/analytics/web/#/analysis/p571535075';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'),
  fresh = () => crypto.randomBytes(32).toString('base64url');

// ---------- links and browsers: files only, so that the command and the server never write the same one ----------
class Doors {
  constructor(dir, now = Date.now) {
    this.dir = path.join(dir, 'owner');
    this.now = now;
  }
  put(kind, key, ms, more) {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(
      path.join(this.dir, `${kind}-${sha(key)}`),
      JSON.stringify(Object.assign({ at: this.now(), until: this.now() + ms }, more)),
      { mode: 0o600 },
    );
    return key;
  }
  read(kind, key) {
    if (!KEY.test(String(key || ''))) return null;
    try {
      const e = JSON.parse(fs.readFileSync(path.join(this.dir, `${kind}-${sha(key)}`), 'utf8'));
      return e.until > this.now() ? e : null;
    } catch (e) {
      return null;
    }
  }
  link() {
    this.tidy();
    return this.put('in', fresh(), ONCE);
  }
  // one link, one browser: who takes the file away first has it
  use(key) {
    if (!this.read('in', key)) return '';
    try {
      fs.unlinkSync(path.join(this.dir, 'in-' + sha(key)));
    } catch (e) {
      return '';
    }
    return this.put('on', fresh(), STAY);
  }
  list() {
    try {
      return fs.readdirSync(this.dir).filter((f) => /^(in|on)-[0-9a-f]{64}$/.test(f));
    } catch (e) {
      return [];
    }
  }
  tidy() {
    for (const f of this.list())
      try {
        if (!(JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8')).until > this.now()))
          fs.unlinkSync(path.join(this.dir, f));
      } catch (e) {
        void e;
      }
  }
  revoke() {
    const l = this.list();
    for (const f of l) fs.unlinkSync(path.join(this.dir, f));
    return l.length;
  }
}

class Owner {
  // stats: the sums of days; W: the world; P: the problems of people; health: how the server is; dir: its folder; url: the address of the game
  constructor(o) {
    Object.assign(this, { now: Date.now }, o);
    this.doors = new Doors(o.dir, this.now);
    this.password = new Password(this.doors.dir, this.now);
    this.kept = null;
  }
  cookie(req) {
    const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{43})(?:;|$)`).exec(String(req.headers.cookie || ''));
    return m ? m[1] : '';
  }
  // Wrong keys are not counted by address: 256 bits cannot be guessed, and a page of a stranger with twenty hidden pictures would lock the owner out.
  // How often one address may ask at all is held by the web server (deploy/nginx.conf)

  // true: answered. false: there is no such address, the caller says so. read: the letter that came with a POST, ip: from which home
  async page(P, req, res, { ours, ip, read }) {
    if (P !== '/admin' && !P.startsWith('/admin/')) return false;
    const post = req.method === 'POST',
      get = req.method === 'GET',
      on = this.cookie(req),
      link = /^\/admin\/in\/([\w-]{43})$/.exec(P);
    if (!on && !link && !this.password.get()) return false;
    const { page, enter, phone, ask, numbers, JS } = require('./report.js'),
      out = (body, head, code = 200, type = 'text/html') => {
        res.writeHead(
          code,
          Object.assign(
            {
              'Content-Type': type + '; charset=utf-8',
              'Cache-Control': 'no-store',
              'X-Robots-Tag': 'noindex, nofollow',
              'Referrer-Policy': 'same-origin',
              'X-Content-Type-Options': 'nosniff',
              'X-Frame-Options': 'DENY',
            },
            head,
          ),
        );
        res.end(body);
        return true;
      },
      welcome = (key) =>
        out(
          '',
          {
            Location: '/admin/',
            'Set-Cookie': `${COOKIE}=${key}; Path=/admin; Max-Age=${STAY / 1000}; HttpOnly; Secure; SameSite=Strict`,
          },
          303,
        );
    // the link itself only asks for a press: a messenger that looks at links before a person does would use it up
    if (link) {
      if (get) return this.doors.read('in', link[1]) ? out(enter(link[1])) : false;
      if (!post || !ours) return false;
      const key = this.doors.use(link[1]);
      if (!key) return false;
      return welcome(key);
    }
    if (P === '/admin/enter') {
      if (!this.password.get()) return false;
      if (get) return out('', { Location: '/admin/' }, 303);
      if (!post || !ours) return false;
      // a letter that cannot be read or is too long is no try and no fault of the server
      const letter = await read().catch(() => null);
      if (letter === null) return false;
      const said = await this.password.check(new URLSearchParams(letter).get('word') || '', ip);
      return said === 'in'
        ? welcome(this.doors.put('on', fresh(), STAY))
        : out(ask(said), {}, said === 'no' ? 401 : 403);
    }
    if (!this.doors.read('on', on)) return P === '/admin' && get && this.password.get() ? out(ask()) : false;
    if (P === '/admin' && get) return out(page(numbers(this.sums()), this.rest()));
    if (P === '/admin/page.js' && get) return out(JS, {}, 200, 'text/javascript');
    if (P === '/admin/phone' && post && ours)
      return out(phone(require('./qr.js').svg(`${this.url}/admin/in/${this.doors.link()}`)));
    return false;
  }
  sums() {
    const s = this.stats;
    return { days: s.days, today: s.sum(), from: s.from };
  }
  // what is not in the sums of days. It goes through all players and the letters, so it is done anew every five minutes at most
  rest() {
    const t = this.now();
    if (!this.kept || t - this.kept.t > 5 * MIN) {
      let sent = 0;
      for (const p of this.W().players.values()) if (p.given > 0 && !p.guest && !this.stats.skip(p)) sent++;
      this.kept = { t, sent, work: waiting(this.dir, { P: this.P && this.P(), moves: this.W().moves, now: t }) };
    }
    return {
      sent: this.kept.sent,
      work: this.kept.work,
      health: this.health(),
      ga: GA,
      live: LIVE,
      steps: STEPS,
      at: new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit' }).format(t),
    };
  }
}

// what lies there for the keepers, in numbers only: the same files that inbox.js reads to them in words. Of a very long file the end is enough
function waiting(dir, { P = null, moves = null, now = Date.now() } = {}) {
  const { notes, heaps } = require('./inbox.js'),
    { readKnown } = require('./tell/known.js'),
    out = { answers: 0, solved: 0, problems: 0, reports: 0, rules: 0, safety: 0, notes: 0, much: false };
  try {
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, 'prizes-waiting.json'), 'utf8')))
      out[/^r\d/.test(e.key) ? 'solved' : 'answers']++;
  } catch (e) {
    /* nobody has had such an answer yet */
  }
  // somebody reported a problem, and no keeper has said a word about it since
  if (P)
    for (const r of P.all.values())
      if (!['hide', 'close', 'back', 'wipe'].includes((P.keep[r.id] || {}).do) && P.state(r).reports > 0)
        out.problems++;
  const big = ['wishes.jsonl', 'notes.jsonl', 'private.jsonl'].reduce((n, f) => {
    try {
      return n + fs.statSync(path.join(dir, f)).size;
    } catch (e) {
      return n;
    }
  }, 0);
  if (big > MUCH) out.much = true;
  else
    for (const g of heaps(
      notes(dir).filter((i) => !i.withdrawn),
      readKnown(path.join(__dirname, 'known.json')),
    ))
      if (!g.entry || g.again) out[g.kind === 'private' ? 'safety' : g.kind === 'mechanic' ? 'rules' : 'notes']++;
  const seen = new Set();
  try {
    for (const l of fs.readFileSync(path.join(dir, 'reports.jsonl'), 'utf8').split('\n').slice(-5000)) {
      let r = null;
      try {
        r = JSON.parse(l);
      } catch (e) {
        continue;
      }
      const k = `${r.owner}/${r.move || r.thing}`;
      if (now - Date.parse(r.at) < 30 * DAY && (!moves || !r.move || moves.has(r.move))) seen.add(k);
    }
  } catch (e) {
    /* nobody has reported anything */
  }
  out.reports = seen.size;
  return out;
}
module.exports = { Owner, Doors, waiting, COOKIE };

if (require.main === module) {
  const D = new Doors(process.env.DATA_DIR || path.join(__dirname, 'data')),
    what = process.argv[2] || '',
    url = (process.env.PUBLIC_URL || 'http://localhost:8091').replace(/\/$/, '');
  if (what === 'link') console.log(`${url}/admin/in/${D.link()}`);
  else if (what === 'revoke') console.log(`${D.revoke()} links and browsers are out`);
  else if (what === 'list') {
    D.tidy();
    const l = D.list();
    console.log(
      `browsers that are in: ${l.filter((f) => f.startsWith('on')).length}, links not used yet: ${l.filter((f) => f.startsWith('in')).length}`,
    );
  } else if (what === 'password') {
    // only what owner/password.js made of it, on standard input (deploy/owner-password.mjs). A new password puts everybody out who came in with the old one
    if (new Password(D.dir).set(fs.readFileSync(0, 'utf8'))) {
      D.revoke();
      console.log('the password is set');
    } else {
      console.log('this is no hash of a password');
      process.exitCode = 1;
    }
  } else if (what === 'no-password') {
    new Password(D.dir).off();
    D.revoke();
    console.log('there is no password any more, and everybody is out');
  } else {
    console.log('node server/owner.js link | list | revoke | password | no-password');
    process.exitCode = 1;
  }
}
