// Is the list of checks whole, and does the machinery round it say what it should?   node --test living/tools/checks/list.test.mjs
// A new check file without a line in list.json, a line without a file, or a file of the code that no check speaks of turns this red.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { LIST, ROOT, covers, forFile, wrong } from './list.mjs';
import { due, shaky, trusted } from './log.mjs';
import { read } from './suite.mjs';

const { deal, share } = createRequire(import.meta.url)('../../server/test/share.js');

test('the list has everything and nothing that is not there', () => assert.deepEqual(wrong(), []));

test('a new check file that nobody has named is seen, and so is a line without its file', () => {
  const all = ['living/server/test/brand-new.js'];
  assert(wrong(LIST, all).some((w) => w.startsWith('living/server/test/brand-new.js looks like a check')));
  assert(
    wrong({ ...LIST, checks: [{ name: 'x', kind: 'daily', proves: 'no', files: ['a.js'] }] }).filter((w) =>
      w.startsWith('x: '),
    ).length > 4,
  );
});

test('a word of "about" is a file, what belongs to it, or a folder', () => {
  assert(covers('server/access', 'living/server/access.js'));
  assert(covers('server/access', 'living/server/access/owner.js'));
  assert(covers('client/race', 'living/client/race-hud.js'));
  assert(!covers('client/race', 'living/client/raceway.js'));
  assert(covers('site/', 'site/tools/x.mjs'));
  assert.equal(forFile('living/client/karting.js')[0].name, 'race');
});

const now = { commit: 'c1', tree: 't1', clean: true },
  ran = (ok, more = {}) => ({ do: 'run', name: 'a', ok, at: '2026-12-25T10:00:00Z', ...now, ...more });
test('red and then green on the same code shakes, until somebody says why', () => {
  const both = [ran(false, { at: '2026-12-25T09:00:00Z' }), ran(true)];
  assert.equal(shaky(both)[0].name, 'a');
  assert(!trusted(both, 'a', now));
  assert(
    trusted([...both, { do: 'shaky', name: 'a', note: 'the port was taken', at: '2026-12-25T11:00:00Z' }], 'a', now),
  );
  assert.equal(shaky([ran(false), ran(true, { tree: 't2' })]).length, 0, 'repaired code is no shaky check');
  assert.equal(shaky([...both, { do: 'repaired', name: 'a' }]).length, 0);
  assert.equal(
    shaky([ran(false, { clean: false }), ran(true)]).length,
    0,
    'a folder with changes says nothing about a commit',
  );
});

test('the rare one that has waited longest comes first, one that was never made before all', () => {
  const check = (name, days) => ({ name, kind: 'rare', every: { days } }),
    old = (name, at) => ({ do: 'run', name, ok: true, at }),
    l = due(
      [old('a', '2026-12-20T00:00:00Z'), old('b', '2026-12-10T00:00:00Z')],
      [check('a', 7), check('b', 7), check('c', 90)],
      Date.parse('2026-12-25T00:00:00Z'),
    );
  assert.deepEqual(
    l.map((d) => d.check.name),
    ['c', 'b', 'a'],
  );
  assert(l[1].late > 1 && l[2].late < 1);
});

test('the suite is dealt out so that no part waits long for another, every check once', () => {
  const times = { groups: { a: 90, b: 60 }, checks: { c: 50, d: 40, e: 30, f: 30 } };
  assert(Math.max(...deal(times, 4).load) <= 90, JSON.stringify(deal(times, 4).load));
  const who = (n) => share(4, times).check(n);
  for (const n of ['c', 'd', 'a new one']) assert([1, 2, 3, 4].includes(who(n)));
});

test('what a part of the suite wrote is read right, also one that broke off', () => {
  const r = read('ok   one 12 ms\nFAIL two\n-- with a server\nok   three 5 ms\ngroup jobs 1200 ms\n1 FAILED\n');
  assert.deepEqual([r.green, r.red, r.groups, r.whole], [['one', 'three'], ['two'], { jobs: 1.2 }, true]);
  assert(!read('ok   one 12 ms\n').whole);
});

test('a word that nobody knows starts no run, and --help only explains', () => {
  const ask = (...w) =>
    spawnSync(process.execPath, [path.join(ROOT, 'living/tools/check.mjs'), ...w], { encoding: 'utf8', timeout: 9000 });
  const help = ask('release', '--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /before every commit/);
  for (const w of [
    ['release', '--gait'],
    ['commit', 'race'],
  ]) {
    const r = ask(...w);
    assert.equal(r.status, 2, w.join(' '));
    assert(r.stderr.includes(`"${w[1]}"`), r.stderr);
  }
});
