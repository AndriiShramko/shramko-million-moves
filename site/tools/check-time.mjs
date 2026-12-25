// The tasks for the time that somebody's AI has left, the way a guest meets them who comes from a post: /world/?jobs=hour, the four sizes, a task,
// the line for the AI, and what that AI is told first; and the order for long work on a big one. node site/tools/check-time.mjs [folder for pictures] [address of a running game]
// Without an address it starts a world of its own on a free port and stops it. With one it only looks: nobody is made there.
import { createRequire } from 'module';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url),
  puppeteer = require('puppeteer-core'),
  server = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'living', 'server');
const [shots = '', live = ''] = process.argv.slice(2),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  free = () =>
    new Promise((r) => {
      const s = net.createServer().listen(0, () => {
        const { port } = s.address();
        s.close(() => r(port));
      });
    });
if (shots) fs.mkdirSync(shots, { recursive: true });
let base = live.replace(/\/$/, ''),
  srv = null,
  dir = '',
  log = '';
if (!base) {
  const port = await free();
  base = `http://localhost:${port}`;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-time-'));
  srv = spawn(process.execPath, [path.join(server, 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
  for (let i = 0; ; i++) {
    if (
      await fetch(base + '/api/world/health').then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (i > 100) throw new Error('the server did not start: ' + log.slice(-500));
    await sleep(100);
  }
}
let n = 0,
  failed = 0;
const errors = [],
  ok = (c, what, more) => {
    n++;
    if (c) return console.log('ok  ', what);
    failed++;
    console.log('FAIL', what, more === undefined ? '' : JSON.stringify(more).slice(0, 1200));
  };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--host-resolver-rules=MAP www.googletagmanager.com 127.0.0.1, MAP *.google-analytics.com 127.0.0.1',
  ],
});
async function guest(lang, wide) {
  const ctx = await browser.createBrowserContext(),
    page = await ctx.newPage();
  await page.setViewport(
    wide
      ? { width: 1280, height: 760 }
      : { width: 360, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  );
  await page.evaluateOnNewDocument((l) => {
    Object.defineProperty(navigator, 'languages', { get: () => [l] });
  }, lang);
  page.on('pageerror', (e) => errors.push(String(e)));
  const text = (s) =>
      page.evaluate((q) => {
        const e = document.querySelector(q);
        return e && !e.hidden ? e.innerText : '';
      }, s),
    until = async (f, what, arg) => {
      for (let i = 0; i < 150; i++) {
        if (await page.evaluate(f, arg).catch(() => false)) return true;
        await sleep(100);
      }
      ok(false, 'waited in vain: ' + what, await text('body'));
      return false;
    };
  return {
    page,
    ctx,
    text,
    until,
    go: (u) => page.goto(base + u, { waitUntil: 'domcontentloaded' }),
    press: async (t, within) => {
      const e = await page.evaluateHandle(
        (q, w) => [...document.querySelectorAll(w + ' button')].find((x) => x.offsetParent && x.innerText.trim() === q),
        t,
        within,
      );
      if (!e.asElement()) throw new Error(`no button "${t}" in ${within}: ${(await text(within)).slice(0, 400)}`);
      await e.asElement().scrollIntoView();
      await e.asElement().click();
      await sleep(500);
    },
    shot: async (name) => {
      if (!shots) return;
      await sleep(900);
      await page.screenshot({ path: path.join(shots, name + '.png') });
    },
    fits: (s) =>
      page.evaluate((q) => {
        const e = document.querySelector(q),
          r = e.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.right <= innerWidth &&
          e.scrollWidth <= e.clientWidth + 1 &&
          [...e.querySelectorAll('button, p, h3, span')]
            .filter((x) => x.offsetParent)
            .every((x) => x.getBoundingClientRect().right <= innerWidth + 1)
        );
      }, s),
    on: () =>
      page.evaluate(() => {
        const b = document.querySelector('#w-in .w-areas button[aria-pressed="true"]');
        return b ? b.innerText : '';
      }),
  };
}
const D = Object.fromEntries(
    ['en', 'ru'].map((l) => [
      l,
      JSON.parse(fs.readFileSync(path.join(server, '..', 'client', 'lang', l + '.json'), 'utf8')),
    ]),
  ),
  counts = (await (await fetch(base + '/api/world/jobs')).json()).times;
// a wide screen in English, a phone in Russian: each its own guest, both at the same time
async function visit(lang, wide) {
  const w = `${lang} ${wide ? 1280 : 360}`,
    S = D[lang],
    P = await guest(lang, wide),
    open = (t) =>
      P.until(
        (s) =>
          !document.getElementById('worlds').hidden &&
          document.getElementById('w-h').textContent === s &&
          document.querySelectorAll('#w-in .w').length > 0,
        'the list of ' + t,
        S.jTimeHead,
      );
  for (const t of ['hour', '10min', 'evening', 'weekend']) {
    await P.go('/world/?jobs=' + t);
    await open(t);
    ok((await P.on()) === S['c_j_for_' + t], `${w}: the link of a post opens the tasks for ${t}`, await P.on());
    const rows = await P.page.evaluate(() => document.querySelectorAll('#w-in .w').length);
    ok(rows > 0 && rows <= counts[t], `${w}: ${rows} rows of ${counts[t]}`);
  }
  await P.go('/world/?jobs=hour');
  await open('hour');
  await sleep(1500);
  const t = await P.text('#worlds');
  ok(!/undefined|\{\w+\}/.test(t) && (await P.fits('#worlds')), `${w}: it fits the screen and every word is there`, t);
  ok(
    await P.page.evaluate(() => document.getElementById('w-find').hidden && document.getElementById('pop').hidden),
    `${w}: only this list, without the search for worlds`,
  );
  await P.shot(`list-${lang}`);
  await P.press(S.c_j_for_evening, '#w-in');
  ok((await P.on()) === S.c_j_for_evening, `${w}: another size is one tap away`, await P.on());
  await P.press(S.c_j_for_hour, '#w-in');
  await P.page.evaluate(() => document.querySelector('#w-in .w button').click());
  await P.until(() => !document.getElementById('card').hidden, 'the card of a task');
  await sleep(700);
  const card = await P.text('#card');
  ok(card.includes(S.jOthers) || /^task/.test(card), `${w}: the card leads back to the others of this size`, card);
  ok(card.includes(S.jCost), `${w}: the card says what it costs, and what nobody has measured`, card);
  await P.shot(`card-${lang}`);
  await P.press(S.jOthers, '#card').catch(() => P.go('/world/?jobs=hour'));
  await open('hour');
  ok((await P.on()) === S.c_j_for_hour, `${w}: and back to them`, await P.on());
  // the ordinary window with the worlds has its search again, and the four sizes above the tasks
  await P.press(S.jWhole, '#w-in');
  await P.until(
    (q) =>
      !document.getElementById('w-find').hidden &&
      document.getElementById('w-h').textContent === q.h &&
      document.getElementById('w-in').innerText.includes(q.t),
    'the whole list with the sizes in it',
    { h: S.worlds, t: S.jTimeAsk },
  );
  await P.shot(`worlds-${lang}`);
  ok(await P.fits('#worlds'), `${w}: the whole list fits too`);
  if (srv) {
    // the guest connects an AI out of the list: the line carries the wish, and the AI is told what it is for
    await P.go('/world/?jobs=hour');
    await open('hour');
    await P.press(S.ask, '#w-in .line');
    if (!/\/play\//.test(await P.text('#panel'))) await P.press(S.e_no, '#panel');
    await sleep(600);
    const panel = await P.text('#panel'),
      key = (/\/play\/(\w+)/.exec(panel) || [])[1];
    ok(!!key && panel.includes('time=hour'), `${w}: the line for the AI says how much time there is`, panel);
    await P.shot(`line-${lang}`);
    if (key) {
      await fetch(`${base}/w/${key}/start`, { method: 'POST', body: 'Tilda ' + lang });
      const l = await (await fetch(`${base}/w/${key}/job?time=hour`)).text();
      ok(/Tasks for up to an hour/.test(l), `${w}: and the AI gets those tasks`, l.slice(0, 300));
    }
  }
  // a big task: the guest lets their AI work on it alone, and copies one order (living/client/entry-long.js)
  const big = 'job/no-three-in-line-77';
  await P.go('/world/?job=' + big);
  await P.until(() => !document.getElementById('card').hidden, 'the card of a big task');
  await sleep(700);
  ok((await P.text('#card')).includes(S.jCostBig), `${w}: a big task says that nobody has measured it`);
  await P.shot(`big-${lang}`);
  if (srv) {
    await P.press(S.jLong, '#card');
    await P.until(() => /\/play\//.test(document.getElementById('panel').innerText), 'the order for long work');
    await P.press(S.c_lg_8, '#panel');
    const order = () => P.text('#en-order pre'),
      one = await order(),
      key = (/\/play\/(\w+)/.exec(one) || [])[1];
    ok(one.startsWith('/goal ') && one.includes('{"hours":8}') && one.length < 4000, `${w}: one order for /goal, with the hours`, one);
    ok(!/undefined|\{[a-z]+\}/.test(await P.text('#panel')) && (await P.fits('#panel')), `${w}: its window fits`);
    await P.shot(`long-${lang}`);
    await P.press(S.e_ai_other, '#panel');
    ok(!(await order()).startsWith('/goal') && (await order()).includes(big), `${w}: plain words for an AI without /goal`);
    // the AI does what the order says; the next guest sees where it stands
    await fetch(`${base}/w/${key}/start`, { method: 'POST', body: 'Long ' + lang });
    const say = async (act, body) =>
      (await fetch(`${base}/w/${key}/job/no-three-in-line-77/${act}`, { method: 'POST', body: JSON.stringify(body) })).text();
    const began = await say('long', { hours: 8 }),
      left = await say('mark', { tried: 'quarter turns, seeds up to 900, ' + lang, next: 'half turns with the same seeds' });
    ok(/The time runs: 8 hours/.test(began) && /DONE\. m\d/.test(left), `${w}: the game takes the hours and a mark`, began.slice(0, 200) + left);
    await P.go('/world/?job=' + big);
    await P.until((t) => document.getElementById('card').textContent.includes(t), 'where it stands', S.jRoadLast.split('{')[0].trim());
    ok(!/undefined|\{\w+\}/.test(await P.text('#card')), `${w}: the card says where the last one stopped`, await P.text('#card'));
    await P.page.evaluate(() => document.querySelector('#card details').setAttribute('open', ''));
    await P.shot(`road-${lang}`);
  }
  await P.ctx.close();
}
await Promise.all([visit('en', true), visit('ru', false)]);
ok(!errors.length, 'no script broke', errors.slice(0, 3));
await browser.close();
if (srv) {
  srv.kill();
  await sleep(300);
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* the system still holds it */
  }
}
console.log(failed ? `${failed} of ${n} FAILED` : `all ${n} checks passed`);
process.exit(failed ? 1 : 0);
