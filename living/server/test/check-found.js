// The check of a pull request that brings a find (check-found.js), on a real small repository of this computer. The game is a function here.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { execFileSync } = require('child_process');
const C = require('../check-found.js');
const F = require('../found-file.js');
const { SENT, card, file, ME } = require('./found-file.js');

// a repository with a main line, and branches of strangers. put(files, name) makes one commit on a new branch from the main line
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pull-'));
  const env = Object.assign({}, process.env, {
    GIT_AUTHOR_NAME: 'A',
    GIT_AUTHOR_EMAIL: 'a@example.org',
    GIT_COMMITTER_NAME: 'A',
    GIT_COMMITTER_EMAIL: 'a@example.org',
    GIT_CONFIG_NOSYSTEM: '1',
  });
  const g = (...a) =>
    execFileSync('git', ['-C', dir, '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...a], {
      env,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
  const write = (files) => {
    for (const [name, text] of Object.entries(files)) {
      const at = path.join(dir, name);
      if (text === null) fs.rmSync(at, { force: true });
      else {
        fs.mkdirSync(path.dirname(at), { recursive: true });
        fs.writeFileSync(at, text);
      }
    }
    g('add', '-A');
  };
  g('init', '-q', '-b', 'main');
  write({ 'README.md': 'A game.\n' });
  g('commit', '-q', '-m', 'begin');
  let n = 0;
  const t = { dir, g, write };
  t.put = (files, from = 'main') => {
    const name = 'b' + ++n;
    g('checkout', '-q', '-b', name, from);
    write(files);
    g('commit', '-q', '-m', name);
    return name;
  };
  t.end = () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
  return t;
}
const at = (id) => `${F.FOLDER}/${id}.json`;
// what the game answers about this card
const says =
  (c, o = {}, who = ME) =>
  async (id, code) => ({
    status: 200,
    body: Object.assign(
      {
        id,
        stage: 'ready',
        ready: true,
        looks: 2,
        sum: F.sum(c, who),
        yours: code === who.mark,
        said: ['good', 'fine'],
        doubts: [],
      },
      o,
    ),
  });
const no = (r, re) => {
  assert(r && r.error, 'it was let through');
  assert(re.test(r.error), r.error);
};

async function pure(test) {
  await test('a pull request with a find: one new file, known to the game, is good; whoever changes something else is not asked at all', async () => {
    const t = repo(),
      c = card(),
      list = [],
      look = (to, ask = says(c)) => C.pull(t.dir, 'main', to, { ask, list });
    try {
      const good = await look(t.put({ [at('r12')]: file() }));
      assert.equal(good.error, undefined, good.error);
      assert.deepEqual([good.id, good.path, good.finder.name], ['r12', at('r12'), 'Vera']);
      assert.equal(await look(t.put({ 'living/x.js': '1\n' }), async () => assert.fail('the game was asked')), null);
      assert.equal(await look(t.put({ 'problems/r7-the-bins/README.md': '# x\n' })), null);
    } finally {
      t.end();
    }
  });

  await test('a pull request with a find: a second file, a change, a link, another name, all of that never goes the short way', async () => {
    const t = repo(),
      c = card(),
      look = (to, from = 'main') => C.pull(t.dir, from, to, { ask: says(c), list: [] });
    try {
      no(await look(t.put({ [at('r12')]: file(), 'living/server/laws.js': 'x\n' })), /comes alone/);
      no(await look(t.put({ [at('r12')]: file(), [at('r13')]: file('r13', card(1)) })), /comes alone/);
      no(await look(t.put({ [at('r12')]: file(), '.github/workflows/ci.yml': 'on: push\n' })), /comes alone/);
      no(await look(t.put({ [F.FOLDER + '/notes.md']: 'hello\n' })), /only files that the game wrote/);
      no(await look(t.put({ [F.FOLDER + '/deep/r12.json']: file() })), /only files that the game wrote/);
      no(await look(t.put({ 'problems/Found/r12.json': file() })), /only files that the game wrote/);
      const have = t.put({ [at('r12')]: file() });
      no(await look(t.put({ [at('r12')]: file('r12', card(1)) }, have), have), /not changed/);
      no(await look(t.put({ [at('r12')]: null }, have), have), /not taken away/);
      no(await look(t.put({ [at('r12')]: null, [at('r13')]: file('r13') }, have), have), /comes alone/);
      // a link instead of a file: Windows makes none, git writes one down all the same
      const blob = execFileSync('git', ['-C', t.dir, 'hash-object', '-w', '--stdin'], {
        input: '../../README.md',
        encoding: 'utf8',
      }).trim();
      t.g('checkout', '-q', '-b', 'link', 'main');
      t.g('update-index', '--add', '--cacheinfo', `120000,${blob},${at('r12')}`);
      t.g('commit', '-q', '-m', 'link');
      no(await look('link'), /link or a program/);
      no(await look(t.put({ [at('r12')]: file() + ' '.repeat(F.BIG) }, 'main')), /bigger/);
    } finally {
      t.end();
    }
  });

  await test('a pull request with a find: the game has the last word, and what stands here already does not come twice', async () => {
    const t = repo(),
      c = card(),
      look = (to, o) => C.pull(t.dir, 'main', to, Object.assign({ ask: says(c), list: [] }, o));
    try {
      const b = t.put({ [at('r12')]: file() });
      no(await look(b, { ask: async () => ({ status: 404, body: null }) }), /knows no find r12/);
      no(await look(b, { ask: async () => ({ status: 0, body: null }) }), /start this check again/);
      no(await look(b, { ask: async () => ({ status: 429, body: null }) }), /start this check again/);
      no(await look(b, { ask: says(c, { ready: false, looks: 1 }) }), /Two players who live elsewhere/);
      no(await look(b, { ask: says(card(1)) }), /words or the name were changed/);
      no(await look(b, { ask: says(c, {}, Object.assign({}, ME, { mark: 'ffffffffff' })) }), /did not write this file/);
      no(await look(b, { ask: says(c, {}, Object.assign({}, ME, { name: 'Bob' })) }), /or the name were changed/);
      const s = SENT();
      no(
        await look(b, { list: [{ ref: 'job/stones', title: s.title, what: s.wrong, from: [] }] }),
        /stands here already: job\/stones/,
      );
      t.g('checkout', '-q', 'main');
      t.write({ [at('r5')]: file('r5') });
      t.g('commit', '-q', '-m', 'r5');
      no(await look(t.put({ [at('r12')]: file() })), /stands here already: problem\/r5/);
      assert.deepEqual(
        C.folder(t.dir, []).out.map((x) => x.replace(/:.*/, '')).length,
        1,
        'the folder with the same one twice is good',
      );
    } finally {
      t.end();
    }
  });

  await test('a pull request with a find: the check stands on its own, as CI takes it from the main line, without anything installed', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-alone-')),
      living = path.join(__dirname, '..', '..'),
      t = repo();
    const yml = fs.readFileSync(path.join(living, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
    const step = yml.split('      - name: ').find((s) => s.startsWith('A found problem'));
    assert(
      step.includes('git archive FETCH_HEAD living/server living/client | tar -x -C "$check"'),
      'the check does not come from the base branch',
    );
    assert(step.includes('node "$check/living/server/check-found.js" pull .'));
    const own = (f) => !/node_modules|[\\/](data|test)([\\/]|$)/.test(path.relative(living, f));
    try {
      for (const d of ['server', 'client'])
        fs.cpSync(path.join(living, d), path.join(dir, d), { recursive: true, filter: own });
      const run = (...a) => {
        try {
          return { s: execFileSync('node', [path.join(dir, 'server', 'check-found.js'), ...a], { encoding: 'utf8' }) };
        } catch (e) {
          return { s: e.stdout, bad: 1 };
        }
      };
      t.write({ [at('r12')]: file() });
      t.g('commit', '-q', '-m', 'r12');
      assert.deepEqual(run('folder', t.dir), { s: 'finds: 1 files, 0 mistakes\n' });
      t.write({ 'other.txt': 'x\n' });
      t.g('commit', '-q', '-m', 'other');
      assert.deepEqual(run('pull', t.dir), { s: 'finds: this pull request brings none\n' });
      t.write({ [F.FOLDER + '/x.md']: 'x\n' });
      t.g('commit', '-q', '-m', 'x');
      const r = run('pull', t.dir);
      assert(r.bad && /finds: not yet\. In problems\/found/.test(r.s), r.s);
      const all = run('folder', t.dir);
      assert(all.bad && /x\.md/.test(all.s), all.s);
      assert.equal(require('../check-problems.js').check(t.dir).out.length, 1);
    } finally {
      t.end();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
module.exports = { pure, repo, at, says };
