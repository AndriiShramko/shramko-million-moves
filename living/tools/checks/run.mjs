// Runs one check of the list, or many side by side, and says what came of it.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './list.mjs';
import { DIR } from './log.mjs';
import { suite } from './suite.mjs';

const isFile = (f) => !!f && fs.existsSync(f);
const works = (cmd, ...args) => {
  const r = spawnSync(cmd, args, { stdio: 'ignore', timeout: 20000 });
  return !r.error && r.status === 0;
};
const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const once = (f) => {
  let v;
  return () => (v === undefined ? (v = f() || '') : v);
};
export const chrome = once(() => CHROMES.find(isFile));
const python = once(() => ['python', 'python3'].find((p) => works(p, '--version')));
// the settings of the hub stand in the first checkout of the maintainer only, also for the other ones
const HUB = [process.env.MOVES_HUB_ENV, path.join(ROOT, 'deploy/hub.env'), path.join(DIR, '../../deploy/hub.env')].find(
  isFile,
);
const HAVE = {
  chrome: () => chrome() && isFile(path.join(ROOT, 'site/node_modules/puppeteer-core/package.json')),
  site: () => isFile(path.join(ROOT, 'site/node_modules/puppeteer-core/package.json')),
  python,
  docker: once(() => works('docker', 'info')),
  hub: () => isFile(HUB),
  save: () => isFile(process.env.MOVES_SAVE),
  person: () => false,
};
// what this computer lacks for a check
export const lacks = (check) => (check.needs || []).filter((n) => !HAVE[n]());

// the same ports as in the suite: one that the system deals out may be among those that fetch and Chrome refuse to talk to (1720, for one)
export const { freePort } = createRequire(import.meta.url)('../../server/test/own-server.js');
// p: the process that shall answer. Beside the whole suite a world takes more than a minute to wake up, so the clock says little; a dead one is told at once
async function answers(url, seconds, p) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end && p.exitCode === null && p.signalCode === null) {
    try {
      if ((await fetch(url)).status < 500) return true;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}
const kill = (p) =>
  process.platform === 'win32'
    ? spawnSync('taskkill', ['/pid', String(p.pid), '/t', '/f'], { stdio: 'ignore' })
    : p.kill('SIGTERM');

// {world}: an empty world on a free port; {site}: the built site as the web server would give it; {shots}: a folder for pictures
const PLACES = {
  async world(check) {
    const port = await freePort(),
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moves-check-')),
      p = spawn(process.execPath, ['living/server/server.js'], {
        cwd: ROOT,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, ...(check.env || {}), PORT: String(port), DATA_DIR: dir },
      }),
      url = `http://localhost:${port}`;
    let said = '';
    for (const o of [p.stdout, p.stderr]) o.on('data', (d) => (said = (said + d).slice(-900)));
    if (!(await answers(url + '/api/world/health', 180, p))) {
      kill(p);
      throw new Error(
        `the world for this check ${p.exitCode === null ? 'did not start in 3 minutes' : 'went down'}: ${said}`,
      );
    }
    return {
      value: url,
      end() {
        kill(p);
        setTimeout(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }), 300);
      },
    };
  },
  async site() {
    if (
      !isFile(path.join(ROOT, 'site/dist/en/index.html')) &&
      spawnSync(process.execPath, ['site/build.mjs'], { cwd: ROOT, stdio: 'ignore' }).status
    )
      throw new Error('node site/build.mjs does not go through');
    const port = await freePort(),
      p = spawn(python(), ['-X', 'utf8', 'site/tools/serve.py', String(port)], { cwd: ROOT, stdio: 'ignore' }),
      url = `http://127.0.0.1:${port}`;
    if (!(await answers(url + '/en/', 60, p))) throw new Error('the built site was not served');
    return { value: url, end: () => kill(p) };
  },
  async shots(check) {
    const dir = path.join(DIR, 'shots', check.name.replace(/\W+/g, '-'));
    fs.mkdirSync(dir, { recursive: true });
    return { value: dir, end() {} };
  },
};

// one command, its output as text. No shell in between: the words of the command are separated by spaces, a place never holds one that would be cut
const step = (words, env, minutes) =>
  new Promise((done) => {
    const [cmd, ...args] = words,
      program = cmd === 'node' ? process.execPath : cmd === 'python' ? python() : cmd;
    let out = '';
    const p = spawn(program, args, { cwd: ROOT, env: { ...process.env, ...env } }),
      late = setTimeout(() => {
        out += `\nIt did not end within ${minutes} minutes and was stopped.`;
        kill(p);
      }, minutes * 60000);
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (out += d));
    p.on('error', (e) => (out += `\n${e.message}`));
    p.on('close', (code) => {
      clearTimeout(late);
      done({ ok: code === 0, out });
    });
  });

export async function run(check, { base = '', more = [] } = {}) {
  const t = Date.now(),
    ended = (r) => ({ ...r, seconds: Math.round((Date.now() - t) / 100) / 10 });
  const missing = lacks(check);
  if (missing.length) return ended({ skipped: missing });
  if (!check.run) return ended({ skipped: ['person'] });
  if (check.run === 'suite') return ended(await suite());
  const open = {},
    env = {
      CHROME: chrome() || '',
      PYTHONIOENCODING: 'utf-8',
      ...(HUB ? { MOVES_HUB_ENV: HUB } : {}),
      ...(check.env || {}),
    };
  let ok = true,
    out = '';
  try {
    for (const line of [check.run].flat()) {
      const words = [];
      for (const w of line.split(' ')) {
        const place = /^\{(\w+)\}$/.exec(w);
        if (!place) words.push(w);
        else if (place[1] === 'live') words.push(base);
        else words.push((open[place[1]] ||= await PLACES[place[1]](check)).value);
      }
      const r = await step([...words, ...more], env, check.minutes || Math.max(5, Math.ceil((check.seconds * 6) / 60)));
      out += r.out;
      if (!(ok = r.ok)) break;
    }
  } catch (e) {
    ok = false;
    out += `\n${e.message}`;
  } finally {
    for (const o of Object.values(open)) o.end();
  }
  const file = path.join(DIR, 'last', check.name.replace(/\W+/g, '-') + '.txt');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  const red = out.split('\n').filter((l) => /^(FAIL|not ok|RED)\b/.test(l.trim()));
  return ended({ ok, out, file, ...(ok ? {} : { red: red.slice(0, 20).map((l) => l.trim().slice(0, 200)) }) });
}

// light ones side by side, those that want the whole computer (alone) and those with a browser one after the other
export async function many(list, tell, opt) {
  const results = new Map(),
    heavy = (c) => c.alone || (c.needs || []).some((n) => n !== 'python' && n !== 'site'),
    light = list.filter((c) => !heavy(c)),
    one = async (c) => {
      const r = await run(c, opt);
      results.set(c.name, r);
      await tell(c, r);
    };
  await Promise.all(
    Array.from({ length: Math.max(2, Math.min(6, os.cpus().length - 2)) }, async () => {
      while (light.length) await one(light.shift());
    }),
  );
  for (const c of list.filter(heavy)) await one(c);
  return results;
}
