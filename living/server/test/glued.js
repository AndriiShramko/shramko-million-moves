// Two lines that became one: whatever stands behind a // on the same line never runs, and nothing complains.
// It happened to the line that lays the far land under the near one: the grass of every world got stripes.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');

const PLACES = [path.join(__dirname, '..'), path.join(__dirname, '..', '..', 'client')];
const NOT_OURS = /\.min\.js$/;
const GLUED = /[;{}] *\/\/ .*\);/;

const glued = (text) => text.split('\n').flatMap((line, i) => (GLUED.test(line) ? [i + 1] : []));

module.exports.pure = async (test) => {
  await test('glued: no command of the page or of the server stands behind a comment on the same line', () => {
    assert.deepEqual(glued('a(); // why\nb();'), []);
    assert.deepEqual(glued('a(); // why b();'), [1]);
    const found = [];
    for (const dir of PLACES) {
      for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !NOT_OURS.test(f))) {
        for (const n of glued(fs.readFileSync(path.join(dir, f), 'utf8'))) found.push(`${f}:${n}`);
      }
    }
    assert.deepEqual(found, []);
  });
};
