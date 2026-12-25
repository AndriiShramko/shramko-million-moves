// Carries an open branch over the commit that formats all the code, so that git compares three texts of the same shape.
//   node <a checkout of main>/living/tools/carry.mjs <folder of the open branch> [the main to take in, origin/main]
// Run it from a checkout that already has the formatted code; `npm ci --ignore-scripts --prefix living/tools` there first.
// The folder must be clean. Nothing is pushed. At the end stands an ordinary merge: solve what there is, run all checks, commit.
// Why not simply merge: in five branches there were 69 places of conflict that way, and 30 this way (docs/cutting-plan.md).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HERE, run } from './format.mjs';

const stop = (why) => {
  console.log(`NOT DONE. ${why}`);
  process.exit(1);
};
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const holds = (dir, old, now) => spawnSync('git', ['-C', dir, 'merge-base', '--is-ancestor', old, now]).status === 0;

const [folder, main = 'origin/main'] = process.argv.slice(2);
if (!folder) stop('Say which folder: node living/tools/carry.mjs <folder of the open branch>');
const dir = path.resolve(folder);
// the newest number in this list that main holds is the commit that formats
const marks = fs.readFileSync(path.join(HERE, '.git-blame-ignore-revs'), 'utf8').match(/^[0-9a-f]{40}$/gm) || [];
const F = marks.reverse().find((c) => holds(dir, c, main));
if (!F) stop(`${main} does not hold the formatted code yet. Fetch first: git fetch origin`);
if (git(dir, 'status', '--porcelain')) stop('The folder is not clean. Commit first.');
const was = git(dir, 'rev-parse', 'HEAD');
if (holds(dir, F, was)) stop('This branch holds the formatted code already. An ordinary git merge is enough.');
const base = git(dir, 'merge-base', was, `${F}^`);

const formats = async (at, what) => {
  const { all, other, wrong } = await run(at);
  if (wrong.length) stop(`${wrong.length} files of ${what} cannot be formatted, see above.`);
  if (other.length) git(at, 'commit', '-q', '-s', '-a', '-m', `Format ${what}, nothing else`);
  console.log(`${what}: ${other.length} of ${all} files formatted`);
  return git(at, 'rev-parse', 'HEAD');
};

const side = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-carry-'));
git(dir, 'worktree', 'add', '-q', '--detach', path.join(side, 'at'), base);
let begin, end;
try {
  const at = path.join(side, 'at');
  begin = await formats(at, 'the place where the branch began');
  git(at, 'checkout', '-q', '--detach', main);
  git(at, 'merge', '-q', '-s', 'ours', '-m', 'main as it is, with the formatted beginning of an open branch', begin);
  end = git(at, 'rev-parse', 'HEAD');
} finally {
  git(dir, 'worktree', 'remove', '--force', path.join(side, 'at'));
  fs.rmSync(side, { recursive: true, force: true });
}

await formats(dir, 'the branch');
git(dir, 'merge', '-q', '-s', 'ours', '-m', 'The formatted beginning of this branch', begin);
const merged = spawnSync('git', ['-C', dir, 'merge', '-m', `Merge ${main} after the formatting`, end], {
  encoding: 'utf8',
});
const open = git(dir, 'diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
if (open.length) {
  console.log(`\n${open.length} files to solve by hand:`);
  for (const f of open) {
    const places = (fs.readFileSync(path.join(dir, f), 'utf8').match(/^<{7} /gm) || []).length;
    console.log(`  ${f}: ${places || 'the whole file'}`);
  }
  console.log('Then: node living/tools/format.mjs, git add <these files>, git commit, and all checks.');
} else if (merged.status !== 0) stop(merged.stderr || merged.stdout);
else console.log('\nMerged without a conflict. Now all checks.');
console.log(`To go back to where you were: git -C ${folder} merge --abort; git -C ${folder} reset --hard ${was}`);
