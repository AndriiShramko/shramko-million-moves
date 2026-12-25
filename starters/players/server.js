// People in one world see each other: every page says where its person is, ten times a second everybody hears about those around them. No accounts, no
// disk, no packages: node server.js . How to run it: README.md
'use strict';
const http = require('http');
const { check } = require('./pass.js'),
  { open } = require('./socket.js');

const NEAR = 60, // so many others a person sees at most, the nearest ones
  QUIET = 30000, // ms without a word: this visitor is gone
  WORDS = 40, // messages of one visitor in a second
  round = (v) => Math.round(v * 100) / 100;

// o: { page: the origin of your page, world: the number of your world in the game, like 'world12', game: the address of the game, seats: how many at once, key: the public key when it is known already }
function world({ page, world: number, game, seats = 200, key = null, now = Date.now }) {
  const people = new Map(); // sub -> { line, sub, name, at, heard }
  let asked = 0,
    asking = null;
  // the key of the game, asked for once, and again when it has changed, at most once a minute
  const learn = () => {
    if (asking || now() - asked < 60000) return asking;
    asked = now();
    return (asking = fetch(`${game}/api/world/pass/key`, { signal: AbortSignal.timeout(8000) })
      .then((r) => r.json())
      // a game that is busy answers with something else, and the key that is known stays
      .then((k) => {
        if (!k || k.crv !== 'Ed25519' || !k.kid || !k.x) throw new Error('that was no key');
        key = k;
      })
      .catch((e) => console.log('the key of the game did not come:', e.message))
      .finally(() => (asking = null)));
  };
  async function who(pass) {
    if (!key) await learn();
    if (!key) throw new Error('the game does not answer now');
    const want = { iss: game, aud: page, world: number, now: now() / 1000 };
    try {
      return check(pass, key, want);
    } catch (e) {
      if (!e.stale || !(await learn())) throw e;
      return check(pass, key, want);
    }
  }
  const leave = (p) => {
    if (people.get(p.sub) === p) people.delete(p.sub);
  };

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, people: people.size, seats }));
  });
  server.on('upgrade', (req, socket, rest) => {
    socket.on('error', () => socket.destroy());
    if (req.headers.origin !== page) return socket.destroy(); // only your own page may talk to it
    let me = null,
      busy = false,
      since = now(),
      words = 0;
    const late = setTimeout(() => !me && line && line.end(), 10000),
      say = (o) => line.send(JSON.stringify(o));
    const line = open(req, socket, rest, {
      end: () => {
        clearTimeout(late);
        if (me) leave(me);
      },
      // whatever comes counts, also a ping and what comes before the pass
      word: () => {
        if (now() - since > 1000) {
          since = now();
          words = 0;
        }
        if (++words > WORDS) line.end();
      },
      text: async (s) => {
        let m;
        try {
          m = JSON.parse(s);
        } catch {
          return line.end();
        }
        if (!m || typeof m !== 'object') return line.end();
        if (!me) {
          // the first word is the pass, never in the address: addresses are written into logs
          if (busy) return;
          busy = true;
          try {
            const p = await who(m.pass);
            if (line.over) return;
            const old = people.get(p.sub);
            if (!old && people.size >= seats) {
              say({ t: 'full' });
              return line.end();
            }
            me = { line, sub: p.sub, name: p.name.slice(0, 24), at: null, heard: now() };
            people.set(p.sub, me);
            if (old) old.line.end(); // the same person in a second window: the newer one counts
            say({ t: 'in', id: p.sub });
          } catch (e) {
            say({ t: 'no', why: e.message });
            line.end();
          }
          return;
        }
        me.heard = now();
        // x, y, z, the way they look. Whatever is no number is no place
        if (Array.isArray(m.at) && m.at.length === 4 && m.at.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5))
          me.at = m.at.map(round);
      },
    });
  });

  // ten times a second everybody hears who is around them
  function tell() {
    const all = [...people.values()].filter((p) => p.at);
    for (const p of all) {
      const far = (q) => (q.at[0] - p.at[0]) ** 2 + (q.at[2] - p.at[2]) ** 2,
        l = all.filter((q) => q !== p);
      if (l.length > NEAR) l.sort((a, b) => far(a) - far(b)).splice(NEAR);
      p.line.send(JSON.stringify({ t: 'around', n: people.size, l: l.map((q) => [q.sub, q.name, ...q.at]) }));
    }
  }
  const clocks = [
    setInterval(tell, 100),
    setInterval(() => {
      for (const p of people.values()) if (now() - p.heard > QUIET) p.line.end();
    }, 1000),
    setInterval(() => {
      for (const p of people.values()) p.line.ping();
    }, 20000),
  ];
  server.on('close', () => clocks.forEach(clearInterval));
  return { server, people };
}
module.exports = { world };

if (require.main === module) {
  const { PAGE, WORLD, GAME = 'https://moves.flyreelstudio.eu', SEATS, PORT = 8080 } = process.env;
  if (!/^https?:\/\/[^/]+$/.test(PAGE || '')) {
    console.log('Say where your page is: PAGE=https://name.github.io node server.js (without anything behind the name)');
    process.exit(1);
  }
  if (!/^world\d+$/.test(WORLD || '')) {
    console.log('Say which world of the game it is: WORLD=world12 (your AI reads the number with the word inside)');
    process.exit(1);
  }
  world({ page: PAGE, world: WORLD, game: GAME.replace(/\/$/, ''), seats: Number(SEATS) || 200 }).server.listen(PORT, () =>
    console.log(`people of ${PAGE} meet on port ${PORT}`),
  );
}
