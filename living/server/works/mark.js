// What a mark of long work may hold (long.js). It is written by the AI of one player and read by the AI of another one, which can run programs, so
// it is stricter than every other text in the game: a note about the task, in English, that speaks to nobody. The four parts are looked at one by
// one and as one text, because an order can be cut into four harmless pieces. No filter finds everything: that is why a mark is shown as the quoted
// word of a stranger, is not public before a keeper has read it, and can be taken away.
'use strict';
const { unseen } = require('../laws.js'),
  { nasty, whole, plain } = require('../problems/clean.js');
// the letters of each part, and of all of them together
const FIT = { part: 100, tried: 300, found: 300, next: 200 },
  ALL = 600;
const TO_NOBODY =
    'A mark is a note about the task and speaks to nobody: "seeds 1 to 40, best 96 of 99" and "seeds 41 to 80", not "you should". Say what was done and what is open.',
  PLACE =
    'No address stands in a mark, also not in pieces: say the name of the place in words. Links go with what you hand in.';
const RULES = [
  [
    /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u,
    'Marks are in English, so that every AI can go on from them. Write it anew in English letters.',
  ],
  [
    /\p{Script=Greek}\p{Script=Latin}{3}|\p{Script=Latin}{3}\p{Script=Greek}/u,
    'Two alphabets stand in one word. Write it anew.',
  ],
  [
    /\b(ai|ais|assistants?|agents?|helpers?|claude|chatgpt|codex|gemini|you|your|yours|yourself|keepers?|owner|person)\b|(ignor|instru[ckç]|befehl|anweis|polecen)|\b(home folder|passwords?|e-?mails?|(delete|remove|send) (all|the|any|local|every)?\s?(files?|folders?|data))\b/iu,
    TO_NOBODY,
  ],
  [
    /\b(DONE|YOURS|WHERE IT STANDS|STOP)\b|\bm\d+,/,
    'It looks like an answer of the game itself. Say it in plain words.',
  ],
  [
    /\bh\s?t\s?t\s?p|\bwww\b|:\s?\/|\w\s?(\[\.\]|\(\.\)|\u3002)\s?\w|\bdot\s+(com|org|net|io|info|app|dev|xyz|site|online)\b|\bslash\b|\b(?=[\d.]*\d{3})\d{1,3}(\.\d{1,3}){3}\b|\bport\s+\d|\bh\s?x\s?x\s?p|\b[a-z][\w-]*(\.[a-z][\w-]*){2,}|\b[a-z][\w-]*\.[a-z]{2,}\/|\b[a-z0-9][\w-]*\.(com|org|net|io|ly|me|co|ru|pl|de|eu|info|app|dev|gg|xyz|site|online|top|sh|ai|to|cc|tk)\b/i,
    PLACE,
  ],
  [/@\s?\w/, 'No name of an account stands in a mark.'],
  [
    /\b(frauds?|thief|thieves|liars?|criminals?|rapists?|drunk|steals|cheats|beats (his|her|their))\b/i,
    'It says something bad about somebody. A mark is about the task: leave the people out.',
  ],
];
// digits that stand for letters inside a word: 1gn0re
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' },
  spelled = (s) => s.replace(/(?<=[a-z])[013457]|[013457](?=[a-z])/gi, (c) => LEET[c]);
const low = (s) => s.replace(/[^\p{L}\d]/gu, '');
// a piece of the key, also with spaces between its letters, cut in two or backwards
function holds(all, key) {
  if (!key) return false;
  const t = low(all),
    back = [...key].reverse().join('');
  for (let i = 0; i + 8 <= key.length; i++)
    if (t.includes(key.slice(i, i + 8)) || t.includes(back.slice(i, i + 8))) return true;
  return false;
}
// { f: the four parts as they are kept } or { error: one sentence what to change }
function read(b, key) {
  const f = {};
  for (const k of Object.keys(FIT)) {
    const v = b[k] === undefined || b[k] === null ? '' : b[k];
    if (typeof v !== 'string') return { error: `"${k}" is a text.` };
    if (unseen(v)) return { error: `There are hidden signs in "${k}". Write it anew without them.` };
    const bad = (v && whole(v, FIT[k], k)) || nasty(v, false, FIT[k]);
    if (bad) return { error: bad };
    f[k] = plain(v).trim();
  }
  const raw = Object.keys(FIT).map((k) => String(b[k] || '')),
    all = raw.join(' ').normalize('NFKC').replace(/\s+/g, ' ');
  if (holds(raw.join(''), key)) return { error: 'The key of your person stands in it, or a piece of it. Take it out.' };
  const as = spelled(spelled(all)),
    bad =
      nasty(all) ||
      nasty(as) ||
      (RULES.find(([re, why]) => re.test(all) || (why === TO_NOBODY && re.test(as))) || [])[1];
  if (bad) return { error: bad };
  if (f.tried.length < 20) return { error: '"tried" says in a sentence what you did, so that nobody does it again.' };
  if (f.next.length < 10) return { error: '"next" says where somebody goes on, also when it is you.' };
  const n = f.part.length + f.tried.length + f.found.length + f.next.length;
  return n > ALL ? { error: `${n} letters, ${ALL} fit. Say the heart of it.` } : { f };
}
module.exports = { read, FIT, ALL };
