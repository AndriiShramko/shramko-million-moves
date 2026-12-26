// Does the suite see it when the game breaks? The places of checks/broken.json are broken one after the other, in memory only (checks/break.cjs), and the
// checks that the list names for that file have to turn red. A break that nobody sees is a hole: a check is missing, or it looks past the thing.
//   node living/tools/broken.mjs [words of a break or of a file]
import fs from 'node:fs';
import path from 'node:path';
import { HERE, ROOT, every, forFile } from './checks/list.mjs';
import { lacks, run } from './checks/run.mjs';

const DAY = 'suite/run.js',
  words = process.argv.slice(2).map((w) => w.toLowerCase()),
  list = JSON.parse(fs.readFileSync(path.join(HERE, 'broken.json'), 'utf8')).places.filter(
    (e) => !words.length || words.some((w) => `${e.what} ${e.file}`.toLowerCase().includes(w)),
  ),
  // the quick ones are asked first
  took = JSON.parse(fs.readFileSync(path.join(ROOT, 'living/server/test/times.json'), 'utf8')).groups,
  long = (c) => took[/^suite\/(.+)\.js$/.exec(c.name)?.[1]] || 0,
  hook = path.join(HERE, 'break.cjs').replace(/\\/g, '/'),
  all = every();
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 15)) {
  console.log('FAIL broken: node 22.15 or newer is needed to break code in memory');
  process.exit(1);
}
let unseen = 0,
  seen = 0,
  skipped = 0;

// a check that this computer can make by itself
const able = (c) => c.run && !lacks(c).length;
// a check that is red without any break is no witness, so whoever turned red is asked once with the game as it is
const whole = new Map();
const calm = (c, more) => {
  const k = [c.name, ...more].join(' ');
  if (!whole.has(k))
    whole.set(
      k,
      run({ ...c, name: 'whole ' + k, minutes: 6 }, { more }).then((r) => r.ok),
    );
  return whole.get(k);
};
async function look(e) {
  const text = fs.readFileSync(path.join(ROOT, e.file), 'utf8'),
    n = text.split(e.from).length - 1,
    t = Date.now();
  if (n !== 1) {
    unseen++;
    return console.log(`RED  ${e.what}: the place stands ${n} times in ${e.file}, name it anew in broken.json`);
  }
  const names = e.by ? [e.by].flat() : forFile(e.file).map((c) => c.name),
    checks = names
      .map((x) => all.find((c) => c.name === x) || { name: x, how: 'nobody' })
      .filter((c) => c.name.startsWith('suite/') || e.by)
      .sort((a, b) => long(a) - long(b));
  // the long day of one player sees much that no file of its own has: it is asked last
  if (!e.by && !names.includes(DAY)) checks.push(all.find((c) => c.name === DAY));
  if (!checks.some(able)) {
    skipped++;
    return console.log(`--   ${e.what}: not made here (${names.join(', ')})`);
  }
  const more = e.only ? [e.only] : [];
  for (const c of checks.filter(able)) {
    const r = await run(
      {
        ...c,
        name: 'broken ' + e.what,
        minutes: 6,
        env: { BREAK: JSON.stringify({ file: e.file, from: e.from, to: e.to }), NODE_OPTIONS: `--require ${hook}` },
      },
      { more },
    );
    if (/It did not end within/.test(r.out)) {
      unseen++;
      return console.log(`RED  ${e.what}: ${c.name} came to no end, so it says nothing`);
    }
    if (!r.ok) {
      if (!(await calm(c, more))) {
        unseen++;
        return console.log(`RED  ${e.what}: ${c.name} is red without this break too, so it says nothing`);
      }
      seen++;
      const first = (r.red || [])[0] || r.out.trim().split('\n').pop().slice(0, 120);
      return console.log(`ok   ${e.what}: ${c.name}, "${first.replace(/^FAIL /, '')}" ${Date.now() - t} ms`);
    }
  }
  unseen++;
  console.log(`RED  nobody sees it: ${e.what} (${e.file}; asked: ${checks.map((c) => c.name).join(', ')})`);
}

// those without a browser four at a time, the others two
const browser = (e) => [e.by || []].flat().some((x) => !x.startsWith('suite/')),
  work = async (l, side) => {
    const q = [...l];
    await Promise.all(
      Array.from({ length: side }, async () => {
        while (q.length) await look(q.shift());
      }),
    );
  };
await work(
  list.filter((e) => !browser(e)),
  4,
);
await work(list.filter(browser), 2);
console.log(`${seen} of ${seen + unseen} breaks were seen${skipped ? `, ${skipped} not made here` : ''}`);
process.exitCode = unseen ? 1 : 0;
