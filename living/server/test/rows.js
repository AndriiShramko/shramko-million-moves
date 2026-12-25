// What two files of the server may not share: a kind of row on the disk, a name in one class. run.js calls it like the others.
const assert = require('assert'),
  fs = require('fs'),
  path = require('path');

async function pure(test) {
  // the race track wrote its rows as r:..., which are the problems of people: the next problem of a player would have been number NaN (24.12.2026)
  await test('store: two parts of the server never keep their rows under the same letters', () => {
    const dir = path.join(__dirname, '..'),
      whose = new Map(),
      bad = [];
    // the files of the server lie in folders too (doors/, world/)
    const files = fs
      .readdirSync(dir, { recursive: true })
      .filter((f) => f.endsWith('.js') && f !== 'store.js' && !/^(node_modules|test)[\\/]/.test(f));
    assert(
      files.some((f) => /^doors/.test(f)) && files.some((f) => /^world[\\/]/.test(f)),
      'the folders were not read',
    );
    for (const f of files)
      for (const m of fs
        .readFileSync(path.join(dir, f), 'utf8')
        .matchAll(/\bdb\.(?:put|get|del|keys)\((['`])([a-z]+:)/g)) {
        const w = whose.get(m[2]);
        if (!w) whose.set(m[2], f);
        else if (w !== f) bad.push(`${m[2]} in ${w} and ${f}`);
      }
    assert(whose.size > 6, 'the rows were not found: ' + [...whose.keys()]);
    assert.deepEqual([...new Set(bad)], []);
  });
  // the land had a second roomy(), and every thing that needed a free spot in the world asked the land instead (25.12.2026)
  await test('join: two files that give a class one name stop the server at its start', () => {
    const { join } = require('../join.js');
    class Thing {
      own() {}
    }
    join(Thing, { a: () => 1 }, { b: () => 2 });
    assert.equal(new Thing().a() + new Thing().b(), 3);
    for (const l of [[{ a() {} }], [{ own() {} }], [{ c() {} }, { c() {} }]])
      assert.throws(() => join(Thing, ...l), /two files give Thing the name/);
  });
}
module.exports = { pure };
