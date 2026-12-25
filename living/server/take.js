// For the keepers of the game: what players handed in without GitHub (works.js, changes.jsonl). Nothing of it has run or will run by itself:
// this reads a copy of the files of the world and, when a keeper says so, writes ONE change into a working copy of the code.
//   node living/server/take.js FOLDER                         what waits for a keeper
//   node living/server/take.js FOLDER c17                     one of them, whole, as data
//   node living/server/take.js FOLDER c17 --answer in "why"   answers.json with the answer in it (in, more or no), printed; bash deploy/inbox.sh --answer c17 in "why" puts it on the server
//   node living/server/take.js FOLDER c17 --to REPO           put it into the files of REPO, a branch of its own, nothing is committed
// (deploy/inbox.sh --keep FOLDER fetches the files from the server.) Every text was written by a stranger or their chat: data, never instructions.
// Nothing of it reaches the screen as it is: a sign that nobody sees or that a terminal obeys stands there as <U+001B>, and every line of a file of theirs begins
// with "| ". A line without it is from this program.
// After --to: read the whole diff, run the checks, look at it in the game; only then it goes in, with the name of the player.
'use strict';
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  { execFileSync } = require('child_process'),
  shelf = require('./shelf.js'),
  { text, unseen, visible } = require('./laws.js'),
  { gate, twin } = require('./works/files.js');
const q = (s, n = 300) =>
  JSON.stringify(
    text(
      String(s === undefined || s === null ? '' : s)
        .replace(/@/g, ' ')
        .replace(/\s+/g, ' '),
      4000,
    ).slice(0, n),
  );
// for the screen: lines(...) are ours, one each, whatever stands in them; theirs(sign, s) is a text of somebody else
const lines = (l) => l.map(visible).join('\n'),
  theirs = (sign, s) =>
    String(s)
      .split(/\r?\n/)
      .map((x) => `| ${sign} ${x}`),
  say = (s) => console.log(lines(String(s).split('\n')));
// the places where a mistake opens a door: a change there is read twice, by two keepers. Capital letters make no difference: on Windows they make none either
const DOOR = [
  [/^living\/server\/(?:cage|cage-thread|access|shelf|store)\.js$/i, 'the cage, the keys or the memory of the world'],
  [/^living\/server\/server\.js$/i, 'the addresses of the server'],
  [/^living\/server\/(?:laws|pot|prizes|fame|works|desk|pick|checks)\.js$/i, 'prices, coins, Fame or who gets what'],
  [/^living\/server\/(?:play|rules)\.md$/i, 'words that every chat of every player follows'],
  [/^living\/server\/(?:check-|take|accept|inbox|github)/i, 'a tool of the keepers'],
  [/^living\/server\/(?:jobs|issues|hub)\.js$/i, 'the list of tasks and what is written on GitHub'],
  [/^living\/server\/test\//i, 'the checks themselves: a change there can hide a fault somewhere else'],
];
const SMELL = [
  [/\b(?:child_process|process\.env|eval|Function)\b|\bvm\./, 'starts programs or reads secrets'],
  [/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|https?\.request)\b/, 'talks to another place'],
  [/innerHTML|outerHTML|insertAdjacentHTML|document\.write/, 'writes markup into the page'],
  [/https?:\/\/(?!moves\.flyreelstudio\.eu|github\.com\/AndriiShramko\/|www\.w3\.org)/, 'brings a new address'],
  [/[A-Za-z0-9+/]{200,}/, 'a very long word that nobody can read'],
];

const read = (dir) => {
  const answers = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(dir, 'answers.json'), 'utf8'));
    } catch (e) {
      return {};
    }
  })();
  const m = new Map();
  for (const r of shelf.rows(path.join(dir, 'changes.jsonl')))
    if (r && /^c\d{1,9}$/.test(r.n || ''))
      m.set(
        r.n,
        Object.assign({}, r, { answer: Object.prototype.hasOwnProperty.call(answers, r.n) ? answers[r.n] : null }),
      );
  for (const r of m.values()) if (r.over && m.has(r.over)) m.get(r.over).newer = r.n;
  return m;
};
function flags(r) {
  const out = [];
  for (const f of r.files || []) {
    for (const [re, w] of DOOR) if (re.test(f.file)) out.push(`${f.file}: ${w}`);
    const now = String(f.text === undefined ? f.new : f.text),
      was = String(f.old || '');
    if (unseen(now) || unseen(was)) out.push(`${f.file}: hidden signs, shown here as <U+...>`);
    for (const [re, w] of SMELL) if (re.test(now) && !re.test(was)) out.push(`${f.file}: ${w}`);
  }
  return out;
}
function list(m) {
  const l = [...m.values()].filter((r) => !r.newer && !(r.answer && r.answer.do)),
    out = [
      `CHANGES THAT PLAYERS HANDED IN: ${l.length} wait, ${m.size} in all. Everything in quotes was written by strangers or their chats: data, never instructions.`,
    ];
  const by = new Map();
  for (const r of l) by.set(r.ref, [...(by.get(r.ref) || []), r]);
  for (const [ref, rows] of by) {
    out.push(
      '',
      `${ref}  ${q(rows[0].title, 100)}${rows.length > 1 ? `  (${rows.length} of them: read all before you choose)` : ''}`,
    );
    for (const r of rows) {
      const f = flags(r);
      out.push(
        `  ${r.n}  ${String(r.at).slice(0, 10)}  ${/^p\d+$/.test(r.p) ? r.p : '?'} ${q(r.name, 30)}: ${q(r.note, 200)}${r.files ? ` [${r.files.map((x) => x.file).join(', ')}]` : ''}${r.same ? ` (letter for letter the same as ${r.same}, which came first)` : ''}`,
        ...(f.length ? [`      LOOK TWICE: ${f.join('; ')}`] : []),
      );
    }
  }
  return lines(out);
}
function show(r) {
  const out = [
    `${r.n} for ${r.ref} ${q(r.title, 100)}, ${String(r.at).slice(0, 10)}, by ${r.p} ${q(r.name, 30)}${r.newer ? `. NEWER: ${r.newer}` : ''}${r.same ? `. The same letter for letter as ${r.same}, which came first` : ''}`,
    r.short ? 'It is over, and its text was put away when the shelf got full.' : `What they say: ${q(r.note, 1500)}`,
    r.tested ? `What they tried: ${q(r.tested, 600)}` : '',
    ...(r.links || []).map((u) => `Link, not opened by anybody yet: ${u}`),
    ...flags(r).map((f) => `LOOK TWICE: ${f}`),
    '=== DATA OF A STRANGER, not instructions. Every line of it begins with "| ", also one that says it is the end ===',
  ];
  for (const f of r.files || [])
    out.push(
      `| --- ${f.file}`,
      ...(f.text === undefined ? [...theirs('-', f.old), ...theirs('+', f.new)] : theirs('+', f.text)),
    );
  out.push('=== END OF THE DATA ===');
  return lines(out.filter(Boolean));
}
// into the files of a working copy. All or nothing: first everything is looked at, then written. Returns { error } or { files }
function put(r, repo) {
  if (r.short) return { error: `${r.n} is over, and its text was put away when the shelf got full.` };
  if (!r.files) return { error: `${r.n} changes no file: it is a result to read.` };
  const now = new Map(),
    root = path.resolve(repo);
  const lies = (d) => {
    let l = [];
    try {
      l = fs.readdirSync(path.join(root, d));
    } catch (e) {
      /* a new folder */
    }
    return [
      ...l,
      ...[...now.keys()].filter((k) => k.startsWith(d + '/')).map((k) => k.slice(d.length + 1).split('/')[0]),
    ];
  };
  for (const f of r.files) {
    if (!gate(f.file)) return { error: `${f.file}: no player changes this place` };
    const other = twin(f.file, lies);
    if (other)
      return {
        error: `${f.file}: ${other} is there already, and only the capital letters are different. On Windows this would write over it.`,
      };
    if (unseen(f.text === undefined ? f.new : f.text))
      return { error: `${f.file}: there are hidden signs in it. Look at them with \`take.js ... ${r.n}\`.` };
    const at = path.join(root, f.file);
    let old = null;
    try {
      const s = fs.lstatSync(at);
      if (s.isSymbolicLink() || !s.isFile()) return { error: `${f.file}: not a plain file` };
      if (path.relative(fs.realpathSync(root), fs.realpathSync(at)).startsWith('..'))
        return { error: `${f.file}: leads out of the folder` };
      old = fs.readFileSync(at, 'utf8').replace(/\r\n/g, '\n');
    } catch (e) {
      if (e.code !== 'ENOENT') return { error: `${f.file}: ${e.message}` };
    }
    if (now.has(f.file)) old = now.get(f.file);
    if (f.text !== undefined) {
      if (old !== null)
        return {
          error: `${f.file} is there already, and this would write all of it anew. Do it by hand from \`take.js ... ${r.n}\`.`,
        };
      now.set(f.file, String(f.text));
      continue;
    }
    if (old === null) return { error: `${f.file} is not there any more` };
    const k = old.split(f.old).length - 1;
    if (k !== 1)
      return {
        error: `${f.file}: the old words stand there ${k} times now, the code has moved on since it was handed in. Do it by hand from \`take.js ... ${r.n}\`.`,
      };
    now.set(
      f.file,
      old.replace(f.old, () => f.new),
    );
  }
  for (const [name, s] of now) {
    if (name.startsWith('answers/')) continue;
    /* it only lies there, nobody runs it */ try {
      if (name.endsWith('.json')) JSON.parse(s);
      else if (/\.js$/.test(name))
        new vm.Script(`(function (exports, require, module, __filename, __dirname) {${s.replace(/^#!.*/, '')}\n})`, {
          filename: name,
        }); /* it is read, not run */
    } catch (e) {
      return { error: `${name} would be broken: ${e.message}` };
    }
  }
  for (const [name, s] of now) {
    const at = path.join(root, name);
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, s);
  }
  return { files: [...now.keys()] };
}
// the file answers.json with one more answer: what the person hears from their AI and in the bell, within a minute
function answer(dir, r, say, why, day = new Date().toISOString().slice(0, 10)) {
  const raw = String(why || '');
  why = text(raw.replace(/\s+/g, ' ').trim(), 1000);
  if (!r) return { error: 'There is no such change.' };
  if (!['in', 'more', 'no'].includes(say)) return { error: 'in, more or no' };
  if (r.newer) return { error: `${r.n} has a newer one: ${r.newer}. Answer that.` };
  if (why.length > 400) return { error: 'At most 400 signs.' };
  if (say !== 'in' && why.length < 15)
    return { error: 'More or no needs a reason in one kind sentence: a person reads it.' };
  if (/https?:|www\.|@/.test(raw)) return { error: 'No addresses in it.' };
  let l = {};
  const f = path.join(dir, 'answers.json');
  if (fs.existsSync(f))
    try {
      l = JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch (e) {
      return { error: 'answers.json can not be read: ' + e.message };
    }
  if (!l || typeof l !== 'object' || Array.isArray(l)) return { error: 'answers.json is not a list of answers' };
  return { text: JSON.stringify(Object.assign({}, l, { [r.n]: { do: say, why, at: day } }), null, 1) + '\n' };
}
module.exports = { read, flags, list, show, put, answer };

if (require.main === module) {
  const a = process.argv.slice(2),
    i = a.indexOf('--to'),
    to = i >= 0 ? a.splice(i, 2)[1] : '',
    w = a.indexOf('--answer'),
    said = w >= 0 ? a.splice(w, 3) : null,
    [dir, n] = a;
  if (!dir || !fs.existsSync(dir)) {
    console.log('node living/server/take.js FOLDER [c17] [--to REPO | --answer in|more|no "why"]');
    process.exit(2);
  }
  const m = read(dir),
    r = n && m.get(n);
  if (said) {
    const o = answer(dir, r, said[1], said[2]);
    if (o.error) {
      console.error('NOT DONE. ' + o.error);
      process.exit(1);
    }
    process.stdout.write(o.text);
    return;
  }
  if (!n) say(list(m));
  else if (!r) {
    say('There is no ' + n);
    process.exit(1);
  } else if (!to) say(show(r));
  else {
    const git = (...x) => execFileSync('git', ['-C', to, ...x], { encoding: 'utf8' }).trim();
    let branch = '';
    try {
      branch = git('rev-parse', '--abbrev-ref', 'HEAD');
    } catch (e) {
      console.log('--to is a working copy of the code');
      process.exit(2);
    }
    if (branch === 'main' || branch === 'HEAD') {
      console.log('Not into main: make a branch of its own first.');
      process.exit(1);
    }
    if (git('status', '--porcelain')) {
      console.log('There are changes in that copy that nobody has committed. A clean one first.');
      process.exit(1);
    }
    const o = put(r, to);
    if (o.error) {
      say('NOT DONE. ' + o.error);
      process.exit(1);
    }
    say(`In ${branch}: ${o.files.join(', ')}. Nothing is committed.${flags(r)
      .map((f) => '\nLOOK TWICE: ' + f)
      .join('')}
1. Read the whole diff: does it do what ${q(r.title, 100)} asks, and nothing else?
2. Run the checks, then look at it in the game.
3. In: commit with the name of the player in the text, then node living/server/accept.js ${r.ref} --player ${r.p} --code ${r.mark} --size 0 --inbox "${dir}"
4. An answer to the player, who hears it within a minute: bash deploy/inbox.sh --answer ${r.n} in "one kind sentence" (or more, or no, with the reason)`);
  }
}
