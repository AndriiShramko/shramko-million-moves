// For the keepers of the game: a work is in, and the one who did it gets what is theirs (works.js). It writes the end into known.json or jobs.json;
// with the next version of the game the server reads it there, puts up the sign, tells the player and counts it for Fame.
//   node living/server/accept.js known/two-equal-news --player p12 --code ab12cd34ef [--pr 57] [--size 0|1|2|3] [--by "Ola"] [--inbox FOLDER] [--at http://localhost:8080]
// The player and the code stand in the mark of the change (smm:known/two-equal-news player p12 code ab12cd34ef). The game is asked whether they
// belong together: without its yes nothing is written, or anybody could write the number of somebody else, or of a second player of their own.
// No name of a GitHub account goes in here: who did what under which name is told only by the person.
'use strict';
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process'),
  { endFaults } = require('./jobs.js'),
  HERE = __dirname,
  HOME = 'https://moves.flyreelstudio.eu';
const MARK = /\bsmm:((?:known|job)\/[a-z0-9][a-z0-9-]{0,39}) player (p\d{1,9}) code ([0-9a-f]{10})\b/g,
  MANY = 3;
// the marks in the text of a pull request: three at most, more is somebody who claims everything
const marks = (s) => {
  const l = [...String(s || '').matchAll(MARK)].map((m) => ({ ref: m[1], player: m[2], code: m[3] })),
    one = [...new Map(l.map((m) => [m.ref, m])).values()];
  return one.length > MANY || one.length !== new Set(l.map((m) => `${m.ref} ${m.player}`)).size ? [] : one;
};
// the entry with its end, as text of the file: only these lines change, everything else stays letter for letter
function close(file, id, end) {
  const s = fs.readFileSync(file, 'utf8'),
    all = JSON.parse(s),
    e = all.entries.find((x) => x.id === id);
  if (!e) return { error: `there is no ${id} in ${path.basename(file)}` };
  if (e.state !== 'open')
    return {
      error: `${id} is ${e.state} already${e.when ? ', since ' + e.when : ''}${e.player ? ', by ' + e.player : ''}`,
    };
  const bad = endFaults(Object.assign({}, e, end));
  if (bad.length) return { error: bad.join('; ') };
  const i = s.indexOf(`"id": ${JSON.stringify(id)}`),
    j = i < 0 ? -1 : s.indexOf('"state": "open"', i),
    next = s.indexOf('"id": ', i + 5);
  if (j < 0 || (next > 0 && j > next)) return { error: `the line "state": "open" of ${id} was not found` };
  const gap = /\n?([ \t]*)$/.exec(s.slice(0, j)),
    sep = gap && /\n[ \t]*$/.test(s.slice(0, j)) ? ',\n' + gap[1] : ', ',
    out =
      s.slice(0, j) +
      Object.entries(end)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
        .join(sep) +
      s.slice(j + '"state": "open"'.length);
  JSON.parse(out);
  return { text: out, entry: e };
}
// the name in the game under which they handed it in (take.js): it stands on the card and on the wall of the workshop
const nameOf = (dir, ref, player) => {
  const l = dir
    ? [...require('./take.js').read(dir).values()].filter((c) => c.ref === ref && c.p === player && c.name)
    : [];
  return l.length ? String(l.sort((a, b) => a.at - b.at).pop().name) : '';
};
module.exports = { marks, close, nameOf };

if (require.main === module)
  (async () => {
    const a = process.argv.slice(2),
      o = {};
    let ref = '';
    for (let i = 0; i < a.length; i++)
      if (/^--[a-z]+$/.test(a[i])) o[a[i].slice(2)] = a[++i];
      else ref = a[i];
    const stop = (s) => {
      console.log('NOT DONE. ' + s);
      process.exit(1);
    };
    const m = /^(known|job)\/([a-z0-9][a-z0-9-]{0,39})$/.exec(ref);
    if (!m || !/^p\d{1,9}$/.test(o.player || '') || !/^[0-9a-f]{10}$/.test(o.code || ''))
      stop('node living/server/accept.js known/ID --player p12 --code ab12cd34ef [--pr 57] [--size 0]');
    const at = String(o.at || HOME).replace(/\/$/, '');
    let yes = null;
    try {
      const r = await fetch(`${at}/api/world/jobs/mark?player=${o.player}&code=${o.code}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (r.ok) yes = await r.json();
    } catch (e) {
      /* said below */
    }
    if (!yes) stop(`The game at ${at} does not answer. Without its yes nobody is written down.`);
    if (yes.ok !== true)
      stop(
        `The game says that this code does not belong to ${o.player}. Ask in the pull request for the line that their AI has shown them, GET job/${ref}.`,
      );
    const by = o.by || nameOf(o.inbox, ref, o.player),
      file = path.join(HERE, m[1] === 'known' ? 'known.json' : 'jobs.json'),
      size = Number(o.size || 0),
      today = new Date().toISOString().slice(0, 10),
      r = close(file, m[2], {
        state: 'repaired',
        when: today,
        by,
        player: o.player,
        pr: o.pr ? Number(o.pr) : undefined,
        size,
      });
    if (r.error) stop(r.error);
    fs.writeFileSync(file, r.text);
    console.log(
      `${ref} is done, by ${o.player}, in ${path.relative(process.cwd(), file)}. It counts with the next version of the game.${by ? '' : ' No name was given (--by "Ola", or --inbox FOLDER): nobody stands on the wall of the workshop for it.'}`,
    );
    for (const w of r.entry.where || [])
      try {
        console.log(
          `${w.file} was last changed by:\n${execFileSync('git', ['-C', path.join(HERE, '..', '..'), 'log', '-4', '--format=  %h %ad %s', '--date=short', '--', w.file], { encoding: 'utf8' }).trimEnd()}`,
        );
      } catch (e) {
        /* no git here */
      }
    console.log('Did one of these make the trouble that is repaired now? Then it is no new work: --size 0.');
    if (o.inbox) {
      const l = [...require('./take.js').read(o.inbox).values()].filter((c) => c.ref === ref && c.p !== o.player);
      if (l.length)
        console.log(
          `Others handed in something for it too: ${l.map((c) => `${c.n} by ${c.p}`).join(', ')}. Is theirs the same as this one? Who was first?`,
        );
    }
    if (size)
      console.log(
        `Size ${size}: for the prize of the land this goes into prizes.json in the data folder of the server, when that part of the game is live:\n{ "${o.player}/${ref}": { "do": "pay", "class": ${size}, "why": "one sentence: why it was worth that much", "at": "${today}" } }`,
      );
  })();
