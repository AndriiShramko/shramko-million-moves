// Checks the files in problems/ (problems of people and what others found out about them) and in answers/ (what was found out about the tasks of jobs.json).
// It only READS them: no file is ever run here.
// On a pull request CI copies this script from the base branch, so a pull request can not change the check that judges it.
// node check-problems.js <folder with problems/> ; exit code 1 if something is wrong. It stands alone; folder.js, which writes these
// files for the players, takes the names and the first lines from here, so that both always mean the same.
'use strict';
const fs = require('fs'),
  path = require('path');
const DIR = /^r(\d{1,9})-[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/,
  FILE = /^(p\d{1,9})-(\d{1,6})\.(md|txt|csv|js|py)$/,
  BIG = 200 * 1024,
  CARD = 20 * 1024,
  MANY = 300;
const FOUND = /^r\d{1,9}\.json$/;
// the sign in front of the first line, and the licence: words and numbers are CC0, a program is AGPL-3.0-or-later, like the code of the game
const KINDS = { md: ['', 'CC0'], txt: ['', 'CC0'], csv: ['# ', 'CC0'], js: ['// ', 'AGPL'], py: ['# ', 'AGPL'] };
const GIVE = { CC0: 'I give it to everybody under CC0.', AGPL: 'I give it under the AGPL-3.0-or-later licence.' };
const who = (p) => `by ${p.name} (player ${p.id}, code ${p.mark})`;
const headOf = (id, n, ext, p) =>
    `${KINDS[ext][0]}Result ${n} to the problem ${id} of Shramko Million Moves, ${who(p)}. ${GIVE[KINDS[ext][1]]}`,
  cardOf = (id, p) => `The problem ${id} of Shramko Million Moves, brought ${who(p)}. ${GIVE.CC0}`;
const WHO = 'by .{1,60} \\(player (p\\d{1,9}), code [0-9a-f]{10}\\)\\. ',
  esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const headRe = (ext) =>
    new RegExp(
      `^${esc(KINDS[ext][0])}Result (\\d{1,6}) to the problem (r\\d{1,9}) of Shramko Million Moves, ${WHO}${esc(GIVE[KINDS[ext][1]])}$`,
    ),
  cardRe = new RegExp(`^The problem (r\\d{1,9}) of Shramko Million Moves, brought ${WHO}${esc(GIVE.CC0)}$`);

// answers/ID/c17-table.csv: an answer to a task of the list. The game writes the first line of what comes in through it, and whoever sends a pull request of their own writes it without player and number
const TASK = /^[a-z0-9][a-z0-9-]{1,39}$/,
  ANSWER = /^[a-z0-9][a-z0-9-]{0,60}\.(md|txt|csv|js|py)$/;
const answerOf = (n, id, ext, p) =>
  `${KINDS[ext][0]}Answer${n ? ' ' + n : ''} to the task ${id} of Shramko Million Moves, by ${p.name}${p.id ? ` (player ${p.id}, code ${p.mark})` : ''}. ${GIVE[KINDS[ext][1]]}`;
const answerRe = (id, ext) =>
  new RegExp(
    `^${esc(KINDS[ext][0])}Answer(?: c\\d{1,9})? to the task ${esc(id)} of Shramko Million Moves, by \\S.{0,99}\\. ${esc(GIVE[KINDS[ext][1]])}$`,
  );

function check(root) {
  const dir = path.join(root, 'problems'),
    out = [],
    say = (rel, s) => out.push(`${rel}: ${s}`);
  let cards = 0,
    results = 0,
    answers = 0;
  const read = (f, rel, max) => {
    const st = fs.lstatSync(f);
    if (st.isSymbolicLink() || !st.isFile()) {
      say(rel, 'a link, not a file');
      return null;
    }
    if (st.size > max) {
      say(rel, `bigger than ${Math.round(max / 1024)} KB`);
      return null;
    }
    const b = fs.readFileSync(f),
      s = b.toString('utf8');
    if (!Buffer.from(s, 'utf8').equals(b)) {
      say(rel, 'not plain UTF-8 text');
      return null;
    }
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s))
      say(rel, 'control or direction characters');
    return s.replace(/\r\n/g, '\n').split('\n');
  };
  const box = path.join(root, 'answers');
  if (fs.existsSync(box))
    for (const d of fs.readdirSync(box, { withFileTypes: true })) {
      const rel = 'answers/' + d.name,
        at = path.join(box, d.name);
      if (d.name === 'README.md') {
        read(at, rel, BIG);
        continue;
      }
      if (d.isSymbolicLink() || !d.isDirectory() || !TASK.test(d.name)) {
        say(
          rel,
          'in answers/ there are only folders with the name of a task, as it stands in living/server/jobs.json: old-cipher',
        );
        continue;
      }
      const l = fs.readdirSync(at, { withFileTypes: true });
      if (l.length > MANY) say(rel, `more than ${MANY} files`);
      for (const f of l.slice(0, MANY + 1)) {
        const r = `${rel}/${f.name}`,
          m = ANSWER.exec(f.name);
        if (!m) {
          say(r, 'a short name in small English letters, and md, txt, csv, js or py at the end');
          continue;
        }
        const t = read(path.join(at, f.name), r, BIG);
        if (!t) continue;
        answers++;
        if (!answerRe(d.name, m[1]).test(t[0]))
          say(r, 'the first line has to say: ' + answerOf('', d.name, m[1], { name: 'NAME' }));
        else if (!t.slice(1).join('').trim()) say(r, 'nothing stands under the first line');
      }
    }
  // problems/found/r12.json: what players found somewhere. What stands in them is read by check-found.js
  const finds = (at) => {
    for (const d of fs.readdirSync(at, { withFileTypes: true })) {
      const rel = 'problems/found/' + d.name;
      if (FOUND.test(d.name)) read(path.join(at, d.name), rel, CARD);
      else say(rel, 'in problems/found/ there are only files that the game wrote: r12.json');
    }
  };
  if (!fs.existsSync(dir)) return { cards, results, answers, out, none: !answers };
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = 'problems/' + d.name,
      at = path.join(dir, d.name);
    if (d.name === 'README.md') {
      read(at, rel, BIG);
      continue;
    }
    if (d.name === 'found' && d.isDirectory()) {
      finds(at);
      continue;
    }
    const m = DIR.exec(d.name);
    if (d.isSymbolicLink() || !d.isDirectory() || !m) {
      say(
        rel,
        'in problems/ there are only folders like r12-which-day-are-the-bins (the number of the problem and a short name in small English letters)',
      );
      continue;
    }
    const l = fs.readdirSync(at, { withFileTypes: true });
    if (l.length > MANY) say(rel, `more than ${MANY} files`);
    for (const f of l.slice(0, MANY + 1)) {
      const r = `${rel}/${f.name}`,
        file = path.join(at, f.name);
      if (f.name === 'README.md') {
        const t = read(file, r, CARD);
        if (!t) continue;
        cards++;
        const h = cardRe.exec(t[2] || '');
        if (!/^# \S/.test(t[0]) || !h || h[1] !== 'r' + m[1])
          say(
            r,
            `the first line is "# " and the title, the third line says: The problem r${m[1]} of Shramko Million Moves, brought by NAME (player p7, code 0123456789). ${GIVE.CC0}`,
          );
        continue;
      }
      const n = FILE.exec(f.name);
      if (!n) {
        say(
          r,
          'files here are README.md or p7-15.md: the number of the player, the number of the result, and md, txt, csv, js or py',
        );
        continue;
      }
      const t = read(file, r, BIG);
      if (!t) continue;
      results++;
      const h = headRe(n[3]).exec(t[0]);
      if (!h || h[1] !== n[2] || h[2] !== 'r' + m[1] || h[3] !== n[1])
        say(
          r,
          'the first line has to say: ' +
            headOf('r' + m[1], n[2], n[3], { name: 'NAME', id: n[1], mark: '0123456789' }),
        );
      else if (!t.slice(1).join('').trim()) say(r, 'nothing stands under the first line');
    }
  }
  return { cards, results, answers, out };
}
module.exports = { check, DIR, FILE, KINDS, ANSWER, headOf, cardOf, answerOf };
// node check-problems.js cards.json : cards before somebody brings them, with their words in other languages, through the same door as in the game (problems.js has to lie beside it)
if (require.main === module && /\.json$/.test(process.argv[2] || '')) {
  const { readCard } = require('./problems/card.js'),
    l = [].concat(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
  let bad = 0;
  for (const c of l) {
    const r = readCard(c);
    if (r.error) bad++;
    console.log(
      `- ${c && c.title}: ${r.error || 'fits' + (r.card.words ? ', also in ' + Object.keys(r.card.words).join(', ') : '')}`,
    );
  }
  process.exit(bad ? 1 : 0);
}
if (require.main === module) {
  const r = check(path.resolve(process.argv[2] || '.'));
  console.log(
    r.none
      ? 'problems: no folder yet'
      : `problems: ${r.cards} cards, ${r.results} results, ${r.answers ? r.answers + ' answers to tasks, ' : ''}${r.out.length} mistakes`,
  );
  for (const o of r.out) console.log('- ' + o);
  process.exit(r.out.length ? 1 : 0);
}
