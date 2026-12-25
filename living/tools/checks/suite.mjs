// The suite of the world in four parts side by side, what each check of it said, and the times by which test/share.js deals them out.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT } from './list.mjs';
import { DIR } from './log.mjs';

const PARTS = 4,
  SERVER = path.join(ROOT, 'living', 'server'),
  TIMES = path.join(SERVER, 'test', 'times.json');
const file = (i) => path.join(DIR, 'last', `suite-${i}.txt`);

// the lines of one part: "ok   name 12 ms", "FAIL name", "group jobs 1234 ms". What comes after "-- with a server" belongs to a group
export function read(text) {
  const green = [],
    red = [],
    groups = {},
    pure = {};
  let alone = true;
  for (const l of text.split('\n')) {
    const ok = /^ok {3}(.*) (\d+) ms\r?$/.exec(l),
      g = /^group ([\w-]+) (\d+) ms/.exec(l);
    if (l.startsWith('-- with a server')) alone = false;
    else if (ok) {
      green.push(ok[1]);
      if (alone) pure[ok[1]] = ok[2] / 1000;
    } else if (g) groups[g[1]] = g[2] / 1000;
    else if (/^FAIL /.test(l)) red.push(l.slice(5).trim());
  }
  return { green, red, groups, pure, whole: /^(all checks passed|\d+ FAILED)\r?$/m.test(text) };
}

const part = (i) =>
  new Promise((done) => {
    const t = Date.now(),
      to = fs.openSync(file(i), 'w'),
      p = spawn(process.execPath, ['test/run.js', `${i}/${PARTS}`], { cwd: SERVER, stdio: ['ignore', to, to] }),
      late = setTimeout(() => p.kill(), 25 * 60000);
    p.on('close', (code) => {
      clearTimeout(late);
      fs.closeSync(to);
      done({ code, seconds: Math.round((Date.now() - t) / 1000), ...read(fs.readFileSync(file(i), 'utf8')) });
    });
  });

export async function suite() {
  fs.mkdirSync(path.join(DIR, 'last'), { recursive: true });
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => part(i + 1))),
    red = got.flatMap((g) => g.red),
    cut = got.flatMap((g, i) => (g.whole ? [] : [`part ${i + 1} did not come to its end`])),
    ok = got.every((g) => g.code === 0 && g.whole) && !red.length;
  const out = got
    .map((_, i) => fs.readFileSync(file(i + 1), 'utf8'))
    .join('\n')
    .split('\n')
    .filter((l) => !/^(ok |group |all checks|--)/.test(l) && l.trim())
    .join('\n');
  return {
    ok,
    out,
    count: got.reduce((n, g) => n + g.green.length, 0),
    parts: got.map((g) => g.seconds),
    ...(ok ? {} : { red: [...red, ...cut] }),
  };
}

// writes times.json from the last whole run: only what is worth a place, in seconds
export function share() {
  const groups = {},
    checks = {};
  for (let i = 1; i <= PARTS; i++) {
    const r = read(fs.readFileSync(file(i), 'utf8'));
    if (!r.whole || r.red.length) throw new Error(`part ${i} of the last run was not whole and green: ${file(i)}`);
    Object.assign(groups, r.groups);
    for (const [n, s] of Object.entries(r.pure)) if (s >= 0.4) checks[n] = s;
  }
  const row = (o) =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .map(([n, s]) => `    ${JSON.stringify(n)}: ${s.toFixed(1)}`)
      .join(',\n');
  const note = JSON.parse(fs.readFileSync(TIMES, 'utf8'))._note;
  fs.writeFileSync(
    TIMES,
    `{\n  "_note": ${JSON.stringify(note)},\n  "groups": {\n${row(groups)}\n  },\n  "checks": {\n${row(checks)}\n  }\n}\n`,
  );
  return createRequire(import.meta.url)(path.join(SERVER, 'test', 'share.js'))
    .deal({ groups, checks }, PARTS)
    .load.map(Math.round);
}
