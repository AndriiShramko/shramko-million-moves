// Google Analytics only after a yes, and never a key, a nickname, a name of a thing or a word of a person.
//   node tools/check-stat.mjs [shotsDir]      from site/, after node build.mjs
// It starts a world of its own in an empty folder and the site in front of it, plays through both with a real browser and reads everything
// that would go to Google. The hits are answered here and never leave this computer; only Google's public script itself is loaded.
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), SHOTS = process.argv[2] || '';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) return null; await sleep(120); } };
let good = 0, bad = 0; const ok = (name, cond, info = '') => { if (cond) good++; else { bad++; console.log('FAIL', name, info); } };

// ---------- 1. the lists of measure.js, without a browser: each forbidden thing goes in, nothing of it comes out ----------
const SOURCE = readFileSync(path.join(ROOT, 'site/public/measure.js'), 'utf8'), KEY = 'Xq7Lm2Pz9RtW4sKd', SITE = 'https://moves.flyreelstudio.eu';
function through(source, input) {
    const window = { dispatchEvent() {} }, node = () => ({}), document = { cookie: '', createElement: node, head: { appendChild() {} } };
    const box = vm.createContext({ window, document, location: new URL(SITE + '/measure.html'), URL, Date, Event: class {}, console }); vm.runInContext(source, box);
    const M = window.MMMeasure; M.start(Object.assign({ href: SITE + '/en/', referrer: '', lang: 'en', active: true }, input.start)); for (const [n, p] of input.send || []) M.send(n, p); return JSON.stringify((window.dataLayer || []).map((a) => [...a]));
}
const at = (p) => ({ start: { href: SITE + p } }), POISON = {
    'the address of an AI /w/': [at(`/w/${KEY}/start`), KEY], 'the phrase for a chat /play/': [at(`/play/${KEY}`), KEY], 'the connector /mcp/': [at(`/mcp/${KEY}`), KEY], 'the way in /door': [at(`/w/${KEY}/door`), KEY], 'a short link /d/': [at(`/d/${KEY}`), KEY],
    'an entry address': [at(`/world/#in=${KEY}`), KEY], 'an old address with a key': [at(`/world/#${KEY}`), KEY], 'a key behind a question mark': [at(`/world/?k=${KEY}`), KEY], 'a key in the words of a link': [at(`/world/?utm_source=${KEY.toLowerCase()}`), KEY.toLowerCase()],
    'the page a person came from': [{ start: { referrer: `https://mail.example.com/inbox/${KEY}?q=anna` } }, KEY], 'one of our own addresses as the page before': [{ start: { referrer: `${SITE}/play/${KEY}` } }, KEY],
    'the nickname of a player': [{ send: [['world_open', { place: 'Olga the Brave' }]] }, 'Olga'], 'the name of a thing': [{ send: [['Dragon of Olga', {}]] }, 'Dragon'], 'the name of a world': [{ start: { lang: 'Olgaland' } }, 'Olgaland'], 'words of a person': [{ send: [['first_build', { place: 'I want a castle', text: 'I want a castle', ai_name: 'I want a castle' }]] }, 'castle'], 'a page that is not on the list': [at('/en/secret-plan/'), 'secret-plan']
};
// the same measure.js with its lists taken out: every one of these must then get through, or the check above proves nothing
const OPEN = [["return m ? { path: path, title: TITLES['/' + (m[2] || '')] } : path === '/world' || path === '/world/' ? { path: '/world/', title: TITLES['/world/'] } : { path: '/other/', title: TITLES['/other/'] };", 'return { path: path, title: path };'], ["if (!v) return '';", 'if (v || !v) return v;'], ["'?' + q.join('&') : '')", "'?' + q.join('&') : '') + u.search + u.hash"], ["u.origin + '/' : ''", 'ref : \'\''], ["return u.origin === HERE ? HERE + known(u.pathname).path", 'return u.origin === HERE ? ref'], ['if (!has(STEPS, name) && !has(CLICKS, name)) return null;', ''], ['if (has(PLACES, p.place)) out.place', 'out.text = p.text; out.place'], ["/^[a-z]{2,3}$/.test(o.lang || '')", 'true']];
let torn = SOURCE; for (const [a, b] of OPEN) { ok('the check can take the lists out', torn.split(a).length === 2, a.slice(0, 60)); torn = torn.replace(a, () => b); }
for (const [name, [input, secret]] of Object.entries(POISON)) { ok(`${name} stays here`, !through(SOURCE, input).includes(secret)); ok(`${name}: without the lists the check is red`, through(torn, input).includes(secret), 'nothing got through'); }
ok('the words of a link of ours pass', through(SOURCE, at('/en/?utm_source=reddit&utm_medium=post&utm_campaign=moves-fpv-class-2026')).includes('utm_source=reddit&utm_medium=post&utm_campaign=moves-fpv-class-2026'));
ok('words that a stranger wrote into a link do not', through(SOURCE, at('/en/?utm_source=ola-kowalska&utm_medium=ola&utm_campaign=ola-kowalska')).includes('utm_source=other&utm_medium=other&utm_campaign=other'));

// ---------- 2. the site and the world in a browser ----------
const dir = mkdtempSync(path.join(tmpdir(), 'mm-stat-')), a = 8820 + Math.floor(Math.random() * 60) * 2, BASE = `http://localhost:${a}`, PY = process.env.PYTHON || 'python', kids = [];
const run = (cmd, args, env) => { const k = spawn(cmd, args, { env: Object.assign({}, process.env, env), stdio: ['ignore', 'pipe', 'pipe'] }); k.stdout.resume(); k.stderr.resume(); kids.push(k); };
run(process.execPath, [path.join(ROOT, 'living/server/server.js')], { PORT: String(a + 1), DATA_DIR: dir, PUBLIC_URL: BASE }); run(PY, ['-X', 'utf8', path.join(HERE, 'serve.py'), String(a)], { MM_WORLD: `http://127.0.0.1:${a + 1}` });
const up = async (u) => { try { return (await fetch(u)).ok; } catch { return false; } }; if (!await until(async () => await up(`${BASE}/en/`) && await up(`${BASE}/api/world/health`), 20000)) { console.log('FAIL the site or the world did not start'); process.exit(1); }
// whatever slips past the interception finds no Google at all
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 40000, args: ['--no-first-run', `--user-agent=${UA}`, '--host-resolver-rules=MAP *.google-analytics.com 127.0.0.1:9,MAP *.analytics.google.com 127.0.0.1:9,MAP *.doubleclick.net 127.0.0.1:9'] });
const problems = [];
async function visitor(o = {}) {
    const ctx = await browser.createBrowserContext(), V = { ctx, google: [], hits: [], all: [], pages: [], here: [] };
    V.page = async () => {
        const p = await ctx.newPage(); V.pages.push(p); await p.setViewport({ width: o.w || 1280, height: o.h || 800 }); if (o.gpc) await p.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }));
        await p.setRequestInterception(true); p.on('request', (r) => {
            const u = new URL(r.url()); if (u.pathname === '/api/world/here') V.here.push(JSON.parse(r.postData() || '{}').s); if (u.origin === BASE || !/^https?:$/.test(u.protocol)) return r.continue(); V.google.push(r.url()); V.all.push([r.url(), r.postData() || '', JSON.stringify(r.headers())].join('\n'));
            if (/\/collect$/.test(u.pathname)) { for (const line of (r.postData() || '').split('\n').filter(Boolean).length ? r.postData().split('\n') : ['']) { const q = new URLSearchParams(u.search); for (const [k, v] of new URLSearchParams(line)) q.set(k, v); V.hits.push(Object.fromEntries(q)); } return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
            if (u.hostname === 'www.googletagmanager.com' && u.pathname === '/gtag/js') return r.continue(); problems.push(`asked for ${u.origin}${u.pathname}`); return r.abort();
        });
        p.on('console', (m) => { if (/Content.Security.Policy|Refused to/i.test(m.text())) problems.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => problems.push('page error: ' + String(e.message).slice(0, 200))); return p;
    };
    V.events = (n) => V.hits.filter((h) => h.en === n); V.cookies = async () => (await ctx.cookies()).map((c) => c.name).filter((n) => /_ga|_gid|_gcl/.test(n)); return V;
}
const click = (p, sel) => p.$eval(sel, (e) => e.click()), shot = async (p, n) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } }, YES = '.mm-ask button:nth-of-type(1)', NO = '.mm-ask button:nth-of-type(2)';

async function silent() { // before an answer, after a no, and in a browser that says no by itself
    const V = await visitor(), p = await V.page(); await p.goto(`${BASE}/ru/?utm_source=reddit`, { waitUntil: 'networkidle0' }); ok('the question stands on the page', await p.$('.mm-ask')); ok('nothing goes to Google before an answer', !V.google.length, V.google.join(' ')); ok('no frame before an answer', !(await p.$('iframe')));
    ok('the question speaks the language of the page', (await p.$eval('.mm-ask', (e) => e.textContent)).includes('Google Аналитику')); const like = await p.$$eval('.mm-ask button', (l) => l.map((b) => { const c = getComputedStyle(b), r = b.getBoundingClientRect(); return [c.backgroundColor, c.color, c.fontSize, c.fontWeight, Math.round(r.height)].join(); })); ok('yes and no look the same', like.length === 2 && like[0] === like[1], like.join(' | '));
    await click(p, NO); ok('the question is gone after a no', !(await p.$('.mm-ask'))); await p.goto(`${BASE}/ru/privacy/`, { waitUntil: 'networkidle0' }); ok('it is not asked twice', !(await p.$('.mm-ask'))); await p.goto(`${BASE}/world/`); await until(() => p.$eval('#ai', (e) => e.innerText.trim())); await sleep(1500); ok('the world does not ask after a no either', !(await p.$('.mm-ask'))); ok('nothing goes to Google after a no', !V.google.length, V.google.join(' ')); ok('no cookie of Google after a no', !(await V.cookies()).length);
    const G = await visitor({ gpc: true }), g = await G.page(); await g.goto(`${BASE}/en/`, { waitUntil: 'networkidle0' }); ok('a browser that says no by itself is not asked', !(await g.$('.mm-ask')) && !G.google.length); await V.ctx.close(); await G.ctx.close();
}

async function stays() { // our own count of the time on the site: without a yes, without a trace in the browser, only while the page is in front
    const V = await visitor(), p = await V.page(), sum = () => V.here.reduce((a, s) => a + s, 0); await p.goto(`${BASE}/en/`, { waitUntil: 'networkidle0' });
    const hide = (on) => p.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, on);
    ok('a page in front says so by itself', await until(() => V.here.length, 20000) && V.here[0] >= 14 && V.here[0] <= 16, V.here.join()); await sleep(3000); await hide(true); ok('and once more when it is hidden', await until(() => V.here.length === 2, 3000) && V.here[1] >= 2 && V.here[1] <= 5, V.here.join());
    const was = V.here.length; await sleep(16500); ok('a hidden page says nothing', V.here.length === was, V.here.join()); await hide(false); await sleep(2500); await p.goto(`${BASE}/ru/privacy/`); ok('the rest is told when the page is left', await until(() => V.here.length === was + 1, 3000) && V.here[was] >= 2 && V.here[was] <= 5, V.here.join());
    const left = await p.evaluate(() => ({ kept: Object.keys(localStorage).concat(Object.keys(sessionStorage)), cookie: document.cookie })); ok('nothing of it is kept in the browser', !left.kept.length && !left.cookie, JSON.stringify(left)); ok('and nothing goes to Google', !V.google.length);
    await sleep(1200); await p.goto(`${BASE}/world/`); await sleep(500); const n = V.here.length; await sleep(17000); ok('the world counts its time itself', V.here.length === n, V.here.join()); ok('all of it together', sum() > 19 && sum() < 30, String(sum())); await V.ctx.close();
}

async function fits() { // the question covers neither the main button of the page nor those of the world
    for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1440, 900]]) for (const u of ['/en/', '/ru/', '/pl/fpv/', '/world/?lang=ru']) {
        const V = await visitor({ w, h }), p = await V.page(); await p.goto(BASE + u); if (!await until(() => p.$('.mm-ask'), 12000)) { ok(`${u} ${w}: the question comes`, false); continue; } await sleep(u.startsWith('/world') ? 1200 : 300);
        // where the first buttons stand in its place it waits, and comes as soon as a person scrolls a little
        const off = () => p.$eval('.mm-ask', (e) => getComputedStyle(e).visibility === 'hidden'); let far = 0; await shot(p, `ask-${w}-${u.replace(/\W+/g, '-')}first`); while (await off() && far < 400) { far += 40; await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), far); await sleep(60); } ok(`${u} at ${w} x ${h}: the question is seen after a small scroll at the latest`, far <= 320 && (!far || h < 700), `${far} px`);
        const over = await p.evaluate(() => { const b = document.querySelector('.mm-ask').getBoundingClientRect(), out = [document.documentElement.scrollWidth > innerWidth + 1 && 'the page is wider than the window', (b.left < 0 || b.right > innerWidth || b.bottom > innerHeight || b.top < 0) && 'the question leaves the window'].filter(Boolean);
            for (const s of ['#ai', '#wb', '#fly', '.hero .btn', 'main .btn-big', '.top a', '.top-door']) for (const e of [...document.querySelectorAll(s)].slice(0, 3)) { const r = e.getBoundingClientRect(); if (r.width && r.top < innerHeight && r.bottom > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) out.push(`it covers ${s} "${e.innerText.slice(0, 20)}"`); } for (const e of document.querySelectorAll('.mm-ask button')) if (e.getBoundingClientRect().height < 40) out.push('a button too small for a finger'); return out; });
        ok(`${u} at ${w} x ${h}`, !over.length, over.join('; ')); await shot(p, `ask-${w}-${u.replace(/\W+/g, '-')}`); await V.ctx.close();
    }
}

async function whole() { // a yes, the way from a post through the site into the world, an AI, the first building, and back to a no
    const NICK = 'Zorblina', THING = 'Quetzalcastle', WORDS = 'purple whisper', V = await visitor(), p = await V.page(); await p.goto(`${BASE}/en/?utm_source=reddit&utm_medium=post&utm_campaign=moves-launch&k=${KEY}#in=${KEY}`, { waitUntil: 'networkidle0' }); await p.bringToFront(); await click(p, YES);
    ok('one page_view after a yes', await until(() => V.events('page_view').length) && (await sleep(1500), V.events('page_view').length === 1), String(V.events('page_view').length)); const h = V.events('page_view')[0] || {}; ok('statistics allowed, advertising not (gcs=G101)', h.gcs === 'G101', h.gcs); ok('the right property', h.tid === 'G-TFLDN0T46P', h.tid); ok('the address is ours and clean', h.dl === `${BASE}/en/?utm_source=reddit&utm_medium=post&utm_campaign=moves-launch`, h.dl); ok('no advertising signals', h.npa === '1' || !h.npa, h.npa); const names = await V.cookies(); ok('the two cookies are named as the data page says', names.sort().join() === 'mm_ga,mm_ga_TFLDN0T46P', names.join());
    await click(p, 'a[data-ga="page_nav"]'); ok('a click is counted by its own word', await until(() => V.events('page_nav').length), JSON.stringify(V.hits.map((x) => x.en))); ok('with its place', (V.events('page_nav')[0] || {})['ep.place'] === 'start'); await sleep(2500);
    const before = V.hits.length; await Promise.all([p.waitForNavigation(), click(p, 'main a[data-track="world_open"]')]); await until(() => p.evaluate(() => window.MMStat && document.querySelector('#ai').innerText.trim())); ok('the words of the link go along into the world', new URL(p.url()).searchParams.get('utm_source') === 'reddit', p.url()); ok('the world does not ask again', !(await p.$('.mm-ask'))); ok('open_world', await until(() => V.events('open_world').length)); ok('the world is one of the known pages', V.events('page_view').some((x) => x.dl.startsWith(`${BASE}/world/`)));
    // time is counted although the page of the statistics itself is never in front
    const time = V.hits.reduce((s, x) => s + Number(x._et || 0), 0); ok('time on the page is counted', time > 1500, `${time} ms in ${before} hits`);
    await click(p, '#ai'); await until(() => p.$('#panel .big.hot')); await click(p, '#panel .big.hot'); ok('connect_shown', await until(() => V.events('connect_shown').length)); const key = await until(() => p.evaluate(async () => (/\/(?:play|mcp)\/(\w{8,})/.exec(document.querySelector('#panel').textContent) || [])[1])); ok('the panel shows a phrase', key); const chat = (u, b) => fetch(`${BASE}/w/${key}/${u}`, { method: 'POST', body: b, headers: { 'user-agent': 'Claude-User/1.0' } }).then((r) => r.text());
    await chat('start', NICK); await chat('name', NICK); await chat('make', `({name:'${THING}',say:'${WORDS}',things:{tower:{name:'${THING}',look:[[0,0,0,1,3,1,'#aa77ff']]}}})`); ok('ai_connected comes once', await until(() => V.events('ai_connected').length, 45000)); ok('with the kind of the AI only', /^(Claude|other)$/.test((V.events('ai_connected')[0] || {})['ep.ai_name']), JSON.stringify(V.events('ai_connected')[0])); ok('first_build', await until(() => V.events('first_build').length, 30000));
    await p.reload(); await until(() => p.evaluate(() => window.MMStat && document.querySelector('#ai').innerText.trim())); await sleep(14000); ok('the first steps are told once in a life', V.events('ai_connected').length === 1 && V.events('first_build').length === 1, `${V.events('ai_connected').length} ${V.events('first_build').length}`);
    const id = await p.evaluate(async () => (await (await fetch('/api/world/me')).json()).id), sent = V.all.join('\n'); for (const [n, s] of Object.entries({ 'a key in the address': KEY, 'the key of the AI': key, 'the nickname': NICK, 'the name of a thing': THING, 'words of a person': 'whisper', 'an entry address': '#in' })) ok(`${n} never goes to Google`, s && !sent.toLowerCase().includes(String(s).toLowerCase())); ok('the number of the player never goes to Google', id && !V.hits.some((x) => Object.values(x).includes(id)));
    ok('only known parameters', V.hits.every((x) => Object.keys(x).filter((k) => /^(ep|epn|up|upn)\./.test(k)).every((k) => ['ep.place', 'ep.ai_name', 'ep.page_lang'].includes(k))), [...new Set(V.hits.flatMap((x) => Object.keys(x).filter((k) => /^(ep|up)/.test(k))))].join()); await shot(p, 'world-yes');
    // the way back stands where the language is
    await click(p, '#lang'); await click(p, '#langs [data-consent] button'); ok('switching off deletes the cookies', !(await V.cookies()).length, (await V.cookies()).join()); const n = V.google.length; await click(p, '#langs .x'); await click(p, '#wb'); await sleep(2500); ok('and nothing goes out any more', V.google.length === n, V.google.slice(n).join(' ')); await p.goto(`${BASE}/en/privacy/`, { waitUntil: 'networkidle0' }); ok('also on the next page', V.google.length === n && !(await V.cookies()).length); ok('the data page and the footer show what is set', (await p.$$eval('[data-consent]', (l) => l.map((e) => !e.hidden && e.textContent))).every((t) => /is off for you/.test(t)));
    await click(p, 'main [data-consent] button'); ok('and can switch it on again', await until(() => V.google.length > n)); await V.ctx.close();
}

try { const l = await Promise.allSettled([silent(), whole(), stays(), fits()]); for (const r of l) if (r.status === 'rejected') ok('the check ran to its end', false, r.reason.stack.split('\n').slice(0, 4).join('\n')); // now and then Google's script wants to tell Google about itself with a picture (googletagmanager.com/td): our rules for that page forbid pictures, so it stays here, and that is right
    const odd = problems.filter((x) => !/^Loading the image 'https:\/\/www\.googletagmanager\.com\/(td|a)\?/.test(x)); ok('nothing else was blocked, nothing foreign was asked for', !odd.length, [...new Set(odd)].slice(0, 6).join('\n')); } finally { await browser.close(); for (const k of kids) k.kill(); await sleep(400); rmSync(dir, { recursive: true, force: true }); }
console.log(`statistics: ${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
