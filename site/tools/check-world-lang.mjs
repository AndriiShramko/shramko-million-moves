// The world page picks its language as people expect: their choice first, then the browser's own list, then English.
// node site/tools/check-world-lang.mjs http://127.0.0.1:<port of a local world> (Chrome needed; the CHROME variable may name it)
import { createRequire } from 'module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const base = process.argv[2] || 'http://127.0.0.1:8095', host = new URL(base).hostname;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const cases = [
  { name: 'browser ru-RU, nothing chosen', langs: ['ru-RU', 'ru'], want: 'ru' },
  { name: 'browser de-DE (no German yet)', langs: ['de-DE', 'de'], want: 'en' },
  { name: 'browser uk-UA then ru', langs: ['uk-UA', 'uk', 'ru'], want: 'ru' },
  { name: 'browser en-GB then ru', langs: ['en-GB', 'en', 'ru'], want: 'en' },
  { name: 'chosen en on this page beats browser ru', langs: ['ru'], store: 'en', want: 'en' },
  { name: 'chosen en on the main site beats browser ru', langs: ['ru'], cookie: 'en', want: 'en' },
  { name: '?lang=ru beats browser en, and is kept', langs: ['en'], q: '?lang=ru', want: 'ru', kept: 'ru' },
];
let bad = 0;
for (const c of cases) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  await p.evaluateOnNewDocument((l) => { Object.defineProperty(navigator, 'languages', { get: () => l }); Object.defineProperty(navigator, 'language', { get: () => l[0] }); }, c.langs);
  if (c.cookie) await ctx.setCookie({ name: 'moves_lang', value: c.cookie, domain: host, path: '/' });
  if (c.store) { await p.goto(base + '/world/', { waitUntil: 'domcontentloaded' }); await p.evaluate((v) => localStorage.setItem('mm-lang', v), c.store); }
  await p.goto(base + '/world/' + (c.q || ''), { waitUntil: 'load' }); await p.waitForFunction(() => window.WORDS, { timeout: 15000 });
  const got = await p.evaluate(() => [document.documentElement.lang, localStorage.getItem('mm-lang'), (document.getElementById('lang') || {}).textContent]);
  const ok = got[0] === c.want && (!c.kept || got[1] === c.kept) && (c.store || c.q || got[1] === null);
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'BAD ', c.name, '->', got[0], '| kept:', got[1], '| button:', got[2]);
  await ctx.close();
}
await browser.close();
console.log(bad ? bad + ' BAD' : 'all ' + cases.length + ' right');
process.exit(bad ? 1 : 0);
