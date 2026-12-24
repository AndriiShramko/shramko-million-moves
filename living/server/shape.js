// What a stranger sent as JSON, before anybody reads a word of it: only words, numbers, yes and no, in lists and objects that are not deep. The names
// that every object has by itself (toString, valueOf) make a program fall over as soon as it wants to read such a thing as a text.
'use strict';
const DEEP = 6;
const MANY = 2000; // things in all

// one sentence when it is something else, or ''
function odd(o) {
  let level = [o], n = 0;
  for (let d = 0; level.length; d++) {
    const next = [];
    for (const v of level) {
      if (!v || typeof v !== 'object') continue;
      const names = Array.isArray(v) ? [] : Object.keys(v);
      if (d >= DEEP || names.some((k) => k in {} || k === 'toJSON')) return SAY;
      for (const x of Object.values(v)) next.push(x);
    }
    n += next.length;
    if (n > MANY) return SAY;
    level = next;
  }
  return '';
}
const SAY = 'Only plain words can stand here: each field is a sentence, a number, or a list of them.';

module.exports = { odd };
