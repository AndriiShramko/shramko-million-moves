// Every language of the running site at phone and desktop width: no errors, no sideways scroll,
// nothing cut off in buttons. Usage: node tools/check-live.mjs [base] [shotsDir]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const BASE = process.argv[2] || 'https://moves.flyreelstudio.eu';
const SHOTS = process.argv[3] || '../work/shots/live';
mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let bad = 0;
const jobs = [];
for (const lang of ['en', 'es', 'pl', 'ru']) for (const [w, h] of [[360, 780], [768, 1024], [1440, 900]]) for (const page of ['', 'fpv/', 'investors/', 'support/', 'privacy/']) jobs.push([lang, w, h, page]);
for (const m of (await (await fetch(`${BASE}/sitemap.xml`)).text()).matchAll(/<loc>https?:\/\/[^/]+\/(\w\w)\/((?:articles|artykuly)\/[^<]*)<\/loc>/g)) for (const [w, h] of [[360, 780], [768, 1024], [1440, 900]]) jobs.push([m[1], w, h, m[2]]);
const all = jobs.length;
async function look(b, [lang, w, h, page]) {
  const p = await b.newPage(); const errs = [];
  await p.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
  await p.setRequestInterception(true); // do not count our own visits
  p.on('request', (r) => (/\/api\/(e|world\/came)$/.test(r.url()) ? r.respond({ status: 204 }) : r.method() === 'GET' ? r.continue() : r.abort()));
  await p.goto(`${BASE}/${lang}/${page}`, { waitUntil: 'networkidle0' });
  const r = await p.evaluate(() => ({
    lang: document.documentElement.lang, noindex: !!document.querySelector('meta[name=robots][content*=noindex]'),
    wide: document.documentElement.scrollWidth - innerWidth, canonical: document.querySelector('link[rel=canonical]')?.href,
    cut: [...document.querySelectorAll('button,a.btn,.btn')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent.trim().slice(0, 40)),
    out: [...document.querySelectorAll('h1,h2,h3,p,li,button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && e.offsetParent && (q.right > innerWidth + 1 || q.left < -1); }).slice(0, 3).map((e) => e.textContent.trim().slice(0, 40)),
  }));
  const problems = [...errs, ...(r.lang !== lang ? [`lang=${r.lang}`] : []), ...(r.noindex ? ['noindex'] : []), ...(r.wide > 0 ? [`wider by ${r.wide}px`] : []), ...r.cut.map((x) => `cut: ${x}`), ...r.out.map((x) => `outside: ${x}`)];
  if (problems.length) { bad++; console.log(`FAIL ${lang}/${page} @${w}: ${problems.join(' | ')}`); }
  if (!page && w !== 768) { await new Promise((r2) => setTimeout(r2, 5000)); await p.screenshot({ path: `${SHOTS}/${lang}-${w}.png` }); }
  await p.close();
}
// two browsers side by side: pages of one browser wait for each other, as only the front one is drawn
await Promise.all([1, 2].map(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true });
  while (jobs.length) { const j = jobs.shift(); try { await look(b, j); } catch (e) { bad++; console.log(`FAIL ${j[0]}/${j[3]} @${j[1]}: ${e.message}`); } }
  await b.close();
}));
console.log(bad ? `${bad} of ${all} pages with problems` : `all ${all} pages OK`);
process.exit(bad ? 1 : 0);
