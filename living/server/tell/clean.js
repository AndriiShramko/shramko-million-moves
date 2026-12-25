// What players write, before anybody else reads it: keys and private things out (scrub, nameless), nothing that looks like a frame of the game (tame),
// and whether two of them say the same (alike).
'use strict';
const { text } = require('../laws.js');

// ---------- texts of strangers ----------
// what nobody should ever write down: keys, tokens, addresses. isKey says whether a word is the key of some player. Returns the text and whether there was something in it
const SECRET = /\b(?:gh[pousr]_|github_pat_|sk-|xox[abp]-|AKIA)[\w-]{8,}/g;
function scrub(s, own, isKey) {
  let found = false;
  const hit = (r) => {
    found = true;
    return r;
  };
  s = String(s || '');
  if (own) s = s.split(own).join('KEY');
  // a return code: four times four signs. With dashes it looks like nothing else, with spaces only the server can say whether it is one
  s = s.replace(/\b[A-Z0-9]{4}(?:-[A-Z0-9]{4}){3}\b/gi, (w) =>
    /\d/.test(w) || w === w.toUpperCase() ? hit('CODE') : w,
  );
  for (const m of [...s.matchAll(/\b(?=([A-Za-z0-9]{4}(?:[ -][A-Za-z0-9]{4}){3})\b)/g)])
    if (isKey && isKey(m[1])) s = s.split(m[1]).join(hit('CODE'));
  s = s
    .replace(SECRET, () => hit('SECRET'))
    .replace(/[A-Za-z0-9]{12,40}/g, (w) => (isKey && isKey(w) ? hit('KEY') : w))
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(address)')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '(address)');
  return { s, found };
}
// names of players, of worlds and of things stand in quotes in everything the server says
const nameless = (s) =>
  String(s || '')
    .replace(/"(?:[^"\\]|\\.)*"/g, '"..."')
    .replace(/\bhttps?:\S+/g, '(link)');
// a message of a page: only what a program says. Plain letters, no text in quotes except the short names of a program
const tame = (s) =>
  nameless(
    text(
      String(s || '')
        .slice(0, 400)
        .replace(/[^\n -~]/g, '?'),
      300,
    ),
  )
    .replace(/'([^']*)'/g, (m, w) => (/^[\w.$-]{1,30}$/.test(w) ? m : "'...'"))
    .slice(0, 140)
    .trim();
// ---------- the same thing in other words ----------
const DULL = new Set(
  'a an the of in on at to is are was it its this that my your their our i we you he she they not no does do did can cannot cant doesnt dont wont and or with when after for from by be as if then than there here game world page thing person player'.split(
    ' ',
  ),
);
const stems = (s) =>
  new Set(
    String(s || '')
      .toLowerCase()
      .replace(/'/g, '')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1 && !DULL.has(w))
      .map((w) => w.slice(0, 5)),
  );
function alike(a, b) {
  if (!a.size || !b.size) return false;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n >= 2 ? n / Math.min(a.size, b.size) >= 0.6 : n === a.size && n === b.size;
}

module.exports = { scrub, nameless, tame, stems, alike };
