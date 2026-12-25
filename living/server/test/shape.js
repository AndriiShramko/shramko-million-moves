// The form of what a stranger sends (shape.js): names that every object has by itself are no field of a card, and never reach a program.
'use strict';
const assert = require('assert');
const { odd, tame } = require('../shape.js');

const NAMES = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty', 'toJSON'];

module.exports.pure = async (test) => {
  await test('shape: a field with a name that every object has is left out, and the rest is read as always', () => {
    for (const k of NAMES) {
      const o = tame(
        JSON.parse(
          `{"${k}":{"a":1},"title":"A dead lamp","words":{"${k}":"x","de":{"${k}":1,"title":"Lampe"}},"links":[{"${k}":1,"url":"u"}]}`,
        ),
      );
      assert.deepEqual(o, { title: 'A dead lamp', words: { de: { title: 'Lampe' } }, links: [{ url: 'u' }] }, k);
      assert.equal(odd(o), '', k);
      assert.equal(String(o.links), '[object Object]', k);
    }
  });
  await test('shape: words, numbers, empty things and lists stay as they are, and nothing is written into what was sent', () => {
    const o = { a: null, b: 0, c: false, d: '', e: [1, [2, 'x']], f: {} };
    const was = JSON.stringify(o);
    assert.deepEqual(tame(o), o);
    assert.equal(JSON.stringify(o), was);
    for (const v of [null, undefined, 'toString', 7, true]) assert.equal(tame(v), v);
  });
  await test('shape: what is too deep is still refused, and does not make the server fall over', () => {
    let deep = 1;
    for (let i = 0; i < 20000; i++) deep = [deep];
    assert(odd(tame({ title: deep })));
  });
};
