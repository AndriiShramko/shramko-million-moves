// Names that are in every object of JavaScript ("__proto__", "constructor", "toString", "hasOwnProperty"), sent wherever a word is taken: in the address,
// in the question, in the body. One "find/__proto__/no" once wrote into the common ancestor of ALL objects, and every world had it until the restart.
//   node test/names.js      starts its own server on its own port in its own folder, takes a few seconds and stops it. run.js calls it like the others
// Two things are looked at. Nobody writes into a common ancestor: this very file is loaded into the server before it starts (node -r) and says so at once.
// And such a name is a word like any other: the answer is the same as to a word of the same shape that means nothing ("qqnstructor").
if (/server\.js$/.test(process.argv[1] || '') && !process.env.NAMES_OFF) {
  const seen = new Set(),
    look = () => {
      for (const [n, o] of [
        ['Object', Object.prototype],
        ['Array', Array.prototype],
        ['Function', Function.prototype],
        ['String', String.prototype],
        ['Object itself', Object],
      ])
        for (const k of Object.keys(o))
          if (!seen.has(n + k)) {
            seen.add(n + k);
            console.log(`POLLUTED ${n}: ${k} = ${String(o[k]).slice(0, 60)}`);
          }
    };
  setInterval(look, 15).unref();
}
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  http = require('http'),
  { spawn } = require('child_process');
const NAMES = ['__proto__', 'constructor', 'toString', 'hasOwnProperty'],
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGE = [
  'words',
  'lang',
  'fly',
  'world',
  'names',
  'see',
  'fame',
  'problem',
  'library',
  'photo',
  'me',
  'note',
  'fault',
  'entry',
  'mechanics',
];
const MORE = [
  'next',
  'make',
  'do',
  'wish',
  'give',
  'library',
  'fame',
  'look',
  'task',
  'problem',
  'solve',
  'door',
  'broken',
  'tell',
  'me',
  'name',
  'mechanics',
  'field',
  'find',
  'words',
  'world',
  'bin',
  'back',
  'remove',
  'github',
  'hide',
  'prize',
  'code',
  'wishes',
  'ways',
  'around',
  'entry',
  'coins',
];
// what they answer tells the neighbours, or the engine that runs a move, and is never the same for two players: there only the number of the answer is compared
const FREE = ['around', 'world', 'worlds', 'look', 'next', 'make', 'photo'];

module.exports = { NAMES };
module.exports.pure = async (test) => {
  await test('names: no table that is asked with a word from outside knows "constructor", and no list of a player does', () => {
    const { WALL, COST, plan } = require('../laws.js'),
      { drain } = require('../slices.js'),
      { WAYS } = require('../fields.js'),
      { TASKS } = require('../tasks.js'),
      { Finds } = require('../finds.js'),
      photo = require('../photo.js');
    void photo;
    for (const [n, T] of Object.entries({ WALL, COST, WAYS, TASKS }))
      for (const k of NAMES) assert.equal(T[k], undefined, `${n} knows ${k}`);
    for (const [f, n] of [
      ['world/minds.js', 'FACE'],
      ['photo.js', 'VIEW'],
      ['photo.js', 'WALLS'],
    ])
      assert(
        new RegExp(`\\b${n} = bare\\(`).test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')),
        `${n} in ${f} has an ancestor`,
      );
    for (const k of NAMES) {
      const b = drain(plan({ name: 'x', build: [{ wall: k, from: [1, 1], to: [4, 1] }] }, false, [100, 100]));
      assert.equal(b.builds.length, 1);
      assert(Number.isFinite(b.cost), k);
      for (const e of b.builds) assert.equal(e.mat, 'wood', k);
    }
    {
      const { Folder } = require('../folder.js'),
        head = (ext) =>
          Folder.prototype.head.call({}, { id: 'r1' }, { n: 1 }, ext, { id: 'p1', name: 'Ann', mark: '0123456789' });
      for (const k of NAMES) assert.equal(head(k), head('md'), 'a file of the kind ' + k);
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-names-'));
    fs.writeFileSync(
      path.join(dir, 'finds.json'),
      '{"p1":{"labs":{"n":"101","share":0.9,"at":1,"l":[]}},"__proto__":{"zz":{"n":1}}}',
    );
    for (const o of [{}, { dir }]) {
      const F = new Finds(Object.assign({ TASKS, W: () => ({ mine: () => [] }) }, o));
      for (const id of ['p1', 'p2'])
        for (const k of NAMES) {
          F.no({ id }, k);
          F.asked({ id }, k);
          assert(F.put({ id }, k).error, k);
          assert.equal(F.facts({ p: id, find: k }), undefined);
        }
      if (o.dir) assert.equal(F.mine({ id: 'p1' }).labs.share, 0.9);
    }
    assert.equal({}.no, undefined, 'the ancestor of all objects was written into');
    assert.equal({}.asked, undefined);
    assert.equal({}.zz, undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  });
};
module.exports.server = async (test) => {
  await test('names, over HTTP: "__proto__" and its like are words like any other in every address, question and body', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-names-')),
      port = 26000 + Math.floor(Math.random() * 1500),
      base = 'http://127.0.0.1:' + port;
    let log = '';
    const srv = spawn(process.execPath, ['-r', __filename, path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    // every player comes from an address of this computer alone (127.1.x.y): one address may bring only so many
    const call = (u, b, ip) =>
      new Promise((yes, no) => {
        const q = http.request(
          {
            host: '127.0.0.1',
            port,
            localAddress: ip || '127.0.0.1',
            path: encodeURI(u),
            method: b === undefined ? 'GET' : 'POST',
            headers: { origin: base },
          },
          (r) => {
            const l = [];
            r.on('data', (d) => l.push(d));
            r.on('end', () => yes({ s: r.statusCode, t: Buffer.concat(l).toString('utf8') }));
          },
        );
        q.on('error', no);
        q.setTimeout(9000, () => q.destroy(new Error('no answer to ' + u)));
        q.end(b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b));
      });
    try {
      for (let i = 0; ; i++) {
        await sleep(100);
        try {
          if ((await call('/api/world/health')).s === 200) break;
        } catch (e) {
          if (i > 200) throw new Error('the server did not start: ' + log.slice(-800));
        }
      }
      let nth = 0;
      const fresh = async () => {
        const ip = `127.1.${nth >> 7}.${(nth++ & 127) + 1}`,
          r = await call('/api/world/invite', {}, ip);
        let k = '';
        try {
          k = JSON.parse(r.t).key;
        } catch (e) {
          void e;
        }
        assert(k, 'no key: ' + r.t.slice(0, 200));
        await call(`/w/${k}/start`, {}, ip);
        return { k, ip };
      };
      const one = await fresh(),
        words = new Set(MORE);
      for (const m of (await call(`/w/${one.k}/rules`, undefined, one.ip)).t.matchAll(/\/w\/[^/\s]+\/([a-z]+)/g))
        words.add(m[1]);
      assert(words.size > 30);
      const body = (p) =>
          `{"${p}":{"zz1":1},"id":"${p}","n":"${p}","k":"${p}","lang":"${p}","task":"${p}","problem":"${p}","step":"${p}","words":{"${p}":"x"},"text":"hello","to":"${p}","what":"${p}","kind":"${p}","title":"${p}","side":"${p}","view":"${p}"}`,
        bad = [];
      let n = 0;
      // who lives next door is chance: the plot of one of the two may lie beside the first inhabitants, so the names of the worlds around do not count
      const say = (k, t, p) =>
        t
          .split(k)
          .join('KEY')
          .split(p)
          .join('NAME')
          .replace(/(\bworld\d+ = )"[^"]*"/g, '$1"#"')
          .replace(/-?\d+(\.\d+)?/g, '#');
      // what the same questions bring with one word in all their places
      const ask = async (W, p, o) => {
        const out = [];
        for (const [u, b, free] of W) {
          const r = await call(u.replace('KEY', o.k), b, o.ip);
          n++;
          out.push([u, r.s, free ? '' : say(o.k, r.t, p)]);
          if (r.s >= 500) bad.push(`${r.s} ${u}`);
        }
        return out;
      };
      const sets = [...words].map(
        (w) => (p) =>
          [
            [`/w/KEY/${w}/${p}`],
            [`/w/KEY/${w}/${p}/zz2`],
            [`/w/KEY/${w}/${p}/zz3`, body(p)],
            [`/w/KEY/${w}`, body(p)],
            [`/w/KEY/${w}/zz4/${p}`, body(p)],
            [`/w/KEY/${w}/${p}/no`, {}],
            [`/w/KEY/${w}/buy/${p}`, {}],
            [`/w/KEY/${w}?view=${p}&id=${p}&kind=${p}&lang=${p}`],
          ].map(([u, b]) => [u, b, FREE.includes(w)]),
      );
      for (const q of PAGE)
        sets.push((p) => [
          [`/api/world/${q}?k=KEY&id=${p}&lang=${p}&n=${p}&code=${p}`],
          [`/api/world/${q}/${p}?k=KEY`],
          [`/api/world/${q}?k=KEY`, body(p)],
        ]);
      sets.push((p) => [
        [
          `/w/KEY/do`,
          `[{"${p}":{"zz5":1}},{"visit":"${p}"},{"wear":"${p}"},{"paint":{"${p}":"#ff0000"}},{"let":{"${p}":"all"}},{"rule":{"${p}":1}},{"look":"${p}"},{"face":"${p}"}]`,
        ],
        [
          `/w/KEY/make`,
          `{"code":"({name:'x',things:{a:{look:[[0,0,0,1,1,1,'#ff0000']],at:[3,3],face:'${p}',think(){return {face:'${p}'}}}},build:[{wall:'${p}',by:'${p}',from:[2,2],to:[5,2]}]})"}`,
        ],
        [
          `/w/KEY/make`,
          `{"code":"({name:'x',things:{${p}:{look:[[0,0,0,1,1,1,'#ff0000']]}},__proto__:{zz6:1}})"}`,
          'free',
        ],
        [`/w/KEY/me`],
      ]);
      // one player asks for a few of these lists; a second one, new as well, asks the same with a word of the same length that means nothing. What differs there by itself (chance) is no find
      const left = [],
        odd = [],
        twin = (p, q) => (p[0] === '_' ? '__' + q + p.slice(4) : q + p.slice(2));
      for (let i = 0; i < sets.length; i += 6)
        for (const p of NAMES) left.push([(w) => sets.slice(i, i + 6).flatMap((f) => f(w)), p]);
      const helper = async () => {
        for (let j = left.shift(); j; j = left.shift()) {
          const [f, p] = j,
            q = twin(p, 'qq'),
            z = twin(p, 'zz'),
            [now, was] = await Promise.all([
              fresh().then((o) => ask(f(p), p, o)),
              fresh().then((o) => ask(f(q), q, o)),
            ]),
            other = now.map((e, x) => x).filter((x) => now[x][1] !== was[x][1] || now[x][2] !== was[x][2]);
          if (!other.length) continue;
          const again = await ask(f(z), z, await fresh());
          for (const x of other)
            if (now[x][1] !== was[x][1] || again[x][2] === was[x][2])
              odd.push([now[x][0], p, was[x][1], now[x][1], was[x][2], now[x][2]]);
        }
      };
      await Promise.all(Array.from({ length: 6 }, helper));
      await sleep(60);
      if (process.env.NAMES_SHOW) {
        console.log(n, 'requests,', nth, 'players,', odd.length, 'odd');
        for (const e of odd) {
          let k = 0;
          while (e[4] && e[4][k] === e[5][k]) k++;
          console.log(
            e[0],
            e[1],
            e[2],
            e[3],
            '|',
            String(e[4])
              .slice(Math.max(0, k - 30), k + 60)
              .replace(/\n/g, '/'),
            '|',
            e[5].slice(Math.max(0, k - 30), k + 60).replace(/\n/g, '/'),
          );
        }
      }
      const dirt = log
        .split('\n')
        .filter((l) => /POLLUTED|TypeError|RangeError|is not a function|Cannot (read|set|convert)/.test(l));
      assert.deepEqual([...new Set(dirt)].slice(0, 5), [], 'the server says');
      assert.deepEqual(bad.slice(0, 5), [], 'broken answers');
      assert.deepEqual(
        odd.slice(0, 3).map((e) => [e[0], e[1], e[2], e[3], String(e[4]).slice(0, 300), e[5].slice(0, 300)]),
        [],
        `${odd.length} answers are others than for a word that means nothing`,
      );
      assert(n > 3000, n + ' questions');
    } finally {
      srv.kill();
      await sleep(200);
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  });
};
if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (name, f) => {
      const t = Date.now();
      try {
        await f();
        console.log('ok  ', name, Date.now() - t, 'ms');
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n    ', e.message);
      }
    };
    await module.exports.pure(test);
    await module.exports.server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
