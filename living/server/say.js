// Small words for an AI: names in quotes, how long ago, how many, on which level; and letters that a shell has spoiled
'use strict';
const { text } = require('./laws.js');
const q = (s) => JSON.stringify(text(s, 160)),
  ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    return s < 90 ? s + ' s ago' : s < 5400 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago';
  };
const some = (n, w, l) => `${n} ${Number(n) === 1 ? w : l || w + 's'}`;
// a stranger did it with a line of that player (acts.js, brand): the sentence never says that it was the player
const other = (e, s) =>
  e.not && e.type !== 'coins' ? s.replace(q(e.who), () => `somebody else, in the name of ${q(e.who)},`) : s;
const lvl = (n) => (n ? ` on level ${n} (${n > 0 ? 'the sky' : 'under the ground'})` : '');
const LOST =
    'NOT DONE. Letters arrived as question marks: the shell lost them. Save the body to a UTF-8 file and send it with --data-binary @file.',
  lost = (...a) => a.some((v) => /\?\?/.test(String(v || '')) && !/[^\u0000-\u007f]/.test(String(v))),
  lostCode = (v) => lost(String(v || '').replace(/\s\?\?=?\s/g, ' ')); // in code ` ?? ` and ` ??= ` are JavaScript (the example in rules.md has them), not lost letters
const named = (v) =>
  typeof v === 'number' || /^\d{1,9}$/.test(String(v === null || v === undefined ? '' : v).trim())
    ? 'world' + String(v).trim()
    : v;
const strange = (s) => {
  s = String(s || '');
  return /\?\?/.test(s) || /\ufffd/.test(s) || /[\u00c0-\u00ff][\u0080-\u00bf]/.test(s);
};
module.exports = { q, ago, some, other, lvl, LOST, lost, lostCode, named, strange };
