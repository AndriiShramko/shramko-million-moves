// Headless check of the built site, served by tools/serve.py (real CSP, API stub).
// node tools/check.mjs [base] [shotsDir]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const SHOTS = process.argv[3] || '../work/shots';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync(SHOTS, { recursive: true });
// the articles, as the sitemap names them: a new one is looked at without a word here
const ARTICLES = [...(await (await fetch(BASE + '/sitemap.xml')).text()).matchAll(/<loc>https?:\/\/[^/]+(\/\w\w\/(?:articles|artykuly)\/[^<]*)<\/loc>/g)].map((m) => m[1]);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); if (!cond) console.log(`FAIL ${name} ${info}`); };
const tap = async (pg, sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(60); await pg.click(sel); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// pages that do not depend on each other are looked at side by side, four at a time
const each = async (list, f, n = 4) => { const rest = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (rest.length) await f(rest.shift()); })); };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 40000, args: ['--no-first-run'] });
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions(BASE, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const problems = [];
// Against a real address the forms and events never leave this browser: it gives the same answers as
// tools/serve.py, so a check never makes a real report, a real lead or a counted visit.
const LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(new URL(BASE).hostname);
const ANSWERS = { '/api/e': null, '/api/world/came': null, '/api/world/here': null, '/api/report': { ok: true, id: 'R-20261216-0001', diagnostics: true, delivered: true }, '/api/lead': { ok: true, id: 'L-20261216-abcd1234', delivered: true } };
async function answerHere(p) {
    await p.setRequestInterception(true);
    p.on('request', (r) => {
        if (r.isInterceptResolutionHandled()) return;
        const path = new URL(r.url()).pathname;
        if (r.method() === 'GET' || r.method() === 'HEAD') return r.continue();
        if (!(path in ANSWERS)) { problems.push(`a ${r.method()} to ${path} was stopped: the check sends nothing to a real address`); return r.abort(); }
        const body = ANSWERS[path];
        return body ? r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }) : r.respond({ status: 204 });
    });
}
async function open(path, width, opts = {}) {
    const p = await browser.newPage();
    await p.setViewport({ width, height: opts.height || (width < 500 ? 844 : 900), deviceScaleFactor: opts.dpr || 1, isMobile: width < 500, hasTouch: width < 500 });
    if (opts.reduce) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    p.on('console', (m) => { if (opts.allow404 && /status of 404/.test(m.text())) return; if (m.type() === 'error' || /Content.Security.Policy|Refused to/i.test(m.text())) problems.push(`${path}@${width}: ${m.text()}`); });
    p.on('pageerror', (e) => problems.push(`${path}@${width}: pageerror ${e.message}`));
    p.on('requestfailed', (r) => { if (!r.url().includes('/api/')) problems.push(`${path}@${width}: failed ${r.url()}`); });
    p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/') && !opts.allow404) problems.push(`${path}@${width}: ${r.status()} ${r.url()}`); });
    if (!LOCAL) await answerHere(p);
    await p.goto(BASE + path, { waitUntil: 'networkidle0' });
    return p;
}

// ---------- screenshots (one page at a time: Chrome does not draw a page that stands behind another) ----------
await each([1440, 390], async (w) => {
    const p = await open('/en/', w, { dpr: w < 500 ? 2 : 1 });
    await sleep(800);
    await p.screenshot({ path: `${SHOTS}/home-${w}-first.png` });
    await p.screenshot({ path: `${SHOTS}/home-${w}-full.png`, fullPage: true });
    await p.goto(BASE + '/en/fpv/', { waitUntil: 'networkidle0' });
    await sleep(800);
    await p.screenshot({ path: `${SHOTS}/fpv-${w}-full.png`, fullPage: true });
    await p.close();
}, 1);

// ---------- no horizontal scroll at 360 ----------
await each(['/en/', '/en/privacy/', '/en/support/', '/es/support/', '/pl/support/', '/ru/support/', '/es/', '/pl/', '/ru/', '/en/fpv/', '/es/fpv/', '/pl/fpv/', '/ru/fpv/', '/en/investors/', '/es/investors/', '/pl/investors/', '/ru/investors/', ...ARTICLES, '/nothing-here'], async (path) => {
    const p = await open(path, 360, { allow404: path === '/nothing-here' });
    await sleep(300);
    const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(`no horizontal scroll at 360: ${path}`, sw <= cw, `${sw} > ${cw}`);
    await p.close();
});

// ---------- every language says the same things ----------
await each(['en', 'es', 'pl', 'ru'], async (lang) => {
    const q = await open(`/${lang}/`, 1200);
    const [hl, sections, pics, worldLinks] = await q.evaluate(() => [document.documentElement.lang, [...document.querySelectorAll('main section[id]')].map((e) => e.id).join(','), document.querySelectorAll('main picture').length, [...document.querySelectorAll('a[href]')].filter((a) => a.getAttribute('href').startsWith('/world/')).length]);
    ok(`/${lang}/ has its language`, hl === lang, hl);
    ok(`/${lang}/ has all sections`, sections === 'top,fly,start,problems,code,people', sections);
    ok(`/${lang}/ has the pictures of the world`, pics >= 3, String(pics));
    ok(`/${lang}/ opens the world`, worldLinks >= 2, String(worldLinks));
    for (const w of [1101, 1281]) { await q.setViewport({ width: w, height: 700 }); const h = await q.evaluate(() => { const t = document.querySelector('.top'); return { h: Math.round(t.getBoundingClientRect().height), over: t.scrollWidth - t.clientWidth, links: [...document.querySelectorAll('.nav a')].filter((e) => e.offsetParent).length }; }); ok(`/${lang}/ the menu stands on one line at ${w}`, h.h < 74 && h.over <= 0 && h.links >= 5, JSON.stringify(h)); }
    await q.setViewport({ width: 1200, height: 900 });
    if (LOCAL) ok(`/${lang}/ shows who waits for help and the news, as text`, await q.evaluate(() => { const [a, b] = ['open', 'news'].map((n) => document.querySelectorAll(`#${n}-rows li`)); return a.length === 2 && b.length === 1 && a[1].textContent.includes('<img src=x') && !document.querySelector('main ul img[src="x"]'); }));
    ok(`/${lang}/ speaks to an AI that reads it for somebody`, await q.$eval('#ai', (e) => getComputedStyle(e).display !== 'none' && e.innerText.length > 600 && !/\{site\}|`/.test(e.innerText)));
    // three people come here, on a phone first: who flies, who has an AI, who has a real problem. Each has one card and one button before any scrolling.
    await q.setViewport({ width: 390, height: 844 });
    const three = await q.$$eval('.trio li', (l) => l.map((e) => ({ go: [...e.querySelectorAll('a, button')].map((b) => b.getAttribute('href')).join(' '), under: Math.round(e.getBoundingClientRect().bottom) })));
    ok(`/${lang}/ gives each of the three people one button on the first screen of a phone`, three.length === 3 && three[0].go.startsWith('/world/?fly=1') && three[1].go.startsWith('/world/') && three[2].go === '#problems' && three[2].under <= 844, JSON.stringify(three));
    await q.setViewport({ width: 1200, height: 900 });
    await tap(q, '#problems [data-fb]');
    ok(`/${lang}/ takes a problem of a person without an AI`, await q.evaluate(() => document.querySelector('#fb').open && !document.querySelector('.fb-coop').hidden && document.querySelector('input[name=role]:checked')?.value === 'goal-owner' && document.querySelector('.tabs').hidden && document.querySelector('#fb-title').textContent === document.querySelector('#problems [data-fb]').textContent && document.activeElement.id === 'fb-lead-message'));
    await q.goto(`${BASE}/${lang}/fpv/`, { waitUntil: 'networkidle0' });
    const f = await q.evaluate(() => ({ lang: document.documentElement.lang, sections: [...document.querySelectorAll('main section[id]')].map((e) => e.id).join(','), fly: [...document.querySelectorAll('a[href^="/world/?fly=1"]')].map((a) => a.getAttribute('href')) }));
    ok(`/${lang}/fpv/ is whole`, f.lang === lang && f.sections === 'top,radios,yours,test', JSON.stringify(f));
    await tap(q, '#test [data-fb]'); await tap(q, '#fb-send'); await sleep(100);
    ok(`/${lang}/fpv/ asks for the radio, and the first words alone are no message`, await q.evaluate(() => document.querySelector('#fb-message').value.includes('\n') && document.querySelector('#fb .form-status').textContent === JSON.parse(document.querySelector('#mm-data').textContent).feedback.empty));
    ok(`/${lang}/fpv/ takes off in its language`, f.fly.length >= 2 && f.fly.every((h) => h === (lang === 'en' ? '/world/?fly=1' : `/world/?fly=1&lang=${lang}`)), f.fly.join(' '));
    // the page for investors: five parts, a source at each number of others, and a picture that a person can stop
    await q.goto(`${BASE}/${lang}/investors/`, { waitUntil: 'networkidle0' });
    const inv = await q.evaluate(() => ({ sections: [...document.querySelectorAll('main section[id]')].map((e) => e.id).join(','), sources: document.querySelectorAll('.proofs li a[href^="https://"]').length, proofs: document.querySelectorAll('.proofs li').length, og: document.querySelector('meta[property="og:image"]').content, not: document.querySelectorAll('.no li').length }));
    ok(`/${lang}/investors/ is whole`, inv.sections === 'top,why,different,today,next' && inv.proofs === 3 && inv.sources === 3 && inv.not >= 3 && inv.og.endsWith(`/og-investors-${lang}.png`), JSON.stringify(inv));
    await q.waitForSelector('.stage-box.goes', { timeout: 4000 }).catch(() => {});
    const moves = await q.$eval('.stage-box', (e) => e.classList.contains('goes')); await tap(q, '.s-play');
    const step = await q.$eval('#stage', (e) => e.dataset.step); await sleep(5000);
    ok(`/${lang}/investors/ moves by itself and stands still after one press`, moves && await q.$eval('.stage-box', (e) => !e.classList.contains('goes')) && step === await q.$eval('#stage', (e) => e.dataset.step), `moves ${moves}`);
    for (const n of ['1', '2', '3', '4']) { await tap(q, `[data-go="${n}"]`); ok(`/${lang}/investors/ shows step ${n} by a press`, await q.$eval('#stage', (e) => e.dataset.step) === n && await q.$eval('[aria-current="step"]', (e) => e.dataset.go) === n); }
    await q.close();
    const calm = await open(`/${lang}/investors/`, 390, { reduce: true }); await sleep(600);
    ok(`/${lang}/investors/ does not move for a person who asked for less movement`, await calm.evaluate(() => !document.querySelector('.stage-box').classList.contains('goes') && document.querySelector('#stage').dataset.step === '3'));
    await calm.close();
});

// ---------- home: the page itself ----------
const p = await open('/en/', 1440);
const posts = [];
p.on('request', (r) => { if (r.method() === 'POST') posts.push({ url: r.url(), body: r.postData() }); });
await p.reload({ waitUntil: 'networkidle0' });
await sleep(1200);
const words = await p.evaluate(() => document.body.innerText);
for (const gone of ['eight ideas', 'goal card', 'Find me', 'theory']) ok(`no old words: ${gone}`, !words.toLowerCase().includes(gone.toLowerCase()));
const broken = await p.$$eval('img', async (els) => { for (const e of els) { e.loading = 'eager'; e.scrollIntoView(); } await new Promise((r) => setTimeout(r, 1500)); return els.filter((e) => !e.complete || !e.naturalWidth).map((e) => e.currentSrc || e.src); });
ok('every picture loads', broken.length === 0, broken.join(' '));

// feedback dialog
ok('dialog closed is hidden', await p.$eval('#fb', (d) => getComputedStyle(d).display === 'none'));
await tap(p, '.fb-open');
ok('dialog opens', await p.$eval('#fb', (d) => d.open));
await tap(p, '#fb-send'); await sleep(100);
ok('empty message refused', /few words/.test(await p.$eval('#fb .form-status', (e) => e.textContent)));
await p.type('#fb-message', 'The map did not move on my phone.');
await tap(p, 'input[name=diag]');
await tap(p, '#fb-send'); await sleep(3600);
ok('bug report number shown', /R-20261216-0001/.test(await p.$eval('#fb .form-status', (e) => e.textContent)));
await tap(p, '.tab:nth-of-type(3)');
ok('coop tab shows the lead form', await p.$eval('.fb-coop', (e) => !e.hidden && getComputedStyle(e).display !== 'none'));
ok('diag list hidden on coop', await p.$eval('.fb-diag', (e) => e.closest('[hidden]') !== null || getComputedStyle(e).display === 'none'));
await tap(p, '#fb-send'); await sleep(100);
ok('lead asks for missing fields', /To send, add/.test(await p.$eval('#fb .form-status', (e) => e.textContent)));
await tap(p, '.chip'); await p.type('#fb-email', 'test@example.org'); await tap(p, 'input[name=consent]');
await tap(p, '#fb-send'); await sleep(3300);
ok('lead sent', /reply to your e-mail/.test(await p.$eval('#fb .form-status', (e) => e.textContent)));
await p.keyboard.press('Escape');
ok('Escape closes dialog', await p.$eval('#fb', (d) => !d.open));

// events
const ev = posts.filter((x) => x.url.endsWith('/api/e')).map((x) => JSON.parse(x.body).e);
for (const e of ['page_view', 'feedback_open']) ok(`event ${e} sent`, ev.includes(e));

// hidden really hidden, outside links in a new tab, targets
const hid = await p.$$eval('[hidden]', (els) => els.filter((e) => getComputedStyle(e).display !== 'none').length);
ok('[hidden] elements are not displayed', hid === 0, String(hid));
const ext = await p.$$eval('a[href^="http"], a[href^="mailto"]', (as) => as.filter((a) => a.target !== '_blank').map((a) => a.href));
ok('outside links open in a new tab', ext.length === 0, ext.join(' '));
const small = await p.$$eval('a, button, summary, input[type=checkbox], input[type=radio]', (els) => els.filter((e) => {
    if (e.closest('[hidden], dialog:not([open]), .hp, .sr-only')) return false;
    if (e.matches('input')) e = e.closest('label') || e;
    const r = e.getBoundingClientRect();
    if (!r.width) return false;
    const inline = e.matches('p a, dd a, li a, span a, p .link-btn, p .mm-switch') && !e.classList.contains('btn');
    return !inline && (r.height < 43.5 || r.width < 24);
}).map((e) => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height)));
ok('control targets at least 44 px high (inline text links excepted)', small.length === 0, small.slice(0, 8).join(' '));

// in-page anchors and file links
const hrefs = await p.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
const anchors = hrefs.filter((h) => h.startsWith('#'));
for (const h of anchors) ok(`anchor ${h}`, h === '#' ? false : await p.$(h) !== null);
await p.close();

const internal = new Set();
await each(['/en/', '/en/privacy/', '/en/support/', '/es/support/', '/pl/support/', '/ru/support/', '/es/', '/pl/', '/ru/', '/en/fpv/', '/es/fpv/', '/pl/fpv/', '/ru/fpv/', '/en/investors/', '/es/investors/', '/pl/investors/', '/ru/investors/', ...ARTICLES, '/404.html'], async (path) => {
    const q = await open(path, 1200, { allow404: true });
    for (const h of await q.$$eval('a[href], link[href], script[src], img[src], source[srcset]', (els) => els.map((e) => e.getAttribute('href') || e.getAttribute('src') || e.getAttribute('srcset').split(' ')[0]))) {
        if (h.startsWith('/')) internal.add(h.split('#')[0]);
        if (h.startsWith(path) && h.includes('#') || (h.startsWith('#') && h.length > 1)) {
            const id = h.split('#')[1];
            if (h.startsWith('#') || h.split('#')[0] === path) ok(`anchor ${path}${h}`, await q.$(`[id="${id}"]`) !== null);
        }
    }
    await q.close();
});
for (const extra of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/og.png', '/favicon.svg', '/icon-512.png', '/en/support/index.md', '/release.json', '/en/index.md', '/en/fpv/index.md', '/en/investors/index.md', '/og-investors-en.png', '/og-investors-es.png', '/og-investors-pl.png', '/og-investors-ru.png', '/en/privacy/index.md', '/.well-known/ai-catalog.json', '/.well-known/api-catalog', '/.well-known/agent-skills/index.json']) internal.add(extra);
for (const h of internal) {
    if (h.startsWith('/world/')) continue; // the living world is its own server (living/), deploy/world.sh checks it
    const r = await fetch(BASE + h);
    ok(`file ${h}`, r.status === 200, String(r.status));
}

// weight of the home page without the photo
const wp = await browser.newPage();
if (!LOCAL) await answerHere(wp);
let bytes = 0;
wp.on('response', async (r) => { if (r.url().includes('/img/') || r.url().includes('/api/')) return; try { bytes += (await r.buffer()).length; } catch { /* redirect */ } });
await wp.setViewport({ width: 1440, height: 900 });
await wp.goto(BASE + '/en/', { waitUntil: 'networkidle0' });
await sleep(500);
bytes = await wp.evaluate(() => { const nav = performance.getEntriesByType('navigation')[0]; return nav.decodedBodySize + performance.getEntriesByType('resource').filter((r) => !r.name.includes('/img/') && !r.name.includes('/api/')).reduce((a, r) => a + r.decodedBodySize, 0); });
const cls = await wp.evaluate(() => new Promise((res) => { let s = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) s += e.value; }).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => res(s), 500); }));
ok('home page under 350 KB without the photo (uncompressed)', bytes < 350 * 1024, `${bytes} B`);
ok('layout shift below 0.05', cls < 0.05, cls.toFixed(4));
console.log(`home bytes ${bytes}, CLS ${cls.toFixed(4)}`);
await wp.close();

// ---------- the articles: four languages that know each other, one author, words for machines equal to those for people ----------
ok('there are articles in four languages', ARTICLES.length >= 8 && ARTICLES.length % 4 === 0, String(ARTICLES.length));
await each(ARTICLES, async (path) => {
    const q = await open(path, 1200), r = await q.evaluate(() => ({
        h1: document.querySelectorAll('h1').length, text: document.querySelector('main').innerText.replace(/\s+/g, ' '), canonical: document.querySelector('link[rel=canonical]').href, og: document.querySelector('meta[property="og:image"]').content,
        alt: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((e) => new URL(e.href).pathname), md: new URL(document.querySelector('link[type="text/markdown"]').href).pathname, lang: [...document.querySelectorAll('.top-lang a')].map((e) => e.getAttribute('href')),
        data: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'] }));
    ok(`${path}: one title, its own address`, r.h1 === 1 && new URL(r.canonical).pathname === path, `${r.h1} ${r.canonical}`);
    ok(`${path}: knows its four languages`, r.alt.length === 5 && r.alt.every((a) => ARTICLES.includes(a)) && r.lang.every((a) => ARTICLES.includes(a)), r.alt.join(' '));
    for (const f of [r.md, new URL(r.og).pathname]) ok(`${path}: ${f} is there`, (await fetch(BASE + f)).status === 200);
    ok(`${path}: the author is the one of all his sites`, r.data.some((x) => x['@type'] === 'Person' && x['@id'] === 'https://shramko.flyreelstudio.eu/#andrii'));
    for (const x of (r.data.find((y) => y['@type'] === 'FAQPage') || { mainEntity: [] }).mainEntity) ok(`${path}: "${x.name}" is answered to people as to machines`, r.text.includes(x.name) && r.text.includes(x.acceptedAnswer.text));
    await q.close();
});

ok('no console errors or CSP violations', problems.length === 0, problems.slice(0, 10).join('\n'));
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`checks: ${pass} passed, ${results.length - pass} failed`);
process.exit(results.length === pass ? 0 : 1);
