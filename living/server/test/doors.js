// The two doors of an AI are made from one table (doors/words.js), and what is said about a word stands in doors/tools.js: do they fit?
'use strict';
const assert = require('assert');
const { WORDS, TOOLS } = require('../doors/tools.js'),
  rows = require('../doors/words.js');

// the table asks the game for nothing before a word is said, so a game that knows nothing is enough to read it
const nothing = new Proxy({}, { get: () => () => {} });

exports.pure = async (test) => {
  const R = rows(nothing),
    names = Object.keys(R).sort();
  await test('doors: every word of an AI has one row in the table, and every row is a word', () => {
    assert.equal(new Set(WORDS).size, WORDS.length, 'a word stands twice');
    // start makes the player, so it comes before the table
    assert.deepEqual(names, WORDS.filter((w) => w !== 'start').sort());
    assert.equal(R.toString, undefined, 'something that is no word is taken for one');
  });
  await test('doors: a tool of the connector and an address both find something to do', () => {
    for (const w of names) {
      const r = R[w];
      if (TOOLS.some((t) => t.name === w)) assert(r.tool || r.does, w + ' is a tool and does nothing');
      // the parts of the rules have an address of their own, open before the player is there
      if (w !== 'rules') assert(r.ask || r.does || r.send, w + ' is an address and does nothing');
      assert([undefined, 'before', 'after'].includes(r.news), w + ': news ' + r.news);
      for (const k of Object.keys(r))
        assert(
          'does from none tool ask send news quiet most type file wakes'.split(' ').includes(k),
          `${w}: what is ${k}?`,
        );
    }
  });
};
