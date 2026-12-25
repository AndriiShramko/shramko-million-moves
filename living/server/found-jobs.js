// A problem that a player found and a keeper took into the open repository (problems/found/r12.json, found-file.js), as an entry of the one
// list of tasks (jobs.js). The robot on GitHub reads it from here too, so it gets its issue like every other task.
'use strict';
const fs = require('fs');
const path = require('path');
const F = require('./found-file.js');

const JUDGE = { count: 'count', repeat: 'second', official: 'official' };
const FIRST = 'Read the card and ask one question that nobody has asked yet.';

function entry(f) {
  const c = f.card,
    step = c.steps[0];
  return {
    ref: 'problem/' + f.id,
    kind: 'world',
    title: c.title,
    what: c.wrong,
    who: c.who,
    first: step ? step.what : FIRST,
    done: c.solved,
    judge: JUDGE[c.by],
    source: [c.found.url],
    since: c.found.since,
    to: c.found.to,
    folder: `${F.FOLDER}/${f.id}.json`,
    finder: f.finder.name,
    hard: 'middle',
    minutes: step ? step.min : 15,
    likes: ['science', 'hunt'],
    state: 'open',
  };
}

// dir: the folder problems/. What is no find is said and left out
function found(dir) {
  let names = [];
  try {
    names = fs.readdirSync(path.join(dir, 'found')).filter((n) => F.NAME.test(n));
  } catch (e) {
    /* nobody has found anything yet */
  }
  names.sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  const out = [];
  for (const name of names) {
    const f = F.read(name, fs.readFileSync(path.join(dir, 'found', name)));
    if (f.error) console.log('problems/found', name, f.error);
    else out.push(entry(f));
  }
  return out;
}
module.exports = { found };
