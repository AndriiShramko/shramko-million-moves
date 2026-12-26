// The list of all checks (list.json): what stands in it, what a changed file asks for, and what can be wrong with the list itself.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..', '..', '..');
export const LIST = JSON.parse(fs.readFileSync(path.join(HERE, 'list.json'), 'utf8'));

export const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
export const lines = (text) => text.split('\n').filter(Boolean);

// server/x, client/x and seed/x stand in living/
export const whole = (word) => (/^(server|client|seed)\//.test(word) ? 'living/' + word : word);
// "server/access" is access.js, access-more.js and everything in access/ ; "client/" is everything in it
export function covers(word, file) {
  const w = whole(word);
  return w.endsWith('/') ? file.startsWith(w) : file === w || ['/', '.', '-'].some((x) => file.startsWith(w + x));
}
// how closely a check speaks of a file: the longest of its words that covers it. A whole side of the game (living/, client/) is close to nothing
export const near = (check, file) =>
  Math.max(0, ...(check.about || []).filter((w) => covers(w, file)).map((w) => whole(w).length));
const FAR = ['living/', 'living/client/', 'living/server/', 'docs/', 'site/'].map((s) => s.length);
export const close = (check, file) =>
  (check.about || []).some((w) => covers(w, file) && !(w.endsWith('/') && FAR.includes(whole(w).length)));

// the checks as the list has them, and those of the suite one by one, named suite/<file>
export const checks = (list = LIST) => list.checks;
export const inSuite = (list = LIST) =>
  Object.entries(list.suite).map(([file, [proves, about]]) => ({
    name: 'suite/' + file,
    kind: 'release',
    proves,
    about,
    run: `node living/server/test/run.js ${file}`,
    files: ['living/server/test/' + file],
  }));
export const every = (list = LIST) => [...checks(list).filter((c) => c.name !== 'suite'), ...inSuite(list)];
export const named = (name, list = LIST) =>
  [...checks(list), ...inSuite(list)].find((c) => c.name === name || c.name === `suite/${name}`);

// all files of the repository that git knows or would take
export const files = () =>
  [...new Set(lines(git('ls-files', '-co', '--exclude-standard')))].filter((f) => fs.existsSync(path.join(ROOT, f)));

// what looks like a check and therefore has to stand in the list
const CHECK = [
  /^living\/server\/test\//,
  /^living\/server\/check-[\w-]+\.js$/,
  /^living\/tools\/(checks\/)?(check|same)[\w-]*\.mjs$/,
  /^living\/tools\/.*\.test\.mjs$/,
  /^living\/tools\/browser\//,
  /^site\/tools\/check[\w-]*\.mjs$/,
  /^api\/tests\//,
  /^deploy\/tests\//,
];
const CODE =
  /^(living\/(server|client|seed)\/(?!test\/)(?!vendor\/).*\.(js|css|html|json|md)|living\/tools\/.*\.m?js|(api|site|deploy)\/(?!public\/img|content\/|tests\/).*\.(py|mjs|js|sh|conf|yml|css))$/;

// everything that is wrong with the list, in words
export function wrong(list = LIST, all = files()) {
  const bad = [],
    known = new Set();
  const take = (f, who) => {
    known.add(f);
    if (!all.some((x) => (f.endsWith('/') ? x.startsWith(f) : x === f))) bad.push(`${who}: there is no ${f}`);
  };
  for (const c of [...checks(list), ...inSuite(list)]) {
    if (!list.kinds[c.kind]) bad.push(`${c.name}: there is no kind "${c.kind}"`);
    if (!/^[A-Z].{20,240}\.$/.test(c.proves || '')) bad.push(`${c.name}: "proves" is one plain sentence`);
    if (!c.run && !c.how) bad.push(`${c.name}: neither a command (run) nor the way a person does it (how)`);
    if (c.kind === 'rare' && !(c.every && (c.every.days || c.every.releases)))
      bad.push(`${c.name}: a rare check says after how many days or releases it is due (every)`);
    for (const n of c.needs || []) if (!list.needs[n]) bad.push(`${c.name}: nobody knows what "${n}" is (needs)`);
    for (const f of c.files || []) take(f, c.name);
    if (!(c.about || []).length) bad.push(`${c.name}: which part of the code does it speak of (about)?`);
    for (const w of c.about || [])
      if (!all.some((f) => covers(w, f))) bad.push(`${c.name}: nothing is called ${w} (about)`);
  }
  for (const f of Object.keys(list.helpers)) take(f, 'helpers');
  const names = [...checks(list), ...inSuite(list)].map((c) => c.name);
  for (const n of names) if (names.indexOf(n) !== names.lastIndexOf(n)) bad.push(`${n} stands twice in the list`);
  const single = [...known].filter((f) => f !== 'living/server/test/');
  for (const f of all)
    if (CHECK.some((r) => r.test(f)) && !single.some((k) => (k.endsWith('/') ? f.startsWith(k) : f === k)))
      bad.push(
        `${f} looks like a check and stands nowhere in living/tools/checks/list.json: give it a line, or name it under helpers`,
      );
  // a file that only the great day of the whole suite touches: the list "bare" may only grow shorter
  const bare = all.filter(
    (f) => CODE.test(f) && !CHECK.some((r) => r.test(f)) && !every(list).some((c) => close(c, f)),
  );
  for (const f of bare)
    if (!list.bare.includes(f)) bad.push(`${f} has no check that speaks of it: name it in "about" of one`);
  for (const f of list.bare) if (!bare.includes(f)) bad.push(`${f} has a check now or is gone: take it out of "bare"`);
  return bad;
}

// what to run for a changed file: the checks that speak of it, the closest first
export function forFile(file, list = LIST) {
  const own = every(list)
    .filter((c) => c.kind !== 'commit' && c.kind !== 'live' && (close(c, file) || (c.files || []).includes(file)))
    .sort((a, b) => near(b, file) - near(a, file));
  return own.length ? own : every(list).filter((c) => c.kind === 'release' && near(c, file));
}
