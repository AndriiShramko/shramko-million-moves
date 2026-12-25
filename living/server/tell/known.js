// What the keepers know to be broken: known.json, read and checked line by line. It is also the list that jobs.js and the robot of GitHub work from.
'use strict';
const fs = require('fs');

// ---------- known.json: what the keepers know of, kept in the repository by hand ----------
const STATES = ['open', 'repaired', 'stays'],
  HARD = ['easy', 'middle', 'hard'],
  FIELDS = [
    'id',
    'title',
    'see',
    'where',
    'file',
    'game',
    'hard',
    'likes',
    'state',
    'when',
    'by',
    'player',
    'pr',
    'why',
    'notes',
    'issue',
    'size',
    'said',
  ];
const BADTEXT = /https?:|www\.|@|\/w\/|\b\d{1,3}(?:\.\d{1,3}){3}\b|[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/;
// what is wrong with one entry, in words; an empty list: nothing
function faultsOf(e) {
  const bad = [],
    str = (k, n, must) => {
      const v = e[k];
      if (v === undefined && !must) return;
      if (typeof v !== 'string' || !v.trim() || v.length > n) bad.push(`${k}: a text of at most ${n} signs`);
      else if (BADTEXT.test(v)) bad.push(`${k}: no addresses in it`);
    };
  if (!e || typeof e !== 'object') return ['not an entry'];
  for (const k of Object.keys(e)) if (!FIELDS.includes(k)) bad.push(`${k}: there is no such field`);
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(e.id || '')) bad.push('id: small letters, digits and - only');
  str('title', 100, 1);
  str('see', 500, 1);
  str('file', 80);
  str('game', 40);
  str('by', 40);
  str('why', 400, e.state === 'stays');
  if (!HARD.includes(e.hard)) bad.push('hard: ' + HARD.join(', '));
  if (!STATES.includes(e.state)) bad.push('state: ' + STATES.join(', '));
  if (
    !Array.isArray(e.where) ||
    !e.where.length ||
    e.where.length > 6 ||
    e.where.some(
      (w) =>
        !w ||
        typeof w !== 'object' ||
        Object.keys(w).some((k) => k !== 'file' && k !== 'what') ||
        !/^[\w./-]{3,80}$/.test(w.file || '') ||
        /\.\./.test(w.file) ||
        typeof w.what !== 'string' ||
        w.what.length > 200 ||
        BADTEXT.test(w.what),
    )
  )
    bad.push('where: one to six of { file, what }');
  if (e.state === 'repaired' && !/^\d{4}-\d\d-\d\d$/.test(e.when || ''))
    bad.push('when: the day of the repair, 2026-12-31');
  if (e.player !== undefined && !/^p\d{1,9}$/.test(e.player)) bad.push('player: the number of a player, p12');
  if (e.pr !== undefined && !(Number.isInteger(e.pr) && e.pr > 0)) bad.push('pr: the number of the pull request');
  if (e.likes !== undefined && (!Array.isArray(e.likes) || e.likes.some((k) => !/^[a-z]{3,12}$/.test(k))))
    bad.push('likes: words like build, code, talk');
  if (
    !Array.isArray(e.notes) ||
    e.notes.length > 3000 ||
    e.notes.some((n) => !/^p\d{1,9}\/\d{1,6}$/.test(n)) ||
    new Set(e.notes).size !== e.notes.length
  )
    bad.push('notes: numbers of notes like p12/3, each once, and nothing else');
  const J = require('../jobs.js');

  /* the one list reads this one too: how it ended and the words in other languages are the same there */ bad.push(
    ...J.endFaults(
      Object.assign({}, e, {
        player: undefined,
        pr: undefined,
        when: e.state === 'repaired' ? '2026-01-01' : undefined,
      }),
    ),
  );
  if (e.said !== undefined) bad.push(...J.saidFaults(e.said));
  return bad;
}
function readKnown(file) {
  let l = [];
  try {
    l = JSON.parse(fs.readFileSync(file, 'utf8')).entries || [];
  } catch (e) {
    console.log('known.json', e.message);
  }
  const ok = [],
    ids = new Set();
  for (const e of l) {
    const bad = faultsOf(e);
    if (e && ids.has(e.id)) bad.push('id: twice');
    if (bad.length) {
      console.log('known.json', e && e.id, bad.join('; '));
      continue;
    }
    ids.add(e.id);
    ok.push(e);
  }
  return ok;
}

module.exports = { HARD, faultsOf, readKnown };
