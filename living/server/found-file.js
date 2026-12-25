// One problem that a player found, as one file of the open repository: problems/found/r12.json. The game writes it, the finder sends it in a
// pull request from their own account, the check on GitHub (check-found.js), the keeper (keep-found.js) and the world (found-way.js) read it again.
// All of them use this one place, so what is a good file for the one is a good file for the others.
'use strict';
const crypto = require('crypto');
const { readCard } = require('./problems/card.js'),
  { nasty } = require('./problems/clean.js');
const { unseen } = require('./laws.js');
const { odd } = require('./shape.js');

const FOLDER = 'problems/found';
const NAME = /^(r\d{1,9})\.json$/;
const PATH = /^problems\/found\/(r\d{1,9})\.json$/;
const BIG = 20 * 1024;
const LICENCE = 'CC0';

// ---------- the card inside ----------
// The words that two people have looked at, always in the same order. Translations stay in the game: whoever looked has not read them
function bare(card) {
  const found = card.found;
  return {
    title: card.title,
    wrong: card.wrong,
    who: card.who,
    known: card.known || '',
    solved: card.solved,
    by: card.by,
    found: { link: found.url, since: found.since, to: found.to },
    links: (card.links || []).map((l) => l.url).filter((u) => u !== found.url),
    steps: (card.steps || []).map((s) => ({ what: s.what, by: s.by, min: s.min, out: s.out || '' })),
  };
}
// the name of a player as it stands in a file
const called = (name) =>
  String(name || '')
    .replace(/[()\r\n]/g, '')
    .trim()
    .slice(0, 40)
    .trim() || 'a player';
// one short number for a card and who found it: another word in it or another name under it, another number
const sum = (card, finder) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify([bare(card), finder.id, finder.name]))
    .digest('hex')
    .slice(0, 32);

// ---------- the file ----------
// finder: { id: 'p7', name, mark }; the mark is made for this one find. Only its finder gets it, with the file: so nobody else can write the
// file before them. It opens nothing, and once the pull request is there everybody may read it: the same file again names the same finder
function write(id, card, finder) {
  const file = {
    id,
    ...bare(card),
    finder: { name: finder.name, player: finder.id, code: finder.mark },
    licence: LICENCE,
  };
  return JSON.stringify(file, null, 2) + '\n';
}

const wrong = (error) => ({ error });
const ANEW = 'Take the file anew from the game, as it is: GET problem/ID/give.';

// name: r12.json, raw: what stands in the file. Gives { id, card, finder, sum } or { error }.
// It has to be the very text that the game writes, so nothing can hide in it: no second field, no other order, no sign that nobody sees
function read(name, raw) {
  const m = NAME.exec(name);
  if (!m) return wrong('The name of the file is the number of the problem: r12.json.');
  const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw), 'utf8');
  if (bytes.length > BIG) return wrong(`The file is bigger than ${BIG / 1024} KB.`);
  const text = bytes.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(bytes)) return wrong('The file is no plain UTF-8 text.');

  let o;
  try {
    o = JSON.parse(text);
  } catch (e) {
    return wrong(`The file can not be read as JSON. ${ANEW}`);
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return wrong(`The file holds no card. ${ANEW}`);
  if (odd(o)) return wrong(`${odd(o)} ${ANEW}`);
  if (o.id !== m[1]) return wrong(`The file is called ${name}, and inside stands another number.`);

  const who = o.finder || {};
  const finder = { id: who.player, name: who.name, mark: who.code };
  if (!/^p\d{1,9}$/.test(finder.id) || !/^[0-9a-f]{10}$/.test(finder.mark))
    return wrong(`Who found it is missing. ${ANEW}`);
  if (typeof finder.name !== 'string' || !finder.name.trim() || finder.name.length > 40)
    return wrong('The name of the finder has 1 to 40 signs.');
  if (unseen(finder.name) || nasty(finder.name, true)) return wrong('The name of the finder can not stand here.');

  const r = readCard(Object.assign({}, o, { words: undefined, own: undefined, lang: undefined }));
  if (r.error) return r;
  if (!r.card.found) return wrong(`Where it was found is missing. ${ANEW}`);
  const same = write(o.id, r.card, finder);
  if (text.replace(/\r\n/g, '\n').replace(/\n?$/, '\n') !== same)
    return wrong(`The file is not as the game wrote it. ${ANEW}`);
  return { id: o.id, card: r.card, finder, sum: sum(r.card, finder) };
}

// what the gate compares, to know the same problem again (gate.js, twin)
const ground = (f) => ({ ref: 'problem/' + f.id, title: f.card.title, what: f.card.wrong, from: [f.card.found.url] });

// was this problem found somewhere by the player who brought it? r: a row of problems.js
const isFind = (r) => (r.ev || []).some((e) => e.card && e.card.found);

module.exports = { isFind, FOLDER, NAME, PATH, BIG, LICENCE, bare, called, sum, write, read, ground };
