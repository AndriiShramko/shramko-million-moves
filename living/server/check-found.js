// The check of a found problem on its way into the repository (problems/found/r12.json), made so that a program can say yes alone:
//   node check-found.js pull REPO     the pull request that is checked out in REPO: one new file and nothing else, good, and known to the game
//   node check-found.js folder REPO   all files that lie there, after they came in
// On a pull request CI takes this script and everything it needs from the base branch, so nobody changes the check that judges them. It runs
// nothing of what it reads. The keeper's tool (keep-found.js) asks the same functions again and believes no green light.
'use strict';
const fs = require('fs'),
  path = require('path');
const { execFileSync } = require('child_process');
const F = require('./found-file.js');
const { twin } = require('./gate.js');
const { readJobs, ground, FILES } = require('./jobs.js');

const GAME = 'https://moves.flyreelstudio.eu';
const PLAIN = '100644'; // an ordinary file: no link, no program, no other repository
const WAIT = 20000;
const AGAIN = 5000; // a game that is just being renewed answers a moment later

const wrong = (error) => ({ error });
const git =
  (repo) =>
  (...a) =>
    execFileSync('git', ['-C', repo, ...a], { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });

// ---------- what changes ----------
// between two states of the repository: [{ how: 'A', mode, path }]
function changes(g, from, to) {
  const l = g('diff', '--raw', '-z', '--no-renames', '--no-abbrev', from, to).toString('utf8').split('\0'),
    out = [];
  for (let i = 0; i + 1 < l.length; i += 2) {
    const [, mode, , , how] = l[i].replace(/^:/, '').split(' ');
    out.push({ how, mode, path: l[i + 1] });
  }
  return out;
}
// null: no find at all, somebody changes something else. { path, id }: one new find and nothing else. { error }: both or half of it
function only(list) {
  const finds = list.filter((c) => c.path === F.FOLDER || c.path.toLowerCase().startsWith(F.FOLDER + '/'));
  if (!finds.length) return null;
  if (list.length > 1)
    return wrong(
      `A find comes alone: one new file in ${F.FOLDER}/ and nothing else. Here ${list.length} files change. Send the rest in a pull request of its own.`,
    );
  const [c] = finds,
    m = F.PATH.exec(c.path);
  if (!m) return wrong(`In ${F.FOLDER}/ lie only files that the game wrote: r12.json.`);
  if (c.how !== 'A')
    return wrong(
      'A find that lies here already is not changed and not taken away in this way. Write an issue about it.',
    );
  if (c.mode !== PLAIN) return wrong('This is a link or a program, not a plain file.');
  return { path: c.path, id: m[1] };
}
// the file as it stands in that state, or { error }; nothing big is ever read
function content(g, at, file) {
  const size = Number(g('cat-file', '-s', `${at}:${file}`));
  return size > F.BIG ? wrong(`The file is bigger than ${F.BIG / 1024} KB.`) : g('cat-file', 'blob', `${at}:${file}`);
}

// ---------- is it here already ----------
// everything of the list of tasks that came from somewhere (jobs.js); the troubles of the characters are in the same list in the game
const listed = (file = FILES.jobs) =>
  readJobs(file)
    .filter((e) => e.kind !== 'wish')
    .map(ground);
function again(f, list) {
  const same = twin(
    F.ground(f),
    list.filter((o) => o.ref !== 'problem/' + f.id),
  );
  return same ? `The same stands here already: ${same.ref} ${JSON.stringify(same.title)}.` : '';
}

// ---------- what the game says ----------
// the game knows whether two players of two other houses said yes to exactly these words, and whose they are. code: what stands in the file.
// ask(id, code) gives { status, body }
async function ask(id, code, game = GAME) {
  const first = await once(id, code, game);
  if (first.status) return first;
  await new Promise((r) => setTimeout(r, AGAIN));
  return once(id, code, game);
}
async function once(id, code, game) {
  try {
    const r = await fetch(`${game}/api/world/found?id=${id}&code=${code}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(WAIT),
    });
    const s = (await r.text()).slice(0, 20000);
    return { status: r.status, body: r.ok ? JSON.parse(s) : null };
  } catch (e) {
    return { status: 0, body: null };
  }
}
// is this file what the game knows? The reason in words, or ''
function known(f, { status, body }) {
  if (status === 404)
    return `The game knows no find ${f.id}. It comes in through the game: https://moves.flyreelstudio.eu/world/ .`;
  if (status !== 200 || !body || body.id !== f.id)
    return 'The game does not answer just now. Nothing is wrong with the file: start this check again in an hour (Re-run jobs).';
  if (!body.yours)
    return 'The game did not write this file. Only who found it brings it in, with the file that the game gives them: GET problem/ID/give?file=1.';
  if (body.sum !== f.sum)
    return 'The words or the name were changed after the file was made. Take it anew from the game: GET problem/ID/give?file=1.';
  if (!body.ready)
    return 'Two players who live elsewhere have not said yes to it yet. The game tells you when they have; then start this check again (Re-run jobs).';
  return '';
}

// ---------- the two ways to ask ----------
// one change, from one state of the repository to another. Gives null (no find), { error } or { path, id, card, finder, sum, fact }
async function pull(repo, from, to, o = {}) {
  const g = git(repo),
    c = only(changes(g, from, to));
  if (!c || c.error) return c;
  const raw = content(g, to, c.path);
  if (raw.error) return raw;
  const f = F.read(path.posix.basename(c.path), raw);
  if (f.error) return f;
  const twice = again(f, [...(o.list || listed()), ...lying(g, from)]);
  if (twice) return wrong(twice);
  const said = await (o.ask || ask)(f.id, f.finder.mark),
    no = known(f, said);
  return no ? wrong(no) : Object.assign(f, { path: c.path, fact: said.body });
}
// the finds of one state of the repository, for the comparison
function lying(g, at) {
  const names = g('ls-tree', '-z', '--name-only', at, F.FOLDER + '/')
    .toString('utf8')
    .split('\0')
    .filter((p) => F.PATH.test(p));
  return names
    .map((p) => F.read(path.posix.basename(p), content(g, at, p)))
    .filter((f) => !f.error)
    .map(F.ground);
}
// all files of the folder. Gives { n, out: ['r12.json: the reason'] }
function folder(repo, list = listed()) {
  const dir = path.join(repo, F.FOLDER),
    out = [],
    had = [...list];
  if (!fs.existsSync(dir)) return { n: 0, out };
  const l = fs.readdirSync(dir, { withFileTypes: true });
  for (const d of l) {
    const f = !d.isFile() ? wrong('This is no plain file.') : F.read(d.name, fs.readFileSync(path.join(dir, d.name))),
      bad = f.error || again(f, had);
    if (bad) out.push(`${d.name}: ${bad}`);
    else had.push(F.ground(f));
  }
  return { n: l.length, out };
}

module.exports = { GAME, git, changes, only, content, listed, again, ask, known, pull, lying, folder };

if (require.main === module) {
  const [how, repo = '.'] = process.argv.slice(2),
    end = (s, bad) => {
      console.log(s);
      process.exitCode = bad ? 1 : 0;
    };
  if (how === 'folder') {
    const r = folder(repo);
    end([`finds: ${r.n} files, ${r.out.length} mistakes`, ...r.out.map((s) => '- ' + s)].join('\n'), r.out.length);
  } else if (how === 'pull') {
    // what is checked out is the merge that GitHub made: its first parent is the main line
    pull(repo, 'HEAD^1', 'HEAD')
      .then((r) => {
        if (!r) return end('finds: this pull request brings none');
        if (r.error) return end(`finds: not yet. ${r.error}`, 1);
        return end(
          `finds: ${r.id} is good. One new file, two players from elsewhere said yes to these very words, and it is not here yet. A keeper takes it in.`,
        );
      })
      .catch(() =>
        end('finds: not yet. This change can not be read. Take the file anew from the game: GET problem/ID/give.', 1),
      );
  } else end('node check-found.js pull|folder REPO', 1);
}
