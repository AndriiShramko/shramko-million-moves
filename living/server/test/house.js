// Who lives with whom. Only an open page tells it: an AI asks from the address of the service it runs on, and there strangers stand side by side.
// pure(test) needs no server; server(test) starts its own, and everybody in it comes from the address that the check gives them.
'use strict';
const assert = require('assert');
const { freePort, answers } = require('./own-server.js');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Fame } = require('../fame.js');
const { housed } = require('../prizes.js');

const HERE = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pure(test) {
  await test('house: only an open page tells where somebody lives, and the mark of an older server, where a chat had it too, says nothing', () => {
    const p = { id: 'p1' },
      f = new Fame({ players: new Map([['p1', p]]) }, { now: () => 1.9e12 });
    assert(!housed(p));
    assert(!housed(null));
    assert(!housed({ id: 'p2', clicked: 1 }), 'a chat can send somebody walking too');
    p.paged = 1;
    assert(!housed(p), 'the mark that a chat could have');
    f.same(p, 'one');
    assert(housed(p));
    assert.equal(p.paged, 1.9e12);
  });
  await test('house: what somebody makes brings them fame when trusted players use it, each of them once, never through accounts of their own that nobody trusts', () => {
    const [A, B, C] = ['p1', 'p2', 'p3'].map((id) => ({ id, name: id })),
      f = new Fame({ players: new Map([A, B, C].map((p) => [p.id, p])), t: 0 }, { now: () => 1.9e12 });
    f.trusted = new Set([A.id, C.id]);
    f.used(A, 'p1/lamp', B);
    f.used(A, 'p1/lamp', A);
    assert.equal(f.units(A).author, 0, 'an account that nobody trusts, or the maker alone, brings fame');
    f.used(A, 'p1/lamp', C);
    f.used(A, 'p1/lamp', C);
    assert.equal(f.units(A).author, 1);
  });
  await test('house: no side of fame grows by people of the own house, also not the side of an author', () => {
    const P = (id, home) => ({ id, name: id, home }),
      me = P('p1', ['p2']),
      l = [me, P('p2'), P('p3')],
      f = new Fame({ players: new Map(l.map((p) => [p.id, p])) }, { now: () => 1.9e12 });
    f.trusted = new Set(['p2', 'p3']);
    f.used(me, 'cat.js', l[1]);
    assert.equal(f.units(me).author, 0, 'a second account of the own house has used it');
    f.used(me, 'cat.js', l[2]);
    assert.equal(f.units(me).author, 1);
  });
}

async function server(test) {
  const { Browser } = require('./entry.js');
  const port = await freePort(),
    base = `http://127.0.0.1:${port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-house-'));
  const env = Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base });
  const srv = spawn(process.execPath, [path.join(HERE, 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
  const up = async () => {
    await answers(base, srv, () => log);
  };
  // a person with an AI: both ask from the address that is given
  const born = async (name, from) => {
    const b = new Browser(base);
    b.from = from;
    const key = (await b.ask('/api/world/invite', {})).j.key;
    const ai = (u, d) => {
      const c = new Browser(base, 'curl/8');
      c.from = from;
      return c.ask(u, d === undefined ? d : JSON.stringify(d));
    };
    const W = (u, d) => ai(`/w/${key}/${u}`, d),
      s = await W('start', { name });
    assert.equal(s.s, 200, s.t);
    return {
      name,
      W,
      page: () => b.ask('/api/world/me'),
      order: (o) => ai('/api/world/order', Object.assign({ key }, o)),
    };
  };
  // what is kept of a player: the last row of what they are, and the last one of their numbers (save.js, playerRows)
  const kept = async (name) => {
    const t = Date.now();
    while ((await (await fetch(base + '/api/world/health')).json()).save.at <= t) await sleep(200);
    const rows = new Map();
    for (const l of fs.readFileSync(path.join(dir, 'world.jsonl'), 'utf8').split('\n').filter(Boolean)) {
      const { k, v } = JSON.parse(l);
      if (k) rows.set(k, v);
    }
    for (const [k, v] of rows)
      if (k.startsWith('p:') && v && v.name === name) return Object.assign({}, v, rows.get('o:' + v.id).n);
    return undefined;
  };
  const linked = (a, b) => [a, b].some((p) => (p.home || []).length || (p.crowd || []).length);
  try {
    await up();
    await test('house, over HTTP: the AIs of two strangers ask from one address and make them no house, their pages do', async () => {
      const a = await born('Vera H', '127.0.7.1'),
        b = await born('Emil H', '127.0.7.1');
      for (const x of [a, b]) {
        assert.equal((await x.W('next')).s, 200);
        const r = await x.order({ orders: [{ go: [3, 3] }] });
        assert(r.s === 200 || r.s === 404, r.t); // whether a chat may order here or not: it tells no house
      }
      const [A, B] = [await kept(a.name), await kept(b.name)];
      assert(A && B, 'the players are not in the file');
      assert(!linked(A, B), 'two strangers are one house for ever: ' + JSON.stringify([A.home, B.home]));
      assert(!housed(A) && !housed(B), 'the keeper would read that their house is known');
      for (const x of [a, b]) assert.equal((await x.page()).s, 200);
      const [C, D] = [await kept(a.name), await kept(b.name)];
      assert(linked(C, D), 'two pages at one address are one house');
      assert(housed(C) && housed(D));
    });
    await test('house, over HTTP: the keeper reads of everybody whose AI alone was here that their house is not known', async () => {
      const [V, C, D] = [
        await born('Vera K', '127.0.7.2'),
        await born('Cora K', '127.0.7.3'),
        await born('Dan K', '127.0.7.4'),
      ];
      const done = async (x, u, o) => {
        const r = await x.W(u, o);
        assert(/DONE/.test(r.t), r.t);
        return r.t;
      };
      const id = /\b(r\d+)\b/.exec(
        await done(V, 'problem', {
          title: 'Frogs die on the road by our school',
          wrong: 'Every spring the frogs cross the road at night and many of them are run over.',
          who: 'the children of a school',
          known: 'Nobody has counted them.',
          own: 'We carry them over in buckets.',
          solved: 'there is a plan that the town accepts',
          by: 'asker',
          steps: [{ what: 'Look which roads other towns close at night in spring', min: 10 }],
        }),
      )[1];
      fs.writeFileSync(path.join(dir, 'problems.json'), JSON.stringify({ [id]: { do: 'class', class: 'middle' } }));
      const n = /result (\d+)/.exec(
        await done(C, `problem/${id}/result`, {
          text: 'A list of twelve towns that close such roads in the nights of spring, and how they decide.',
        }),
      )[1];
      await done(D, `problem/${id}/check/${n}`, {
        same: true,
        how: 'I looked at three of them, and they are the same as in the list.',
      });
      await done(V, `problem/${id}/solved/${n}`, { text: 'The town has said yes to this plan.' });
      const told = async (name) => {
        const sheet = require('../inbox.js').report(dir, { known: [] });
        const line = sheet.split('\n').find((l) => l.includes(`"${name}"`) && /helped|brought by/.test(l));
        return line ? /the house is not known/.test(line) : undefined;
      };
      const wait = async (name, want) => {
        let r;
        for (let i = 0; i < 60; i++) {
          r = await told(name);
          if (r === want) return;
          await sleep(200);
        }
        assert.equal(r, want, name);
      };
      for (const x of [V, C]) await wait(x.name, true);
      assert.equal((await C.page()).s, 200);
      await wait(C.name, false);
      await wait(V.name, true);
    });
  } finally {
    srv.kill();
    await sleep(200);
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (e) {
      /* a temporary folder may stay */
    }
  }
  return log;
}
module.exports = { pure, server };

if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (n, f) => {
      try {
        await f();
        console.log('ok  ', n);
      } catch (e) {
        bad++;
        console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n'));
      }
    };
    await pure(test);
    await server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
