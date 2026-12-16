// Headless check of the built site, served by tools/serve.py (real CSP, API stub).
// node tools/check.mjs [base] [shotsDir]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const SHOTS = process.argv[3] || '../work/shots';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); if (!cond) console.log(`FAIL ${name} ${info}`); };
const tap = async (pg, sel) => { await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(60); await pg.click(sel); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions(BASE, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const problems = [];
async function open(path, width, opts = {}) {
    const p = await browser.newPage();
    await p.setViewport({ width, height: opts.height || (width < 500 ? 844 : 900), deviceScaleFactor: opts.dpr || 1, isMobile: width < 500, hasTouch: width < 500 });
    if (opts.reduce) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    p.on('console', (m) => { if (opts.allow404 && /status of 404/.test(m.text())) return; if (m.type() === 'error' || /Content.Security.Policy|Refused to/i.test(m.text())) problems.push(`${path}@${width}: ${m.text()}`); });
    p.on('pageerror', (e) => problems.push(`${path}@${width}: pageerror ${e.message}`));
    p.on('requestfailed', (r) => { if (!r.url().includes('/api/')) problems.push(`${path}@${width}: failed ${r.url()}`); });
    p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/') && !opts.allow404) problems.push(`${path}@${width}: ${r.status()} ${r.url()}`); });
    await p.goto(BASE + path, { waitUntil: 'networkidle0' });
    return p;
}

// ---------- screenshots ----------
for (const [path, name] of [['/en/', 'home'], ['/en/theory/', 'theory']]) {
    for (const w of [1440, 390]) {
        const p = await open(path, w, { dpr: w < 500 ? 2 : 1 });
        await sleep(path === '/en/' ? 6000 : 500);
        await p.screenshot({ path: `${SHOTS}/${name}-${w}-first.png` });
        await p.screenshot({ path: `${SHOTS}/${name}-${w}-full.png`, fullPage: true });
        await p.close();
    }
}

// ---------- no horizontal scroll at 360 ----------
for (const path of ['/en/', '/en/theory/', '/en/privacy/', '/ru/', '/nothing-here']) {
    const p = await open(path, 360, { allow404: path === '/nothing-here' });
    await sleep(300);
    const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(`no horizontal scroll at 360: ${path}`, sw <= cw, `${sw} > ${cw}`);
    await p.close();
}

// ---------- home: every control ----------
const p = await open('/en/', 1440);
const posts = [];
p.on('request', (r) => { if (r.method() === 'POST') posts.push({ url: r.url(), body: r.postData() }); });
await sleep(1500);
ok('game starts moving without a click', await p.$eval('#fm-skip', (b) => !b.disabled));
const clk1 = await p.$eval('#fm-clock', (e) => e.textContent);
await sleep(1200);
ok('clock advances', clk1 !== await p.$eval('#fm-clock', (e) => e.textContent), clk1);
await tap(p, '#fm-skip');
ok('skip shows result', await p.$eval('#fm-result', (e) => !e.hidden));
ok('live region announces result', /of 40/.test(await p.$eval('#fm-live', (e) => e.textContent)));
const scores = {};
for (const k of ['trails', 'spiral', 'rows']) {
    await tap(p, `[data-preset="${k}"]`);
    await sleep(200);
    await tap(p, '#fm-skip');
    scores[k] = await p.$eval('#fm-r-found', (e) => +e.textContent);
}
ok('three ready-made moves give different scores on the page', new Set(Object.values(scores)).size === 3, JSON.stringify(scores));
await tap(p, '#fm-replay'); await sleep(300);
ok('replay restarts', await p.$eval('#fm-skip', (b) => !b.disabled));
await tap(p, '#fm-skip');
await tap(p, '#fm-copy-result');
const copied = await p.evaluate(() => navigator.clipboard.readText());
ok('copy result gives 2-3 lines', copied.split('\n').length <= 3 && /of 40/.test(copied), copied);
await tap(p, '#fm-own');
ok('own panel opens', await p.$eval('#fm-own-panel', (e) => !e.hidden));
await tap(p, '#fm-copy');
const prompt = await p.evaluate(() => navigator.clipboard.readText());
ok('prompt copied, filled, <= 1800 chars', prompt.length <= 1800 && !prompt.includes('{{') && /Last phone signal: \(\d+, \d+\)/.test(prompt), String(prompt.length));
const gpt = await p.$eval('#fm-chatgpt', (a) => a.href);
ok('ChatGPT link carries the prompt', gpt.startsWith('https://chatgpt.com/?q=') && decodeURIComponent(gpt.split("q=")[1]).replace(/\r/g, "") === prompt.replace(/\r/g, ""));
ok('Claude link carries the prompt', (await p.$eval('#fm-claude', (a) => a.href)).startsWith('https://claude.ai/new?q='));
const messy = 'Sure! Here is my plan:\n```json\n{\u201cdrones\u201d: [{\u201cplan\u201d: \u201cspiral\u201d, \u201ccenter\u201d: \u201csignal\u201d, \u201cgap\u201d: 250,}, {"plan":"trail","trail":"B"},]}\n```\nGood luck';
await p.type('#fm-paste', messy, { delay: 0 });
await tap(p, '#fm-run'); await sleep(300);
ok('messy paste understood', /Understood/.test(await p.$eval('#fm-status', (e) => e.textContent)));
await tap(p, '#fm-skip');
ok('own move result compares', /ready-made/.test(await p.$eval('#fm-r-compare', (e) => e.textContent)));
await p.reload({ waitUntil: 'networkidle0' });
ok('paste box keeps its text over a reload', (await p.$eval('#fm-paste', (e) => e.value)) === messy);
await p.$eval('#fm-paste', (e) => { e.value = '{"drones":[{"plan":"spiral","center":[9000,1],"gap":5}]}'; });
await tap(p, '#fm-run'); await sleep(200);
const bad = await p.$eval('#fm-status', (e) => e.textContent);
ok('bad move gives a fix message', /Ask your AI to fix/.test(bad) && /inside the map/.test(bad), bad);
await p.$eval('#fm-paste', (e) => { e.value = 'just words, no move'; });
await tap(p, '#fm-run'); await sleep(200);
ok('no-JSON text explained', /no move in this text/.test(await p.$eval('#fm-status', (e) => e.textContent)));

// votes
await tap(p, '[data-vote="find-me"]');
ok('vote pressed', await p.$eval('[data-vote="find-me"]', (b) => b.getAttribute('aria-pressed') === 'true'));
ok('undo visible', await p.$eval('[data-unvote="find-me"]', (b) => !b.hidden));
await tap(p, '[data-unvote="find-me"]');
ok('undo works', await p.$eval('[data-vote="find-me"]', (b) => b.getAttribute('aria-pressed') === 'false'));
await tap(p, '[data-vote="where-was-this"]');
await p.reload({ waitUntil: 'networkidle0' });
ok('vote kept in this browser', await p.$eval('[data-vote="where-was-this"]', (b) => b.getAttribute('aria-pressed') === 'true'));

// sketches: toggles and the one button
const toggles = await p.$$('.sketch-toggle');
for (const t of toggles) { await t.click(); await t.click(); }
ok('8 sketch toggles', toggles.length === 8, String(toggles.length));
await p.$eval('#idea-one-button', (e) => e.scrollIntoView());
await sleep(300);
const frog = await p.$('[data-sketch="one-button"]');
await frog.focus();
const before = await p.$eval('[data-sketch="one-button"] canvas', (c) => c.toDataURL().length);
await p.keyboard.press('Space'); await sleep(700);
await p.keyboard.press('Space'); await sleep(700);
const after = await p.$eval('[data-sketch="one-button"] canvas', (c) => c.toDataURL().length);
ok('one button reacts to Space', before !== after);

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

// goal card
const card = 'Here is your card:\n```json\n{"title":"Find the dry path to my school","who":"Children who walk to school in a village","problem":"After rain the short path floods.","move":"Mark a dry path on the map","judge":"A height map shows the path stays above water","risk":"A wrong path could be wet","game":"new","author":"tester",}\n```\nFile name: dry-path-to-school.json';
await p.type('#gc-card', card, { delay: 0 });
await tap(p, '#gc-make');
const link = await p.$eval('#gc-open', (a) => a.href);
ok('make my link builds the GitHub link', !(await p.$eval('#gc-link', (e) => e.hidden)) && link.includes('/new/main/goals?filename=dry-path-to-school.json&value='), link.slice(0, 120));
await p.$eval('#gc-card', (e) => { e.value = '{"title":"x"}'; });
await tap(p, '#gc-make');
ok('incomplete card explained', /Ask your AI to add/.test(await p.$eval('#gc-status', (e) => e.textContent)));
await tap(p, '#gc-send'); await sleep(3300);
ok('card form returns number', /R-20261216-0001/.test(await p.$eval('#gc-send-status', (e) => e.textContent)));
await tap(p, '#gc-copy');
ok('goal prompt copied', (await p.evaluate(() => navigator.clipboard.readText())).length > 200);

// events
const ev = posts.filter((x) => x.url.endsWith('/api/e')).map((x) => JSON.parse(x.body).e);
for (const e of ['page_view', 'demo_play', 'prompt_copy', 'vote', 'unvote', 'feedback_open']) ok(`event ${e} sent`, ev.includes(e));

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
    const inline = e.matches('p a, dd a, li a, span a') && !e.classList.contains('btn');
    return !inline && (r.height < 43.5 || r.width < 24);
}).map((e) => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height)));
ok('control targets at least 44 px high (inline text links excepted)', small.length === 0, small.slice(0, 8).join(' '));

// in-page anchors and file links
const hrefs = await p.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
const anchors = hrefs.filter((h) => h.startsWith('#'));
for (const h of anchors) ok(`anchor ${h}`, h === '#' ? false : await p.$(h) !== null);
await p.close();

const internal = new Set();
for (const path of ['/en/', '/en/theory/', '/en/privacy/', '/ru/', '/404.html']) {
    const q = await open(path, 1200, { allow404: true });
    for (const h of await q.$$eval('a[href], link[href], script[src], img[src], source[srcset]', (els) => els.map((e) => e.getAttribute('href') || e.getAttribute('src') || e.getAttribute('srcset').split(' ')[0]))) {
        if (h.startsWith('/')) internal.add(h.split('#')[0]);
        if (h.startsWith(path) && h.includes('#') || (h.startsWith('#') && h.length > 1)) {
            const id = h.split('#')[1];
            if (h.startsWith('#') || h.split('#')[0] === path) ok(`anchor ${path}${h}`, await q.$(`[id="${id}"]`) !== null);
        }
    }
    await q.close();
}
for (const extra of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/og.png', '/favicon.svg', '/release.json', '/en/index.md', '/en/theory/index.md']) internal.add(extra);
for (const h of internal) {
    if (h.startsWith('/world/')) continue; // the living world is its own server (living/), deploy/world.sh checks it
    const r = await fetch(BASE + h);
    ok(`file ${h}`, r.status === 200, String(r.status));
}

// reduced motion: still frame + play button
const rm = await open('/en/', 1200, { reduce: true });
await sleep(1500);
ok('reduced motion: play button shown, nothing running', await rm.$eval('#fm-play', (b) => !b.hidden) && await rm.$eval('#fm-skip', (b) => b.disabled));
await tap(rm, '#fm-play'); await sleep(500);
ok('reduced motion: play starts on request', await rm.$eval('#fm-skip', (b) => !b.disabled));
ok('reduced motion: sketches wait for play', (await rm.$eval('.sketch-toggle', (b) => b.textContent)).includes('Play'));
await rm.close();

// weight of the home page without the photo
const wp = await browser.newPage();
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

ok('no console errors or CSP violations', problems.length === 0, problems.slice(0, 10).join('\n'));
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`checks: ${pass} passed, ${results.length - pass} failed`);
process.exit(results.length === pass ? 0 : 1);
