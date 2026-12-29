// What the checks in a real browser share: the browser, people with their own cookie, made-up hands, and one line for each thing that was looked at.
//   node living/tools/browser/<check>.mjs <address of a world> [folder for pictures]
// On an address that is not of this computer nobody is made: only guests look at the running game.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const puppeteer = createRequire(new URL('../../../site/package.json', import.meta.url))('puppeteer-core');
export const base = (process.argv[2] || '').replace(/\/$/, ''),
  shots = process.argv[3] || '',
  ours = /^https?:\/\/(localhost|127\.)/.test(base);
if (!base) {
  console.error(`node ${path.basename(process.argv[1])} <address of a world> [folder for pictures]`);
  process.exit(2);
}
if (shots) fs.mkdirSync(shots, { recursive: true });

export const PC = { width: 1280, height: 720, deviceScaleFactor: 1 },
  PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// no key of a player in what is printed
export const hide = (s) =>
  String(s)
    .replace(/(play|w|mcp)\/[\w-]{8,}/g, '$1/<key>')
    .replace(/#[\w-]{8,}/g, '#<key>');

// Three things are looked at side by side, each row of them in a browser of its own: of one browser only the front page is drawn
const SIDE = Number(process.env.SIDE) || 3,
  row = new AsyncLocalStorage(),
  launch = (args = []) =>
    puppeteer.launch({
      executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless: true,
      defaultViewport: null,
      args: [
        // NO_GPU=1: a Windows without a graphics card, where the processor draws
        ...(process.platform === 'win32' && !process.env.NO_GPU
          ? ['--use-angle=d3d11', '--enable-gpu']
          : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
        '--ignore-gpu-blocklist',
        '--mute-audio',
        '--no-first-run',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
        ...args,
      ],
    });
let extra = [];
// words for Chrome that a check needs, before the first see()
export const chromeWith = (...args) => (extra = args);
const browser = async () => (row.getStore().chrome ||= await launch(extra));

// a person as their AI makes them: { key, cookie }. Only in a world of this computer
export async function player(name) {
  if (!ours) throw new Error('nobody is made on the running game');
  const r = await fetch(base + '/api/world/invite', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: base },
      body: '{}',
    }),
    { key } = await r.json(),
    who = { key, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
  await ai(who, 'start', 'name=' + name);
  await ai(who, 'start');
  return who;
}
// one word of the AI of a player: make, look, remove ... ; the answer as the AI reads it
export const ai = async (who, word, body = '') =>
  (
    await fetch(`${base}/w/${who.key}/${word}`, {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  ).text();

// a page of the world, ready to be used. Everything that goes wrong in it makes the check red. Two answers are no fault: a world of this computer has
// no stat.js (it belongs to the site), and a guest who asks who they are hears 404
const fine = (text) => (ours && /\/stat\.js/.test(text)) || /^404 .*\/api\/world\/me$/.test(text);
// apart: in a browser of its own, for people who are there at the same time: a page behind another one stands still, and its driver loses the seat
// forgive: a fault that the check itself makes, a line that is cut on purpose
export async function open(who, view, { init, lang = 'en', at = '/world/', apart = false, forgive = null } = {}) {
  const own = apart && (await launch(extra)),
    c = own ? own.defaultBrowserContext() : await (await browser()).createBrowserContext(),
    p = await c.newPage(),
    errors = { push: (e) => fine(e) || (forgive && forgive.test(e)) || row.getStore().errors.push(e) };
  if (own) {
    p.apart = own;
    row.getStore().more.add(own);
  }
  row.getStore().pages.push(p);
  await p.setViewport(view);
  await p.setExtraHTTPHeaders({ 'accept-language': lang });
  await p.evaluateOnNewDocument((l) => {
    for (const [k, v] of [
      ['language', l],
      ['languages', [l]],
    ])
      Object.defineProperty(navigator, k, { get: () => v });
  }, lang);
  if (init) await p.evaluateOnNewDocument(init);
  if (who) {
    const [name, value] = who.cookie.split('=');
    await c.setCookie({ name, value, domain: new URL(base).hostname, path: '/', httpOnly: true, sameSite: 'Lax' });
  }
  // the looks of a check are no visits of people
  if (!ours) {
    await p.setRequestInterception(true);
    p.on('request', (r) => (/\/api\/(e|world\/came)$/.test(r.url()) ? r.respond({ status: 204 }) : r.continue()));
  }
  p.on('pageerror', (e) => errors.push('page: ' + hide(e.stack || e).slice(0, 400)));
  p.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !/Failed to load resource/.test(m.text()) &&
      errors.push('console: ' + hide(m.text()).slice(0, 300)),
  );
  p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${hide(r.url().split('?')[0])}`));
  p.on(
    'requestfailed',
    (r) =>
      !/ERR_ABORTED/.test(r.failure()?.errorText) &&
      errors.push(`${r.failure()?.errorText} ${hide(r.url().split('?')[0])}`),
  );
  await p.goto(base + at, { waitUntil: 'load' });
  await until(
    p,
    () => !!(window.__mm && window.__mm.F && document.getElementById('labels')),
    'the world did not come up',
    30,
  );
  await wait(1500);
  return p;
}
export const shut = (p) => (p.apart ? p.apart.close() : p.browserContext().close());

// waits for something of the page to become true
export async function until(p, f, or, seconds = 10, ...args) {
  for (let i = 0; i < seconds * 5; i++) {
    if (await p.evaluate(f, ...args)) return;
    await wait(200);
  }
  throw new Error(or);
}
export const shot = async (p, name) => {
  const buf = await p.screenshot({ type: 'jpeg', quality: 80 });
  if (shots) fs.writeFileSync(path.join(shots, name + '.jpg'), buf);
  return buf.length;
};
// what a person can read in a part of the page; nothing when it is not to be seen
export const text = (p, q) =>
  p.evaluate((q) => {
    const e = document.querySelector(q);
    return e && e.getClientRects().length ? e.innerText.replace(/\s*\n\s*/g, ' | ') : '';
  }, q);
// presses a button by its words, as a person finds it. dog: only in this part of the page
export const press = async (p, words, inside = 'body') => {
  const names = [words].flat(),
    e = await p.evaluate(
      (names, inside) => {
        const all = [...document.querySelectorAll(inside + ' button')].filter((b) => b.getClientRects().length),
          b = names.map((n) => all.find((b) => b.textContent.trim() === n)).find(Boolean);
        if (b) b.click();
        return b ? '' : all.map((b) => b.textContent.trim()).join(' | ');
      },
      names,
      inside,
    );
  if (e) throw new Error(`there is no button "${names.join('" or "')}", only: ${e.slice(0, 300)}`);
};
export const key = async (p, k, ms = 80) => {
  await p.keyboard.down(k);
  await wait(ms);
  await p.keyboard.up(k);
};
// fingers, each a point [x, y]: put(a, b), move(a, b), lift()
export async function finger(p) {
  const c = await p.createCDPSession(),
    send =
      (type) =>
      (...points) =>
        c.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  return { put: send('touchStart'), move: send('touchMove'), lift: () => send('touchEnd')() };
}

export const words = JSON.parse(fs.readFileSync(new URL('../../client/lang/en.json', import.meta.url), 'utf8'));

// one thing that is looked at. done() goes through all of them, and whatever goes wrong in a page makes it red
const list = [],
  only = process.argv.slice(4);
export const see = (name, f) => (!only.length || only.some((o) => name.includes(o))) && list.push([name, f]);
export async function done() {
  let red = 0;
  const work = async () => {
    const mine = { chrome: null, errors: [], more: new Set(), pages: [] };
    await row.run(mine, async () => {
      while (list.length) {
        const [name, f] = list.shift(),
          t = Date.now();
        mine.errors = [];
        mine.pages = [];
        try {
          await f();
          if (mine.errors.length) throw new Error([...new Set(mine.errors)].slice(0, 6).join('\n      '));
          console.log(`ok   ${name} ${Date.now() - t} ms`);
        } catch (e) {
          red++;
          console.log(`FAIL ${name}\n      ${hide((e && e.message) || e).slice(0, 900)}`);
          for (const e of [...new Set(mine.errors)].slice(0, 6)) console.log('      ' + e);
          // what stood on the page when it went wrong
          for (const [i, p] of mine.pages.entries())
            if (shots && !p.isClosed()) {
              const file = `red-${name.replace(/\W+/g, '-').slice(0, 60)}-${i + 1}`;
              if (await shot(p, file).catch(() => 0)) console.log(`      picture: ${path.join(shots, file)}.jpg`);
            }
        }
        for (const b of mine.more) await b.close().catch(() => {});
        mine.more.clear();
      }
    });
    if (mine.chrome) await mine.chrome.close();
  };
  await Promise.all(Array.from({ length: SIDE }, work));
  console.log(red ? `${red} FAILED` : 'all well');
  process.exit(red ? 1 : 0);
}
export function must(yes, or) {
  if (!yes) throw new Error(or);
}
