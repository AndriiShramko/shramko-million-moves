// "Save everything": the inner world of a player as files that stand alone, and back again out of them (parcel.js). pure(test) needs no server
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawnSync } = require('child_process');
const { Spaces } = require('../spaces.js'),
  { ready } = require('../cage.js'),
  { L } = require('../laws.js'),
  { Bin, OWN } = require('../bin.js'),
  Parcel = require('../parcel.js');

const look = "look: [[0,0,0, 1,1,1, '#ffffff']]";
function game() {
  const s = new Spaces(),
    [A, B, C] = ['Anna', 'Boris', 'Carl'].map((name) => s.common.join({ name })),
    notes = [];
  A.lets = 'friends';
  A.friends.push(B.id);
  const drafts = { keep: () => 1, said: () => '', built() {} };
  Parcel.meet({
    W: s.common,
    spaces: s,
    drafts,
    entry: { made: (p, by, m) => notes.push([p.id, by, m.id]) },
    mark() {},
  });
  const make = (w, p, code, o) => {
    const r = w.make(p, code, o);
    assert(!r.error, r.error);
    return r.move;
  };
  return { s, A, B, C, make, notes };
}
// what stands there, without numbers
const seen = (w) =>
  [...w.units.values()]
    .filter((u) => !u.hero)
    .map((u) => JSON.stringify([u.T.kind, u.T.name, u.kn, u.x, u.z, u.lv, u.tint, u.T.look]))
    .sort()
    .concat(String(w.laid()));

async function pure(test) {
  await ready();
  await test('save: the whole inner world is files that check themselves, and out of them it stands again in the world of somebody else', () => {
    const { s, A, B, C, make, notes } = game(),
      w = s.move(A, A.id);
    make(
      w,
      A,
      `({ name: '../../Hut "x"', rules: { name: 'Bay' }, build: [{ floor: '#112233', from: [1, 1], to: [5, 5], fill: true }], things: {
      a: { name: 'A', at: [[3, 3], [6, 3], [9, 3]], ${look} }, b: { name: 'B', at: [0, 9], ${look} } } });`,
      { words: 'my secret wish' },
    );
    const m = [...w.moves.values()][0];
    assert(w.trim(m.id, { kind: 'b' }).n);
    m.tints = [{ kind: 'a', n: 1, color: '#ff0000' }];
    [...m.us].find((u) => u.kn === 1).tint = '#ff0000';
    s.move(B, A.id);
    make(w, B, `({ name: 'Lamp\\u2028x', things: { l: { name: 'Lamp', at: [20, 20], ${look} } } })`);
    const page = Parcel.page(A, 'http://x/w/KEYKEYKEY1');
    assert(/save\/all/.test(page) && /moves\/02-lamp/.test(page) && /clear yes/.test(page), page);
    const all = JSON.parse(Parcel.file(A, 'all')),
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-save-'));
    assert(all['README.md'].includes('# Bay') && all['LICENSE.md'].includes('AGPL-3.0-or-later'));
    assert(!/KEYKEYKEY1|my secret wish/.test(JSON.stringify(all)), 'a key or the words of the person stand in it');
    for (const [n, t] of Object.entries(all)) {
      assert(/^[\w.-]+(\/[\w.-]+)*$/.test(n) && !n.includes('..'), n);
      assert.equal(Parcel.file(A, n), t);
      fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true });
      fs.writeFileSync(path.join(dir, n), t);
    }
    const check = () => spawnSync(process.execPath, ['check.mjs'], { cwd: dir, encoding: 'utf8' });
    assert.equal(check().status, 0, check().stdout + check().stderr);
    const moves = Object.keys(all)
      .filter((n) => n.startsWith('moves/'))
      .sort();
    for (const n of moves)
      assert.match(Parcel.bring(C, fs.readFileSync(path.join(dir, n), 'utf8').replace(/\n/g, '\r\n'), 'a1'), /^DONE/);
    assert.deepEqual(seen(s.of(C.id)), seen(w));
    assert.equal(notes.length, moves.length, 'the diary does not know of it');
    for (const n of moves) assert.match(Parcel.bring(C, all[n], 'a1'), /already/);
    assert.equal(s.own(C), moves.length);
    assert(!C.place && s.common.body(C), 'the person was moved');
    // the check is red for a file that is no program, and for a key
    fs.writeFileSync(path.join(dir, moves[0]), all[moves[0]].slice(0, -20));
    assert.equal(check().status, 1);
    fs.writeFileSync(path.join(dir, moves[0]), all[moves[0]]);
    fs.appendFileSync(path.join(dir, 'README.md'), 'https://x/w/abcdefgh12345678/make');
    assert.match(check().stdout, /key of a player/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await test('save: reading the files has a ceiling, and a chat with tools stands under the same one', () => {
    const { A } = game(),
      p = { ...A, id: 'p-often' };
    let n = 0;
    while (n < 1000 && !Parcel.often(p, 'world.json')) n++;
    assert.equal(n, 400);
    const row = /save: \{[^]*?tool: \(c, a\) =>([^]*?)ask:/.exec(
      fs.readFileSync(path.join(__dirname, '..', 'doors', 'words.js'), 'utf8'),
    )[1];
    assert(/Parcel\.often\(/.test(row), 'the tool save reads without a ceiling');
  });
  await test('save: a file that is no move, or lies in its first line, changes nothing it should not', () => {
    const { s, A, C } = game();
    assert.match(Parcel.page(A, 'x'), /nothing to save/);
    assert.equal(Parcel.file(A, 'all'), null);
    for (const t of ['', '# Read me', '{"format":1}', null, undefined]) assert.match(Parcel.bring(C, t), /^NOT DONE/);
    assert(!s.own(C));
    const box = `({ name: 'Box', things: { a: { name: 'A', at: [3, 3], ${look} } } })`,
      odd = {
        cut: [{ kind: 'x'.repeat(999) }, null, 5, { lv: 1e9 }, { kind: 'a', n: 'x' }],
        tints: [{ kind: 'a', n: 0, color: 'url(x)' }, {}],
        p: A.id,
        by: 'z'.repeat(999),
      };
    assert.match(Parcel.bring(C, `// Million Moves ${JSON.stringify(odd)}\n${box}`), /^DONE/);
    const m = [...s.of(C.id).moves.values()][0];
    assert.deepEqual([m.p, m.cut, m.tints], [C.id, undefined, undefined]);
    assert.match(Parcel.bring(C, `// Million Moves {broken\n${box}`), /^NOT DONE/);
    assert.match(Parcel.bring(C, `(${'x'.repeat(L.INNER.code + 1)})`), /^NOT DONE.*longer/);
    assert.match(Parcel.bring(C, `(() => { while (true); })()`), /^NOT DONE/);
  });
  await test('back: the last ten states of a thing outlive any number of tries at other things, and each stands in the list once', () => {
    const rows = new Map(),
      bin = new Bin({
        db: {
          put: (k, n, f) => rows.set(k, f()),
          del: (k) => rows.delete(k),
          get: (k) => JSON.parse(rows.get(k) || 'null'),
          keys: () => [],
        },
      }),
      put = (ord, rev) =>
        bin.put('p1', {
          why: 'replaced',
          by: 'a1',
          row: { id: `m${ord}00${rev}`, ord, p: 'p1', by: 'a1', at: Date.now(), rev, code: 'x'.repeat(rev) + ord },
        });
    for (let i = 1; i <= 14; i++) assert(put(1, i));
    for (let k = 0; k < 40; k++) for (let i = 1; i <= 12; i++) assert(put(2 + (k % 3), 100 * k + i), 'the bin says no');
    const l = bin.states('p1', 1);
    assert.deepEqual(
      l.map((e) => e.rev),
      [14, 13, 12, 11, 10, 9, 8, 7, 6, 5],
    );
    assert.equal(bin.open('p1', l[9]).row.code, 'xxxxx1');
    assert(bin.of('p1').filter((e) => e.size).length <= OWN.n, 'the shelf has no end');
  });
}
module.exports = { pure };
