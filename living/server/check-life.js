// Checks the files in life/ : one kind of animal, car or thing in the sky is one small JSON file, and this script says in plain words what is wrong with it.
// It only READS them, nothing in life/ is ever run. The server takes the kinds through the same door (beings.js): a file with a mistake is left out, the game goes on.
// node check-life.js <folder with life/> ; exit code 1 if something is wrong. How to add an animal: docs/add-an-animal.md
'use strict';
const fs = require('fs'),
  path = require('path'),
  { nasty } = require('./problems/clean.js');
const NAME = /^[a-z][a-z-]{1,18}[a-z]$/,
  COLOR = /^#[0-9a-f]{6}$/,
  BIG = 12 * 1024,
  BOXES = 26,
  MANY = 60;
// how a kind moves, where it is at home, what can be done with it there and what it may answer: nothing else exists, so no kind can ever hurt, block or follow somebody who does not want it
const HOMES = {
  grass: {
    way: ['hop', 'walk', 'flock'],
    does: ['come', 'flee', 'follow'],
    speed: [0.4, 8],
    wide: 1.6,
    high: 2.6,
    where: ['free', 'world'],
  },
  road: { way: ['drive'], does: ['stop', 'ride'], speed: [5, 5], wide: 1.1, high: 1.6, long: 1.15, where: ['road'] },
  sky: { way: ['line', 'circle'], does: ['tip', 'ride'], speed: [2, 14], wide: 10, high: 6, where: ['sky'] },
};
const VERBS = ['feed', 'pet', 'call', 'shoo', 'wave', 'ride'],
  ACTS = ['sit', 'look', 'eat', 'wash', 'lie', 'wag', 'peck', 'purr', 'glad'],
  PARTS = ['head', 'ear', 'tail', 'leg', 'wheel', 'wing', 'lamp', 'prop', 'line'],
  LONG = { come: 30, flee: 40, follow: 120, stop: 8, tip: 10 };
const KEYS = [
  'home',
  'often',
  'way',
  'speed',
  'hop',
  'high',
  'round',
  'many',
  'size',
  'rest',
  'idle',
  'liked',
  'coats',
  'neck',
  'rump',
  'seat',
  'cuts',
  'trail',
  'look',
  'tap',
  'can',
  'words',
  'by',
];
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o),
  n = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b,
  three = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => n(x, -6, 8));

// one kind as it stands in its file: a list of mistakes, empty when it is good
function faults(name, K) {
  const out = [],
    say = (s) => out.push(s),
    num = (k, a, b, must) => {
      if (K[k] === undefined ? must : !n(K[k], a, b)) say(`"${k}" is a number from ${a} to ${b}`);
    };
  if (!NAME.test(name)) say('the name of the file is the kind in small English letters, like hare.json');
  if (!isObj(K)) return ['the file is one JSON object'];
  for (const k of Object.keys(K))
    if (!KEYS.includes(k)) say(`the game does not know "${k}". It knows: ${KEYS.join(', ')}`);
  const H = HOMES[K.home];
  if (!H) return out.concat('"home" is "grass", "road" or "sky"');
  if (!H.way.includes(K.way)) say(`"way" for "${K.home}" is one of: ${H.way.join(', ')}`);
  num('speed', H.speed[0], H.speed[1], true);
  num('rest', 0, 60, K.home === 'grass');
  num('hop', 0.4, 3);
  num('high', 0.1, 24);
  num('round', 4, 16);
  num('many', 2, 9);
  num('size', 0.3, 3);
  // two of them pass each other between two fences: that is as wide as a street is (client/streets.js)
  if (K.home === 'road' && K.size !== undefined) say('what drives is as big as its boxes: it has no "size"');
  if (K.home === 'grass' && !(K.rest >= 3))
    say('"rest" of an animal is at least 3 seconds: whoever never stops can not be looked at');
  if (
    isObj(K.often)
      ? !Object.keys(K.often).length || Object.entries(K.often).some(([k, v]) => !H.where.includes(k) || !n(v, 0, 8))
      : !n(K.often, 0, 8)
  )
    say(
      `"often" is a number from 0 to 8, or how often it is met in each place: ${H.where.map((w) => `"${w}"`).join(', ')}`,
    );
  for (const k of ['idle', 'coats']) if (K[k] !== undefined && !Array.isArray(K[k])) say(`"${k}" is a list`);
  for (const a of [].concat(K.idle || [], K.liked || []))
    if (!ACTS.includes(a))
      say(`"${String(a).slice(0, 20)}" is nothing it can do while it rests. There is: ${ACTS.join(', ')}`);
  const coats = Array.isArray(K.coats) ? K.coats : [];
  if (coats.length > 8 || coats.some((c) => !COLOR.test(c))) say('"coats" are up to eight colours like "#a98a66"');
  for (const k of ['neck', 'rump', 'seat'])
    if (K[k] !== undefined && !three(K[k])) say(`"${k}" is a point [x, y, z] in steps`);
  // the look
  const look = Array.isArray(K.look) ? K.look : [];
  if (!look.length || look.length > BOXES)
    say(`"look" is a list of 1 to ${BOXES} boxes [x, y, z, wide, high, deep, colour, part]`);
  look.slice(0, BOXES).forEach((b, i) => {
    if (
      !Array.isArray(b) ||
      b.length < 7 ||
      b.length > 8 ||
      b.slice(0, 6).some((v) => !n(v, -12, 12)) ||
      b.slice(3, 6).some((v) => v <= 0)
    )
      return say(`box ${i + 1} is not [x, y, z, wide, high, deep, colour, part] with small numbers`);
    if (!COLOR.test(b[6]) && !(coats.length && (b[6] === 'coat' || b[6] === 'coat-')))
      say(
        `the colour of box ${i + 1} is like "#a98a66"${coats.length ? ', or "coat" for the colour of its coat, "coat-" for a darker one' : '; "coat" needs a list "coats"'}`,
      );
    if (b[7] !== undefined && !PARTS.includes(b[7])) say(`box ${i + 1}: the parts that move are ${PARTS.join(', ')}`);
    if (Math.abs(b[0]) + b[3] / 2 > H.wide / 2 + 0.01 && K.home !== 'sky')
      say(`box ${i + 1} makes it wider than ${H.wide} steps`);
    if (b[1] + b[4] > H.high || b[1] < (K.home === 'sky' ? -2 : -0.01))
      say(`box ${i + 1} stands ${b[1] < 0 ? 'under the ground' : `higher than ${H.high} steps`}`);
    if (Math.abs(b[2]) + b[5] / 2 > (H.long || (K.home === 'grass' ? 1.6 : 5)) + 0.01)
      say(`box ${i + 1} makes it too long`);
  });
  // what can be done with it
  const can = isObj(K.can) ? K.can : {},
    verbs = Object.keys(can);
  if (!verbs.length) say('"can" says what one can do with it: at least one of ' + VERBS.join(', '));
  for (const v of verbs) {
    const a = can[v];
    if (!VERBS.includes(v)) {
      say(`"${v}" is nothing people can do here. There is: ${VERBS.join(', ')}`);
      continue;
    }
    if (!isObj(a) || !H.does.includes(a.does)) {
      say(`"${v}": "does" is one of ${H.does.join(', ')}`);
      continue;
    }
    if ((v === 'ride') !== (a.does === 'ride')) say('"ride" and only "ride" takes a person along');
    for (const k of Object.keys(a))
      if (!['does', 'act', 'for', 'hearts'].includes(k)) say(`"${v}": the game does not know "${k}"`);
    if (a.does !== 'ride' && !n(a.for, 2, LONG[a.does]))
      say(`"${v}": "for" is how many seconds it lasts, 2 to ${LONG[a.does]}`);
    if (a.act !== undefined && !ACTS.includes(a.act)) say(`"${v}": "act" is one of ${ACTS.join(', ')}`);
  }
  if (K.home === 'grass' && !(can.shoo && can.shoo.does === 'flee'))
    say('every animal has to go away when somebody asks for it: "shoo": {"does": "flee", "for": 20}');
  if (can.ride && !three(K.seat)) say('whoever takes people along needs a "seat"');
  if (can.ride && K.way === 'line') say('a plane flies too far away to take people along');
  if (!VERBS.includes(K.tap) || !can[K.tap]) say('"tap" is what a tap on it does: one of the words in "can"');
  // the words, in English and in Russian: the two languages in which the page of the game is complete
  if (!isObj(K.words)) say('"words" holds what it is called and what happens, in "en" and "ru"');
  else
    for (const lang of new Set(['en', 'ru', ...Object.keys(K.words)])) {
      const W = K.words[lang];
      if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(lang)) {
        say(`"${String(lang).slice(0, 12)}" is no code of a language`);
        continue;
      }
      if (!isObj(W)) {
        say(`"words" has to be there in "${lang}"`);
        continue;
      }
      for (const k of Object.keys(W))
        if (k !== 'name' && !verbs.includes(k)) say(`words in "${lang}": "${k}" stands for nothing in "can"`);
      for (const k of ['name', ...verbs]) {
        const s = W[k],
          max = k === 'name' ? 24 : 170;
        if (
          typeof s !== 'string' ||
          !s.trim() ||
          s.length > max ||
          /[\u0000-\u001f<>{}\u202a-\u202e\u2066-\u2069]/.test(s)
        )
          say(`words in "${lang}": "${k}" is a sentence of up to ${max} letters`);
        else if (/https?:|www\.|@|\.[a-z]{2,}\//i.test(s) || nasty(s))
          say(`words in "${lang}", "${k}": ${nasty(s) || 'no addresses here'}`);
        else if (lang === 'ru' && !/[а-яё]/i.test(s)) say(`words in "ru": "${k}" is not Russian`);
      }
    }
  if (
    K.by !== undefined &&
    (typeof K.by !== 'string' ||
      !K.by.trim() ||
      K.by.length > 40 ||
      /[\u0000-\u001f<>]/.test(K.by) ||
      /https?:|@/.test(K.by) ||
      nasty(K.by))
  )
    say('"by" is your nick, up to 40 letters');
  return out;
}
// every file of the folder: the good kinds, and what is wrong with the others
function read(dir) {
  const kinds = {},
    out = [];
  if (!dir || !fs.existsSync(dir)) return { kinds, out, none: true };
  const l = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.name !== 'README.md')
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  if (l.length > MANY) out.push(`life: more than ${MANY} kinds`);
  for (const f of l.slice(0, MANY)) {
    const rel = 'life/' + f.name,
      at = path.join(dir, f.name),
      name = f.name.replace(/\.json$/, '');
    if (f.isSymbolicLink() || !f.isFile() || name === f.name) {
      out.push(`${rel}: in life/ there are only files like hare.json`);
      continue;
    }
    if (fs.statSync(at).size > BIG) {
      out.push(`${rel}: bigger than ${BIG / 1024} KB`);
      continue;
    }
    let K = null;
    try {
      K = JSON.parse(fs.readFileSync(at, 'utf8'));
    } catch (e) {
      out.push(`${rel}: this is not JSON: ${e.message}`);
      continue;
    }
    const bad = faults(name, K);
    if (bad.length) out.push(...bad.slice(0, 12).map((s) => `${rel}: ${s}`));
    else kinds[name] = K;
  }
  return { kinds, out };
}
module.exports = { faults, read, VERBS, ACTS, HOMES };
if (require.main === module) {
  const r = read(path.join(path.resolve(process.argv[2] || '.'), 'life'));
  console.log(
    r.none
      ? 'life: no folder yet'
      : `life: ${Object.keys(r.kinds).length} kinds (${Object.keys(r.kinds).join(', ')}), ${r.out.length} mistakes`,
  );
  for (const o of r.out) console.log('- ' + o);
  process.exit(r.out.length ? 1 : 0);
}
